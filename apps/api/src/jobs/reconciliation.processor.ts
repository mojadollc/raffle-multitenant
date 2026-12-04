import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';

export interface ReconciliationJobData {
  provider: string;
  fromDate: string;
  toDate: string;
}

@Processor(QUEUES.RECONCILE)
export class ReconciliationProcessor extends WorkerHost {
  private readonly logger = new Logger(ReconciliationProcessor.name);

  constructor(
    private prisma: PrismaService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job<ReconciliationJobData>) {
    if (job.name !== JOBS.GATEWAY_RECONCILE) return;

    const { provider, fromDate, toDate } = job.data;
    const from = new Date(fromDate);
    const to   = new Date(toDate);

    this.logger.log(`Reconciliation: provider=${provider} from=${fromDate} to=${toDate}`);

    // Find all PAID orders in window that have a reconciliation record
    const reconciliations = await this.prisma.paymentReconciliation.findMany({
      where: {
        status: { not: 'MATCHED' },
        createdAt: { gte: from, lte: to },
        order: { status: 'PAID' },
      },
      include: { order: { select: { id: true, amountCents: true } } },
      take: 500,
    });

    let mismatches = 0;
    for (const rec of reconciliations) {
      if (rec.discrepancyCents !== 0) {
        this.alerts.reconciliationMismatch(
          rec.orderId, provider, rec.providerAmount, rec.ledgerAmount,
        );
        mismatches++;
      }
    }

    // Check for PAID orders with no ledger TICKET_SALE_GROSS entry (unconfirmed payments)
    const paidOrders = await this.prisma.order.findMany({
      where: { status: 'PAID', paidAt: { gte: from, lte: to }, organizationId: { not: null } },
      select: { id: true, providerOrderId: true, paidAt: true },
    });

    for (const order of paidOrders) {
      const ledgerEntry = await this.prisma.ledgerEntry.findFirst({
        where: { orderId: order.id, type: 'TICKET_SALE_GROSS' },
        select: { id: true },
      });
      if (!ledgerEntry) {
        const ageMinutes = Math.round((Date.now() - (order.paidAt?.getTime() ?? 0)) / 60000);
        this.alerts.paymentUnconfirmed(order.id, order.providerOrderId ?? '', ageMinutes);
        mismatches++;
      }
    }

    this.metrics.reconciliationMismatches.inc({ provider });
    this.logger.log(`Reconciliation complete: ${mismatches} mismatches found`);
    return { mismatches };
  }
}
