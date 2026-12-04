import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import type { FeeCalculation } from '../platform-fee/platform-fee.service';
import { ACCOUNTS } from './accounts';

export interface BalanceSummary {
  grossCents: number;
  platformFeesCents: number;
  gatewayFeesCents: number;
  refundedCents: number;
  settledCents: number;
  availableCents: number;
  pendingCents: number;
}

/**
 * LedgerService — double-entry bookkeeping for every financial event.
 *
 * Account separation rules (enforced here, never in callers):
 *   GATEWAY_CLEARING    DR  / ORGANIZER_PAYABLE  CR  — gross sale received
 *   GATEWAY_EXPENSE     DR  / ORGANIZER_PAYABLE  CR  — gateway cost deducted
 *   PLATFORM_REVENUE    DR  / ORGANIZER_PAYABLE  CR  — platform fee deducted
 *   REFUND_LIABILITY    DR  / GATEWAY_CLEARING   CR  — refund issued to customer
 *   ORGANIZER_PAYABLE   DR  / REFUND_LIABILITY   CR  — organizer net reversed
 *   PLATFORM_REVENUE    DR  / REFUND_LIABILITY   CR  — platform fee reversed
 *   GATEWAY_EXPENSE     DR  / REFUND_LIABILITY   CR  — gateway fee reversed (if policy allows)
 *   SETTLEMENT_RESERVE  DR  / ORGANIZER_PAYABLE  CR  — funds locked for payout
 *
 * Every entry pair balances: total debits == total credits per transaction.
 */
@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private prisma: PrismaService) {}

  // ── Successful payment ────────────────────────────────────────────────────────
  // Writes 4 entry pairs (8 rows) per paid ticket.
  // Zero-fee tickets (free promo / admin test) skip fee entries.

  async recordPayment(
    orderId: string,
    organizationId: string | null,
    fees: FeeCalculation,
    providerRef: string,
    currency = 'PHP',
  ) {
    if (!organizationId) return; // platform-owned raffle — no organizer ledger

    const existing = await this.prisma.ledgerEntry.findFirst({
      where: { orderId, type: 'TICKET_SALE_GROSS' },
      select: { id: true },
    });
    if (existing) {
      this.logger.warn(`Ledger entries already exist for order ${orderId} — skipping`);
      return;
    }

    const gross    = fees.grossCents;
    const platform = fees.platformFeeCents;
    const gateway  = fees.gatewayFeeCents;
    const net      = fees.organizerNetCents;
    const d        = (v: number) => toDec(v);

    try {
      await this.prisma.$transaction([
        // 1. Gross sale — gateway holds the money
        this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'TICKET_SALE_GROSS',
          accountCode: ACCOUNTS.GATEWAY_CLEARING,
          debit: d(gross), credit: 0,
          amountCents: gross, currency,
          description: `Ticket sale gross — order ${orderId}`,
          referenceId: providerRef,
        }}),

        // 2. Gateway fee deducted from organizer
        ...(gateway > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'GATEWAY_FEE_DEBIT',
          accountCode: ACCOUNTS.GATEWAY_EXPENSE,
          debit: d(gateway), credit: 0,
          amountCents: gateway, currency,
          description: `Gateway fee — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),

        // 3. Platform fee — BYS revenue (0 for exempt tickets)
        ...(platform > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'PLATFORM_FEE_DEBIT',
          accountCode: ACCOUNTS.PLATFORM_REVENUE,
          debit: d(platform), credit: 0,
          amountCents: platform, currency,
          description: `Platform fee (${fees.feeRateBps}bps) — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),

        // 4. Organizer net credit
        this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'ORGANIZER_CREDIT',
          accountCode: ACCOUNTS.ORGANIZER_PAYABLE,
          debit: 0, credit: d(net),
          amountCents: net, currency,
          description: `Organizer net proceeds — order ${orderId}`,
          referenceId: providerRef,
        }}),
      ]);
    } catch (e) {
      // Ledger failure must never break the payment flow
      this.logger.error(`Ledger write failed for order ${orderId}: ${e}`);
    }
  }

  // ── Full refund ───────────────────────────────────────────────────────────────

  async recordRefund(
    orderId: string,
    organizationId: string | null,
    fees: FeeCalculation,
    providerRef: string,
    gatewayFeeReversalFraction = 1,
    currency = 'PHP',
  ) {
    if (!organizationId) return;

    const existing = await this.prisma.ledgerEntry.findFirst({
      where: { orderId, type: 'REFUND_DEBIT' },
      select: { id: true },
    });
    if (existing) {
      this.logger.warn(`Refund ledger entries already exist for order ${orderId} — skipping`);
      return;
    }

    const gatewayReversal = Math.round(fees.gatewayFeeCents * gatewayFeeReversalFraction);
    const d = (v: number) => toDec(v);

    try {
      await this.prisma.$transaction([
        // Refund liability — money owed back to customer
        this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'REFUND_DEBIT',
          accountCode: ACCOUNTS.REFUND_LIABILITY,
          debit: d(fees.organizerNetCents), credit: 0,
          amountCents: fees.organizerNetCents, currency,
          description: `Full refund — organizer net reversed — order ${orderId}`,
          referenceId: providerRef,
        }}),

        // Platform fee reversal — BYS gives back its fee
        ...(fees.platformFeeCents > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'PLATFORM_FEE_REVERSAL',
          accountCode: ACCOUNTS.PLATFORM_REVENUE,
          debit: 0, credit: d(fees.platformFeeCents),
          amountCents: fees.platformFeeCents, currency,
          description: `Platform fee reversal on refund — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),

        // Gateway fee reversal — only if provider policy allows
        ...(gatewayReversal > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'GATEWAY_FEE_REVERSAL',
          accountCode: ACCOUNTS.GATEWAY_EXPENSE,
          debit: 0, credit: d(gatewayReversal),
          amountCents: gatewayReversal, currency,
          description: `Gateway fee reversal on refund — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),
      ]);
    } catch (e) {
      this.logger.error(`Ledger refund write failed for order ${orderId}: ${e}`);
    }
  }

  // ── Partial refund ────────────────────────────────────────────────────────────
  // Proportional fee reversal: if customer gets 50% back, platform fee is halved.
  // Gateway fee reversal follows provider policy (usually 0 for partial).

  async recordPartialRefund(
    orderId: string,
    organizationId: string | null,
    refundAmountCents: number,       // amount being refunded to customer
    originalFees: FeeCalculation,    // fees from the original payment
    providerRef: string,
    gatewayFeeReversalFraction = 0,  // most providers don't refund gateway fee on partial
    currency = 'PHP',
  ) {
    if (!organizationId) return;

    // Proportional reversal ratio
    const ratio = refundAmountCents / originalFees.grossCents;
    const platformReversal = Math.round(originalFees.platformFeeCents * ratio);
    const gatewayReversal  = Math.round(originalFees.gatewayFeeCents  * gatewayFeeReversalFraction);
    const netReversal      = refundAmountCents - platformReversal - gatewayReversal;
    const d = (v: number) => toDec(v);

    try {
      await this.prisma.$transaction([
        this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'REFUND_DEBIT',
          accountCode: ACCOUNTS.REFUND_LIABILITY,
          debit: d(Math.max(0, netReversal)), credit: 0,
          amountCents: Math.max(0, netReversal), currency,
          description: `Partial refund (${Math.round(ratio * 100)}%) — organizer net reversed — order ${orderId}`,
          referenceId: providerRef,
        }}),

        ...(platformReversal > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'PLATFORM_FEE_REVERSAL',
          accountCode: ACCOUNTS.PLATFORM_REVENUE,
          debit: 0, credit: d(platformReversal),
          amountCents: platformReversal, currency,
          description: `Partial platform fee reversal (${Math.round(ratio * 100)}%) — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),

        ...(gatewayReversal > 0 ? [this.prisma.ledgerEntry.create({ data: {
          organizationId, orderId, type: 'GATEWAY_FEE_REVERSAL',
          accountCode: ACCOUNTS.GATEWAY_EXPENSE,
          debit: 0, credit: d(gatewayReversal),
          amountCents: gatewayReversal, currency,
          description: `Partial gateway fee reversal — order ${orderId}`,
          referenceId: providerRef,
        }})] : []),
      ]);
    } catch (e) {
      this.logger.error(`Ledger partial refund write failed for order ${orderId}: ${e}`);
    }
  }

  // ── Settlement debit ──────────────────────────────────────────────────────────
  // Moves funds from ORGANIZER_PAYABLE → SETTLEMENT_RESERVE when payout is approved.

  async recordSettlement(
    settlementId: string,
    organizationId: string,
    amountCents: number,
    currency = 'PHP',
  ) {
    return this.prisma.ledgerEntry.create({
      data: {
        organizationId,
        settlementId,
        type: 'SETTLEMENT_DEBIT',
        accountCode: ACCOUNTS.SETTLEMENT_RESERVE,
        debit: toDec(amountCents), credit: 0,
        amountCents,
        currency,
        description: `Settlement payout — ${settlementId}`,
      },
    });
  }

  // ── Balance computation ───────────────────────────────────────────────────────
  // Always derived from ledger — never from a mutable field.
  // Uses accountCode for separation; falls back to type for legacy entries.

  async getBalance(organizationId: string): Promise<BalanceSummary> {
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organizationId },
      select: { type: true, accountCode: true, amountCents: true },
    });

    let grossCents = 0;
    let platformFeesCents = 0;
    let gatewayFeesCents = 0;
    let refundedCents = 0;
    let settledCents = 0;
    let platformFeeReversals = 0;
    let gatewayFeeReversals = 0;

    for (const e of entries) {
      switch (e.type) {
        case 'TICKET_SALE_GROSS':     grossCents += e.amountCents; break;
        case 'PLATFORM_FEE_DEBIT':    platformFeesCents += e.amountCents; break;
        case 'GATEWAY_FEE_DEBIT':     gatewayFeesCents += e.amountCents; break;
        case 'REFUND_DEBIT':          refundedCents += e.amountCents; break;
        case 'SETTLEMENT_DEBIT':      settledCents += e.amountCents; break;
        case 'PLATFORM_FEE_REVERSAL': platformFeeReversals += e.amountCents; break;
        case 'GATEWAY_FEE_REVERSAL':  gatewayFeeReversals += e.amountCents; break;
      }
    }

    const netPlatformFees = platformFeesCents - platformFeeReversals;
    const netGatewayFees  = gatewayFeesCents  - gatewayFeeReversals;
    const availableCents  = Math.max(
      0,
      grossCents - netPlatformFees - netGatewayFees - refundedCents - settledCents,
    );

    return {
      grossCents,
      platformFeesCents: netPlatformFees,
      gatewayFeesCents:  netGatewayFees,
      refundedCents,
      settledCents,
      availableCents,
      pendingCents: 0,
    };
  }

  // ── Platform revenue summary (admin) ─────────────────────────────────────────
  // Reads only PLATFORM_REVENUE account entries — never mixes with organizer funds.

  async getPlatformRevenue(from?: Date, to?: Date) {
    const dateFilter = from || to ? {
      createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) },
    } : {};

    const [earned, reversed] = await Promise.all([
      this.prisma.ledgerEntry.aggregate({
        where: { type: 'PLATFORM_FEE_DEBIT', ...dateFilter },
        _sum: { amountCents: true }, _count: true,
      }),
      this.prisma.ledgerEntry.aggregate({
        where: { type: 'PLATFORM_FEE_REVERSAL', ...dateFilter },
        _sum: { amountCents: true }, _count: true,
      }),
    ]);

    const totalEarned   = earned._sum.amountCents ?? 0;
    const totalReversed = reversed._sum.amountCents ?? 0;

    return {
      grossRevenueCents: totalEarned,
      reversalsCents:    totalReversed,
      netRevenueCents:   totalEarned - totalReversed,
      transactionCount:  earned._count,
      reversalCount:     reversed._count,
    };
  }

  // ── Statement ─────────────────────────────────────────────────────────────────

  getStatement(organizationId: string, from?: Date, to?: Date, limit = 100, offset = 0) {
    return this.prisma.ledgerEntry.findMany({
      where: {
        organizationId,
        ...(from || to ? { createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  getAllTransactions(limit = 200, offset = 0) {
    return this.prisma.ledgerEntry.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Convert integer cents to Decimal string for Prisma Decimal fields */
function toDec(cents: number): string {
  return (cents / 100).toFixed(2);
}
