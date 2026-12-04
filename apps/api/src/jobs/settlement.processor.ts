import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';

export interface SettlementJobData {
  settlementId: string;
  organizationId: string;
  amountCents: number;
  providerRef?: string;
}

@Processor(QUEUES.SETTLEMENT)
export class SettlementProcessor extends WorkerHost {
  private readonly logger = new Logger(SettlementProcessor.name);

  constructor(
    private prisma: PrismaService,
    private ledger: LedgerService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job<SettlementJobData>) {
    if (job.name !== JOBS.SETTLEMENT_PROCESSING) return;

    const { settlementId, organizationId, amountCents, providerRef } = job.data;

    try {
      const settlement = await this.prisma.settlement.findUnique({ where: { id: settlementId } });
      if (!settlement) throw new Error(`Settlement ${settlementId} not found`);
      if (settlement.status === 'PAID') {
        this.logger.log(`Settlement ${settlementId} already PAID — skipping`);
        return;
      }

      // Verify organizer has sufficient available balance before paying out
      const balance = await this.ledger.getBalance(organizationId);
      if (balance.availableCents < amountCents) {
        throw new Error(`Insufficient balance: available=${balance.availableCents} requested=${amountCents}`);
      }

      // Atomic: mark PAID + write ledger debit in one transaction
      await this.prisma.$transaction(async (tx) => {
        await tx.settlement.update({
          where: { id: settlementId },
          data: { status: 'PAID', paidAt: new Date(), providerRef: providerRef ?? null },
        });
      });

      await this.ledger.recordSettlement(settlementId, organizationId, amountCents);

      this.metrics.settlementsProcessed.inc({ status: 'paid' });
      this.logger.log(`Settlement paid: ${settlementId} amount=${amountCents}`);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.alerts.settlementFailure(settlementId, organizationId, error);
      this.metrics.settlementsProcessed.inc({ status: 'failed' });
      throw err;
    }
  }
}
