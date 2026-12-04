import {
  Injectable, NotFoundException, BadRequestException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';
import { EXEMPT_TICKET_TYPES, gatewayRefundFraction, type ExemptTicketType } from '../ledger/accounts';

export interface FeeCalculation {
  grossCents: number;        // ticket price paid by customer
  platformFeeCents: number;  // BYS 1% fee (0 for exempt tickets)
  gatewayFeeCents: number;   // payment provider fee
  organizerNetCents: number; // what organizer receives
  feeRateBps: number;        // rate applied (basis points; 0 for exempt)
  isExempt: boolean;         // true = free promo or admin test ticket
}

export interface RefundFeeReversal {
  platformReversalCents: number;  // platform fee to reverse
  gatewayReversalCents: number;   // gateway fee to reverse (per provider policy)
  netReversalCents: number;       // organizer net to reverse
  isPartial: boolean;
  refundRatio: number;            // 0.0–1.0
}

@Injectable()
export class PlatformFeeService {
  private readonly logger = new Logger(PlatformFeeService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ── Active config ─────────────────────────────────────────────────────────────

  async getActiveConfig() {
    const config = await this.prisma.platformFeeConfig.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return config ?? { id: null, rateBps: 100, minFeeCents: 0, maxFeeCents: null, description: 'Default 1%' };
  }

  async getEffectiveRateBps(organizationId: string | null, fallbackBps?: number): Promise<number> {
    if (organizationId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { platformFeeRateBps: true },
      });
      if (org?.platformFeeRateBps !== null && org?.platformFeeRateBps !== undefined) {
        return org.platformFeeRateBps;
      }
    }
    if (fallbackBps !== undefined) return fallbackBps;
    const config = await this.getActiveConfig();
    return config.rateBps;
  }

  // ── Calculate fees for a normal paid ticket ───────────────────────────────────
  //
  // Fee rules:
  //   Successful eligible purchase  → 1% platform fee
  //   Failed payment                → 0% (never called — no ledger entry written)
  //   Expired reservation           → 0% (never called)
  //   Cancelled unpaid order        → 0% (never called)
  //   Free promotional ticket       → 0% (ticketType = FREE_PROMO)
  //   Admin-created test ticket     → 0% (ticketType = ADMIN_TEST)

  async calculate(
    ticketPriceCents: number,
    gatewayFeeCents: number,
    organizationId: string | null,
    ticketType?: ExemptTicketType,
  ): Promise<FeeCalculation> {
    // Exempt ticket types always have 0 platform fee
    if (ticketType && EXEMPT_TICKET_TYPES.has(ticketType)) {
      return {
        grossCents: ticketPriceCents,
        platformFeeCents: 0,
        gatewayFeeCents,
        organizerNetCents: Math.max(0, ticketPriceCents - gatewayFeeCents),
        feeRateBps: 0,
        isExempt: true,
      };
    }

    const config = await this.getActiveConfig();
    const rateBps = organizationId
      ? await this.getEffectiveRateBps(organizationId, config.rateBps)
      : config.rateBps;

    let platformFeeCents = Math.round(ticketPriceCents * rateBps / 10000);

    if (config.minFeeCents > 0) {
      platformFeeCents = Math.max(platformFeeCents, config.minFeeCents);
    }
    if (config.maxFeeCents !== null && config.maxFeeCents !== undefined) {
      platformFeeCents = Math.min(platformFeeCents, config.maxFeeCents);
    }

    return {
      grossCents: ticketPriceCents,
      platformFeeCents,
      gatewayFeeCents,
      organizerNetCents: Math.max(0, ticketPriceCents - platformFeeCents - gatewayFeeCents),
      feeRateBps: rateBps,
      isExempt: false,
    };
  }

  // ── Calculate fee reversal for a refund ───────────────────────────────────────
  //
  // Refund rules:
  //   Full refund    → reverse 100% of platform fee; gateway per provider policy
  //   Partial refund → proportional platform fee reversal; gateway per provider policy
  //
  // Gateway refund policy (see accounts.ts):
  //   HitPay / PayMongo → gateway fee NOT refunded (provider keeps it)
  //   Stripe            → gateway fee refunded on full refund only
  //   Mock              → gateway fee always refunded (test environment)

  calculateRefundReversal(
    refundAmountCents: number,
    originalFees: FeeCalculation,
    gatewayProvider: string,
  ): RefundFeeReversal {
    const isPartial = refundAmountCents < originalFees.grossCents;
    const ratio = originalFees.grossCents > 0
      ? refundAmountCents / originalFees.grossCents
      : 0;

    // Platform fee reversal is always proportional
    const platformReversalCents = Math.round(originalFees.platformFeeCents * ratio);

    // Gateway reversal follows provider policy
    const gwFraction = gatewayRefundFraction(
      gatewayProvider,
      refundAmountCents,
      originalFees.grossCents,
    );
    const gatewayReversalCents = Math.round(originalFees.gatewayFeeCents * gwFraction);

    // Net reversal = what the organizer owes back
    const netReversalCents = Math.max(
      0,
      refundAmountCents - platformReversalCents - gatewayReversalCents,
    );

    return {
      platformReversalCents,
      gatewayReversalCents,
      netReversalCents,
      isPartial,
      refundRatio: ratio,
    };
  }

  // ── Admin: list all configs ───────────────────────────────────────────────────

  listConfigs() {
    return this.prisma.platformFeeConfig.findMany({ orderBy: { createdAt: 'desc' } });
  }

  // ── Admin: create new active config (immutable — never updates existing) ──────

  async setConfig(
    rateBps: number,
    minFeeCents: number,
    maxFeeCents: number | null,
    description: string,
    ctx: AuditContext,
  ) {
    if (rateBps < 0 || rateBps > 5000) {
      throw new BadRequestException('rateBps must be between 0 and 5000 (0%–50%)');
    }

    // Deactivate existing — historical orders retain their feeConfigId snapshot
    await this.prisma.platformFeeConfig.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    const config = await this.prisma.platformFeeConfig.create({
      data: {
        rateBps,
        minFeeCents,
        maxFeeCents: maxFeeCents ?? undefined,
        description,
        isActive: true,
        setByUserId: ctx.adminId,
      },
    });

    await this.audit.log(
      ctx, 'FEE_CONFIG_UPDATED', 'PlatformFeeConfig', config.id,
      null, { rateBps, minFeeCents, maxFeeCents, description },
    );

    this.logger.log(`Platform fee updated to ${rateBps}bps by ${ctx.adminId}`);
    return config;
  }

  // ── Admin: org-level fee override ─────────────────────────────────────────────

  async setOrgFeeOverride(orgId: string, rateBps: number | null, ctx: AuditContext) {
    if (rateBps !== null && (rateBps < 0 || rateBps > 5000)) {
      throw new BadRequestException('rateBps must be between 0 and 5000');
    }
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');

    await this.prisma.organization.update({
      where: { id: orgId },
      data: { platformFeeRateBps: rateBps },
    });

    await this.audit.log(
      ctx, 'FEE_CONFIG_UPDATED', 'Organization', orgId,
      { platformFeeRateBps: org.platformFeeRateBps },
      { platformFeeRateBps: rateBps },
    );

    return { message: rateBps === null ? 'Org fee override cleared' : `Org fee set to ${rateBps}bps` };
  }

  // ── Revenue summary ───────────────────────────────────────────────────────────

  async getRevenueSummary(from?: Date, to?: Date) {
    const dateFilter = from || to ? {
      createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) },
    } : {};

    const [total, byOrg] = await Promise.all([
      this.prisma.ledgerEntry.aggregate({
        where: { type: 'PLATFORM_FEE_DEBIT', ...dateFilter },
        _sum: { amountCents: true }, _count: true,
      }),
      this.prisma.ledgerEntry.groupBy({
        by: ['organizationId'],
        where: { type: 'PLATFORM_FEE_DEBIT', ...dateFilter },
        _sum: { amountCents: true }, _count: true,
        orderBy: { _sum: { amountCents: 'desc' } },
        take: 20,
      }),
    ]);

    return {
      totalRevenueCents: total._sum.amountCents ?? 0,
      transactionCount: total._count,
      byOrganization: byOrg.map((r) => ({
        organizationId: r.organizationId,
        revenueCents: r._sum.amountCents ?? 0,
        count: r._count,
      })),
    };
  }

  getTransactions(orgId?: string, limit = 100, offset = 0) {
    return this.prisma.ledgerEntry.findMany({
      where: { type: 'PLATFORM_FEE_DEBIT', ...(orgId && { organizationId: orgId }) },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }
}
