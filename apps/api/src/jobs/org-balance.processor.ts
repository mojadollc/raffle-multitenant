import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';

export interface OrgBalanceJobData {
  organizationId: string;
}

/**
 * Recomputes the WalletAccount cache from the ledger.
 * PostgreSQL ledger is authoritative — wallet is a read-optimised cache only.
 */
@Processor(QUEUES.FINANCIAL)
export class OrgBalanceProcessor extends WorkerHost {
  private readonly logger = new Logger(OrgBalanceProcessor.name);

  constructor(
    private prisma: PrismaService,
    private ledger: LedgerService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job<OrgBalanceJobData>) {
    if (job.name !== JOBS.ORGANIZER_BALANCE) return;

    const { organizationId } = job.data;

    const balance = await this.ledger.getBalance(organizationId);

    // Suspicious activity check: refunds exceed gross (possible fraud)
    if (balance.refundedCents > balance.grossCents) {
      this.alerts.suspiciousOrganizerActivity(
        organizationId, 'Refunds exceed gross sales',
        { refundedCents: balance.refundedCents, grossCents: balance.grossCents },
      );
    }

    // Upsert wallet cache — never used as financial source of truth
    await this.prisma.walletAccount.upsert({
      where: { organizationId },
      create: { organizationId, availableCents: balance.availableCents, pendingCents: balance.pendingCents },
      update: { availableCents: balance.availableCents, pendingCents: balance.pendingCents },
    });

    this.logger.debug(`Balance updated: org=${organizationId} available=${balance.availableCents}`);
  }
}
