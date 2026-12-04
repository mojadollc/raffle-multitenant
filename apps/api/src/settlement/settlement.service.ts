import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AuditService, AuditContext } from '../admin/audit.service';
import { AlertsService } from '../alerts/alerts.service';
import { TotpService } from '../auth/totp.service';
import { RequestSettlementDto, ReviewSettlementDto, MarkPaidDto } from './settlement.dto';

// ── Settlement limits ─────────────────────────────────────────────────────────
const MIN_WITHDRAWAL_CENTS     =    50_000;  // ₱500
const MAX_SINGLE_WITHDRAWAL    = 5_000_000; // ₱50,000 — above this requires SUPER_ADMIN approval
const MAX_DAILY_WITHDRAWAL     = 10_000_000; // ₱100,000 per org per day
const SUSPICIOUS_VELOCITY_DAYS = 7;          // flag if >3 settlements in 7 days

@Injectable()
export class SettlementService {
  private readonly logger = new Logger(SettlementService.name);

  constructor(
    private prisma: PrismaService,
    private ledger: LedgerService,
    private audit: AuditService,
    private alerts: AlertsService,
    private totp: TotpService,
  ) {}

  // ── Request withdrawal ────────────────────────────────────────────────────────

  async request(orgId: string, dto: RequestSettlementDto, userId: string, userRole: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');
    if (org.status !== 'ACTIVE') {
      throw new ForbiddenException('Only ACTIVE organizations can request settlements');
    }
    if (org.verificationStatus !== 'APPROVED') {
      throw new ForbiddenException('Organization must be verified before requesting a settlement');
    }

    // 2FA required for settlement requests
    await this.totp.requireVerified(userId, userRole);

    if (dto.amountCents < MIN_WITHDRAWAL_CENTS) {
      throw new BadRequestException(`Minimum withdrawal is ₱${MIN_WITHDRAWAL_CENTS / 100}`);
    }

    // Single withdrawal limit
    if (dto.amountCents > MAX_SINGLE_WITHDRAWAL) {
      throw new BadRequestException(
        `Single withdrawal limit is ₱${MAX_SINGLE_WITHDRAWAL / 100}. Contact support for larger amounts.`,
      );
    }

    // Daily withdrawal limit
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const todaySettlements = await this.prisma.settlement.aggregate({
      where: { organizationId: orgId, createdAt: { gte: dayStart }, status: { notIn: ['REJECTED', 'CANCELLED', 'FAILED'] } },
      _sum: { amountCents: true },
    });
    const todayTotal = (todaySettlements._sum.amountCents ?? 0) + dto.amountCents;
    if (todayTotal > MAX_DAILY_WITHDRAWAL) {
      throw new BadRequestException(
        `Daily withdrawal limit of ₱${MAX_DAILY_WITHDRAWAL / 100} would be exceeded`,
      );
    }

    // Check available balance
    const balance = await this.ledger.getBalance(orgId);
    if (dto.amountCents > balance.availableCents) {
      throw new BadRequestException(
        `Insufficient available balance. Available: ₱${(balance.availableCents / 100).toFixed(2)}, Requested: ₱${(dto.amountCents / 100).toFixed(2)}`,
      );
    }

    // Check no pending settlement already exists
    const pending = await this.prisma.settlement.findFirst({
      where: { organizationId: orgId, status: { in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] } },
    });
    if (pending) {
      throw new BadRequestException('A settlement request is already in progress');
    }

    // Velocity check — flag suspicious activity
    const recentCount = await this.prisma.settlement.count({
      where: {
        organizationId: orgId,
        createdAt: { gte: new Date(Date.now() - SUSPICIOUS_VELOCITY_DAYS * 86400 * 1000) },
      },
    });
    if (recentCount >= 3) {
      this.alerts.suspiciousOrganizerActivity(
        orgId, 'High settlement velocity',
        { recentCount, windowDays: SUSPICIOUS_VELOCITY_DAYS, requestedCents: dto.amountCents },
      );
    }

    const settlement = await this.prisma.settlement.create({
      data: {
        organizationId: orgId,
        requestedByUserId: userId,
        amountCents: dto.amountCents,
        bankName: dto.bankName,
        accountName: dto.accountName,
        accountNumber: dto.accountNumber,
        notes: dto.notes ?? '',
        // Large settlements require SUPER_ADMIN approval
        status: dto.amountCents > MAX_SINGLE_WITHDRAWAL / 2 ? 'UNDER_REVIEW' : 'PENDING',
      },
    });

    await this.audit.log(
      { adminId: userId },
      'SETTLEMENT_REQUESTED',
      'Settlement',
      settlement.id,
      null,
      { amountCents: dto.amountCents, orgId },
    );

    return settlement;
  }

  // ── Get my settlements ────────────────────────────────────────────────────────

  async getMySettlements(userId: string) {
    const membership = await this.prisma.orgMember.findFirst({
      where: { userId, role: 'OWNER' },
      select: { organizationId: true },
    });
    if (!membership) throw new NotFoundException('No organization found');
    return this.prisma.settlement.findMany({
      where: { organizationId: membership.organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Get one ───────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const s = await this.prisma.settlement.findUnique({
      where: { id },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        items: true,
      },
    });
    if (!s) throw new NotFoundException('Settlement not found');
    return s;
  }

  // ── Admin: list all ───────────────────────────────────────────────────────────

  listAll(status?: string) {
    return this.prisma.settlement.findMany({
      where: status ? { status: status as never } : undefined,
      include: {
        organization: { select: { id: true, name: true, slug: true, contactEmail: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  // ── Admin: approve ────────────────────────────────────────────────────────────

  async approve(id: string, dto: ReviewSettlementDto, ctx: AuditContext) {
    const s = await this.findOne(id);
    if (s.status !== 'PENDING' && s.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Cannot approve settlement in status ${s.status}`);
    }

    // Re-validate balance at approval time
    const balance = await this.ledger.getBalance(s.organizationId);
    if (s.amountCents > balance.availableCents) {
      throw new BadRequestException(
        `Insufficient balance at approval time. Available: ₱${(balance.availableCents / 100).toFixed(2)}`,
      );
    }

    await this.prisma.settlement.update({
      where: { id },
      data: {
        status: 'APPROVED',
        reviewedByUserId: ctx.adminId,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote ?? null,
      },
    });

    await this.audit.log(ctx, 'SETTLEMENT_APPROVED', 'Settlement', id,
      { status: s.status }, { status: 'APPROVED' });

    return { message: 'Settlement approved' };
  }

  // ── Admin: reject ─────────────────────────────────────────────────────────────

  async reject(id: string, dto: ReviewSettlementDto, ctx: AuditContext) {
    const s = await this.findOne(id);
    if (!['PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(s.status)) {
      throw new BadRequestException(`Cannot reject settlement in status ${s.status}`);
    }

    await this.prisma.settlement.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewedByUserId: ctx.adminId,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote ?? null,
      },
    });

    await this.audit.log(ctx, 'SETTLEMENT_REJECTED', 'Settlement', id,
      { status: s.status }, { status: 'REJECTED' });

    return { message: 'Settlement rejected' };
  }

  // ── Admin: mark paid ──────────────────────────────────────────────────────────

  async markPaid(id: string, dto: MarkPaidDto, ctx: AuditContext) {
    const s = await this.findOne(id);
    if (s.status !== 'APPROVED') {
      throw new BadRequestException('Only APPROVED settlements can be marked as paid');
    }

    // Write settlement debit to ledger
    const ledgerEntry = await this.ledger.recordSettlement(
      id,
      s.organizationId,
      s.amountCents,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.settlement.update({
        where: { id },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          providerRef: dto.providerRef ?? null,
          reviewNote: dto.notes ? `${s.reviewNote ?? ''}\n${dto.notes}`.trim() : s.reviewNote,
        },
      });
      // Link ledger entry to settlement
      await tx.settlementItem.create({
        data: {
          settlementId: id,
          ledgerEntryId: ledgerEntry.id,
          amountCents: s.amountCents,
        },
      });
    });

    await this.audit.log(ctx, 'SETTLEMENT_PAID', 'Settlement', id,
      { status: 'APPROVED' }, { status: 'PAID', providerRef: dto.providerRef });

    this.logger.log(`Settlement ${id} marked PAID — ₱${(s.amountCents / 100).toFixed(2)} to org ${s.organizationId}`);
    return { message: 'Settlement marked as paid' };
  }
}
