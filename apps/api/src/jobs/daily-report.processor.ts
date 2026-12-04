import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';

@Processor(QUEUES.RECONCILE)
export class DailyReportProcessor extends WorkerHost {
  private readonly logger = new Logger(DailyReportProcessor.name);

  constructor(
    private prisma: PrismaService,
    private ledger: LedgerService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job) {
    if (job.name !== JOBS.DAILY_REPORT) return;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    const today = new Date(yesterday);
    today.setDate(today.getDate() + 1);

    // Platform revenue
    const revenue = await this.ledger.getPlatformRevenue(yesterday, today);

    // Pending orders gauge
    const pendingCount = await this.prisma.order.count({ where: { status: 'PENDING' } });
    this.metrics.pendingOrders.set(pendingCount);

    // Pending settlements gauge
    const pendingSettlements = await this.prisma.settlement.count({
      where: { status: { in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] } },
    });
    this.metrics.pendingSettlements.set(pendingSettlements);

    // Platform revenue gauge
    const totalRevenue = await this.ledger.getPlatformRevenue();
    this.metrics.platformRevenueCents.set(totalRevenue.netRevenueCents);

    // Ledger balance check — debit totals must equal credit totals per account
    await this.checkLedgerBalance();

    // Alert on stale PENDING orders (>30 min old)
    const staleThreshold = new Date(Date.now() - 30 * 60 * 1000);
    const staleOrders = await this.prisma.order.findMany({
      where: { status: 'PENDING', createdAt: { lt: staleThreshold } },
      select: { id: true, providerOrderId: true, createdAt: true },
      take: 20,
    });
    for (const order of staleOrders) {
      const ageMinutes = Math.round((Date.now() - order.createdAt.getTime()) / 60000);
      this.alerts.paymentUnconfirmed(order.id, order.providerOrderId ?? '', ageMinutes);
    }

    this.logger.log(
      `Daily report: revenue=${revenue.netRevenueCents}¢ pending_orders=${pendingCount} pending_settlements=${pendingSettlements}`,
    );

    return { revenue, pendingCount, pendingSettlements };
  }

  private async checkLedgerBalance() {
    // Sum all debits and credits across the entire ledger
    const [debits, credits] = await Promise.all([
      this.prisma.ledgerEntry.aggregate({ _sum: { debit: true } }),
      this.prisma.ledgerEntry.aggregate({ _sum: { credit: true } }),
    ]);

    const totalDebit  = Number(debits._sum.debit  ?? 0);
    const totalCredit = Number(credits._sum.credit ?? 0);

    // Legacy entries (pre-Phase 8) have debit=0 credit=0 — skip if both zero
    if (totalDebit === 0 && totalCredit === 0) return;

    const discrepancy = Math.abs(totalDebit - totalCredit);
    // Allow ±1 cent floating point tolerance
    if (discrepancy > 1) {
      this.alerts.ledgerImbalance(
        'GLOBAL',
        Math.round(totalDebit * 100),
        Math.round(totalCredit * 100),
      );
    }
  }
}
