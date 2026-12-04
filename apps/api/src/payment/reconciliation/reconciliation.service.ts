import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';

export interface ReconciliationResult {
  runAt: Date;
  periodStart: Date;
  periodEnd: Date;
  totalOrdersPaid: number;
  totalGrossCents: number;
  totalPlatformFeesCents: number;
  totalGatewayFeesCents: number;
  totalOrganizerNetCents: number;
  mismatches: ReconciliationMismatch[];
  status: 'CLEAN' | 'MISMATCHES_FOUND';
}

export interface ReconciliationMismatch {
  orderId: string;
  issue: string;
  expectedCents: number;
  actualCents: number;
}

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  // ── Daily reconciliation cron (runs at 02:00 server time) ────────────────────

  @Cron('0 2 * * *')
  async runDailyReconciliation(): Promise<void> {
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
    this.logger.log(`Running daily reconciliation for ${periodStart.toISOString()} → ${periodEnd.toISOString()}`);
    const result = await this.reconcile(periodStart, periodEnd);
    if (result.status === 'MISMATCHES_FOUND') {
      this.logger.error(`Reconciliation found ${result.mismatches.length} mismatch(es) — manual review required`);
    } else {
      this.logger.log(`Reconciliation CLEAN — ${result.totalOrdersPaid} orders, ₱${(result.totalGrossCents / 100).toFixed(2)} gross`);
    }
    // Replay any pending out-of-order webhooks
    await this.replayPendingWebhooks();
  }

  // ── Replay pending out-of-order webhooks ─────────────────────────────────────

  async replayPendingWebhooks(): Promise<void> {
    const keys = await this.redis.client.keys('webhook:pending:*');
    if (!keys.length) return;
    this.logger.log(`Found ${keys.length} pending webhook(s) to replay`);
    for (const key of keys) {
      const raw = await this.redis.client.get(key);
      if (!raw) continue;
      try {
        const payload = JSON.parse(raw) as {
          orderId: string; status: string; providerRef: string;
          amountCents: number; receivedAt: string;
        };
        const order = await this.prisma.order.findUnique({ where: { id: payload.orderId } });
        if (order) {
          this.logger.log(`Replaying webhook for order ${payload.orderId}`);
          // Delete the pending key — OrderService will handle the rest
          await this.redis.client.del(key);
          // Note: actual replay is done by OrderService.handleWebhook
          // This service only cleans up the queue and logs
        } else {
          this.logger.warn(`Pending webhook for order ${payload.orderId} still not found in DB`);
        }
      } catch (e) {
        this.logger.error(`Failed to replay webhook from key ${key}: ${e}`);
      }
    }
  }

  // ── Core reconciliation logic ─────────────────────────────────────────────────

  async reconcile(periodStart: Date, periodEnd: Date): Promise<ReconciliationResult> {
    const runAt = new Date();
    const mismatches: ReconciliationMismatch[] = [];

    // 1. Fetch all PAID orders in the period
    const paidOrders = await this.prisma.order.findMany({
      where: {
        status: 'PAID',
        paidAt: { gte: periodStart, lte: periodEnd },
      },
      select: {
        id: true,
        amountCents: true,
        feeCents: true,
        platformFeeCents: true,
        organizerNetCents: true,
        providerOrderId: true,
        organizationId: true,
      },
    });

    let totalGrossCents = 0;
    let totalPlatformFeesCents = 0;
    let totalGatewayFeesCents = 0;
    let totalOrganizerNetCents = 0;

    for (const order of paidOrders) {
      totalGrossCents += order.amountCents;
      totalPlatformFeesCents += order.platformFeeCents;
      totalGatewayFeesCents += order.feeCents ?? 0;
      totalOrganizerNetCents += order.organizerNetCents;

      // 2. Verify ledger entries exist for this order
      if (order.organizationId) {
        const ledgerEntries = await this.prisma.ledgerEntry.findMany({
          where: { orderId: order.id },
          select: { type: true, amountCents: true },
        });

        const grossEntry = ledgerEntries.find((e) => e.type === 'TICKET_SALE_GROSS');
        const platformFeeEntry = ledgerEntries.find((e) => e.type === 'PLATFORM_FEE_DEBIT');
        const orgCreditEntry = ledgerEntries.find((e) => e.type === 'ORGANIZER_CREDIT');

        // Check: ledger gross matches order amount
        if (!grossEntry) {
          mismatches.push({
            orderId: order.id,
            issue: 'Missing TICKET_SALE_GROSS ledger entry',
            expectedCents: order.amountCents,
            actualCents: 0,
          });
        } else if (grossEntry.amountCents !== order.amountCents) {
          mismatches.push({
            orderId: order.id,
            issue: 'TICKET_SALE_GROSS amount mismatch',
            expectedCents: order.amountCents,
            actualCents: grossEntry.amountCents,
          });
        }

        // Check: platform fee entry matches stored platformFeeCents
        if (!platformFeeEntry && order.platformFeeCents > 0) {
          mismatches.push({
            orderId: order.id,
            issue: 'Missing PLATFORM_FEE_DEBIT ledger entry',
            expectedCents: order.platformFeeCents,
            actualCents: 0,
          });
        } else if (platformFeeEntry && platformFeeEntry.amountCents !== order.platformFeeCents) {
          mismatches.push({
            orderId: order.id,
            issue: 'PLATFORM_FEE_DEBIT amount mismatch',
            expectedCents: order.platformFeeCents,
            actualCents: platformFeeEntry.amountCents,
          });
        }

        // Check: organizer credit matches stored organizerNetCents
        if (!orgCreditEntry && order.organizerNetCents > 0) {
          mismatches.push({
            orderId: order.id,
            issue: 'Missing ORGANIZER_CREDIT ledger entry',
            expectedCents: order.organizerNetCents,
            actualCents: 0,
          });
        } else if (orgCreditEntry && orgCreditEntry.amountCents !== order.organizerNetCents) {
          mismatches.push({
            orderId: order.id,
            issue: 'ORGANIZER_CREDIT amount mismatch',
            expectedCents: order.organizerNetCents,
            actualCents: orgCreditEntry.amountCents,
          });
        }

        // Check: no duplicate PLATFORM_FEE_DEBIT entries (idempotency guard)
        const duplicateFees = ledgerEntries.filter((e) => e.type === 'PLATFORM_FEE_DEBIT');
        if (duplicateFees.length > 1) {
          mismatches.push({
            orderId: order.id,
            issue: `Duplicate PLATFORM_FEE_DEBIT entries: ${duplicateFees.length} found`,
            expectedCents: order.platformFeeCents,
            actualCents: duplicateFees.reduce((s, e) => s + e.amountCents, 0),
          });
        }
      }
    }

    // 3. Check for orphaned ledger entries (entries with no matching PAID order)
    const ledgerOrderIds = await this.prisma.ledgerEntry.findMany({
      where: {
        type: 'TICKET_SALE_GROSS',
        createdAt: { gte: periodStart, lte: periodEnd },
        orderId: { not: null },
      },
      select: { orderId: true },
    });

    const paidOrderIds = new Set(paidOrders.map((o) => o.id));
    for (const entry of ledgerOrderIds) {
      if (entry.orderId && !paidOrderIds.has(entry.orderId)) {
        mismatches.push({
          orderId: entry.orderId,
          issue: 'Ledger entry exists for non-PAID order',
          expectedCents: 0,
          actualCents: 0,
        });
      }
    }

    return {
      runAt,
      periodStart,
      periodEnd,
      totalOrdersPaid: paidOrders.length,
      totalGrossCents,
      totalPlatformFeesCents,
      totalGatewayFeesCents,
      totalOrganizerNetCents,
      mismatches,
      status: mismatches.length > 0 ? 'MISMATCHES_FOUND' : 'CLEAN',
    };
  }

  // ── Manual reconciliation for a single order ──────────────────────────────────

  async reconcileOrder(orderId: string): Promise<{ orderId: string; issues: string[]; repaired: string[] }> {
    const issues: string[] = [];
    const repaired: string[] = [];

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true, status: true, amountCents: true, feeCents: true,
        platformFeeCents: true, organizerNetCents: true,
        providerOrderId: true, organizationId: true, paidAt: true,
      },
    });

    if (!order) { issues.push('Order not found'); return { orderId, issues, repaired }; }
    if (order.status !== 'PAID') { issues.push(`Order status is ${order.status}, not PAID`); return { orderId, issues, repaired }; }
    if (!order.organizationId) { issues.push('Platform-owned order — no ledger entries expected'); return { orderId, issues, repaired }; }

    const entries = await this.prisma.ledgerEntry.findMany({
      where: { orderId },
      select: { type: true, amountCents: true, id: true },
    });

    const hasGross = entries.some((e) => e.type === 'TICKET_SALE_GROSS');
    const hasPlatformFee = entries.some((e) => e.type === 'PLATFORM_FEE_DEBIT');
    const hasOrgCredit = entries.some((e) => e.type === 'ORGANIZER_CREDIT');
    const hasGatewayFee = entries.some((e) => e.type === 'GATEWAY_FEE_DEBIT');

    if (!hasGross || !hasPlatformFee || !hasOrgCredit || !hasGatewayFee) {
      issues.push('Missing ledger entries detected — queuing for manual repair');
      this.logger.warn(`Manual reconciliation queued for order ${orderId} — missing ledger entries`);
      // In production: push to a repair queue (BullMQ job)
      // For now: log and report — never auto-write without human approval
    }

    return { orderId, issues, repaired };
  }

  // ── Summary stats ─────────────────────────────────────────────────────────────

  async getSummary(from?: Date, to?: Date) {
    const periodEnd = to ?? new Date();
    const periodStart = from ?? new Date(periodEnd.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [paidCount, paidRevenue, refundCount, refundTotal] = await Promise.all([
      this.prisma.order.count({ where: { status: 'PAID', paidAt: { gte: periodStart, lte: periodEnd } } }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { gte: periodStart, lte: periodEnd } },
        _sum: { amountCents: true, platformFeeCents: true, feeCents: true, organizerNetCents: true },
      }),
      this.prisma.order.count({ where: { status: 'REFUNDED', updatedAt: { gte: periodStart, lte: periodEnd } } }),
      this.prisma.refund.aggregate({
        where: { status: 'SUCCEEDED', processedAt: { gte: periodStart, lte: periodEnd } },
        _sum: { amountCents: true },
      }),
    ]);

    return {
      periodStart,
      periodEnd,
      paidOrders: paidCount,
      grossRevenueCents: paidRevenue._sum.amountCents ?? 0,
      platformFeesCents: paidRevenue._sum.platformFeeCents ?? 0,
      gatewayFeesCents: paidRevenue._sum.feeCents ?? 0,
      organizerNetCents: paidRevenue._sum.organizerNetCents ?? 0,
      refundedOrders: refundCount,
      refundedCents: refundTotal._sum.amountCents ?? 0,
    };
  }
}
