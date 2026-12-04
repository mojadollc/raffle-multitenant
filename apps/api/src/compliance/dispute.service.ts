import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';
import { AlertsService } from '../alerts/alerts.service';

export type DisputeReason =
  | 'PAYMENT_NOT_RECEIVED'
  | 'DUPLICATE_CHARGE'
  | 'UNAUTHORIZED_CHARGE'
  | 'PRIZE_NOT_DELIVERED'
  | 'RAFFLE_CANCELLED'
  | 'OTHER';

export type DisputeStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'AWAITING_EVIDENCE'
  | 'RESOLVED_REFUND'
  | 'RESOLVED_NO_REFUND'
  | 'ESCALATED'
  | 'CLOSED';

export interface OpenDisputeDto {
  orderId: string;
  reason: DisputeReason;
  description: string;
  evidenceUrls?: string[];
}

export interface ResolveDisputeDto {
  resolution: 'REFUND' | 'NO_REFUND';
  reviewNote: string;
  refundAmountCents?: number;
}

// Maximum time to open a dispute after purchase (90 days)
const DISPUTE_WINDOW_DAYS = 90;

@Injectable()
export class DisputeService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private alerts: AlertsService,
  ) {}

  // ── Open a dispute ────────────────────────────────────────────────────────────

  async open(dto: OpenDisputeDto, userId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      select: { id: true, userId: true, status: true, amountCents: true, paidAt: true, raffleId: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException('Access denied');
    if (order.status !== 'PAID' && order.status !== 'REFUNDED') {
      throw new BadRequestException('Disputes can only be opened on PAID or REFUNDED orders');
    }

    // Enforce dispute window
    if (order.paidAt) {
      const ageDays = (Date.now() - order.paidAt.getTime()) / 86400000;
      if (ageDays > DISPUTE_WINDOW_DAYS) {
        throw new BadRequestException(`Dispute window has closed (${DISPUTE_WINDOW_DAYS} days after purchase)`);
      }
    }

    // Check no open dispute already exists
    const existing = await this.prisma.disputeCase.findFirst({
      where: { orderId: dto.orderId, status: { notIn: ['RESOLVED_REFUND', 'RESOLVED_NO_REFUND', 'CLOSED'] } },
    });
    if (existing) throw new BadRequestException('A dispute is already open for this order');

    const dispute = await this.prisma.disputeCase.create({
      data: {
        orderId: dto.orderId,
        userId,
        reason: dto.reason,
        description: dto.description,
        evidenceUrls: dto.evidenceUrls ?? [],
        status: 'OPEN',
        amountCents: order.amountCents,
      },
    });

    // Alert compliance team
    this.alerts.fire(
      'DISPUTE_OPENED', 'warning',
      `New dispute opened for order ${dto.orderId}`,
      { disputeId: dispute.id, reason: dto.reason, userId },
    );

    await this.audit.log(
      { adminId: userId }, 'ORDER_REFUNDED', 'DisputeCase', dispute.id,
      null, { orderId: dto.orderId, reason: dto.reason },
    );

    return dispute;
  }

  // ── Get disputes for a user ───────────────────────────────────────────────────

  getMyDisputes(userId: string) {
    return this.prisma.disputeCase.findMany({
      where: { userId },
      include: { order: { select: { id: true, amountCents: true, raffleId: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Admin: list all disputes ──────────────────────────────────────────────────

  listAll(status?: string) {
    return this.prisma.disputeCase.findMany({
      where: status ? { status: status as DisputeStatus } : undefined,
      include: {
        order: { select: { id: true, amountCents: true, organizationId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  // ── Admin: resolve dispute ────────────────────────────────────────────────────

  async resolve(disputeId: string, dto: ResolveDisputeDto, ctx: AuditContext) {
    const dispute = await this.prisma.disputeCase.findUnique({ where: { id: disputeId } });
    if (!dispute) throw new NotFoundException('Dispute not found');
    if (!['OPEN', 'UNDER_REVIEW', 'AWAITING_EVIDENCE', 'ESCALATED'].includes(dispute.status)) {
      throw new BadRequestException(`Dispute is already ${dispute.status}`);
    }

    const newStatus: DisputeStatus = dto.resolution === 'REFUND'
      ? 'RESOLVED_REFUND'
      : 'RESOLVED_NO_REFUND';

    await this.prisma.disputeCase.update({
      where: { id: disputeId },
      data: {
        status: newStatus,
        reviewNote: dto.reviewNote,
        resolvedByUserId: ctx.adminId,
        resolvedAt: new Date(),
        refundAmountCents: dto.refundAmountCents ?? null,
      },
    });

    await this.audit.log(
      ctx, 'ORDER_REFUNDED', 'DisputeCase', disputeId,
      { status: dispute.status },
      { status: newStatus, resolution: dto.resolution, refundAmountCents: dto.refundAmountCents },
    );

    return { message: `Dispute resolved: ${dto.resolution}` };
  }

  // ── Admin: escalate ───────────────────────────────────────────────────────────

  async escalate(disputeId: string, ctx: AuditContext) {
    const dispute = await this.prisma.disputeCase.findUnique({ where: { id: disputeId } });
    if (!dispute) throw new NotFoundException('Dispute not found');

    await this.prisma.disputeCase.update({
      where: { id: disputeId },
      data: { status: 'ESCALATED', escalatedAt: new Date() },
    });

    this.alerts.fire('DISPUTE_ESCALATED', 'critical',
      `Dispute ${disputeId} escalated`, { disputeId });

    return { message: 'Dispute escalated' };
  }
}
