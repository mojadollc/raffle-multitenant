import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { PlatformFeeService } from '../platform-fee/platform-fee.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';
import type { ExemptTicketType } from '../ledger/accounts';

export interface FeeCalcJobData {
  orderIds: string[];
}

/**
 * Verifies that platform fee records match what the fee engine would calculate.
 * Fires FEE_CALCULATION_FAILURE alert on any discrepancy.
 */
@Processor(QUEUES.FINANCIAL)
export class PlatformFeeCalcProcessor extends WorkerHost {
  private readonly logger = new Logger(PlatformFeeCalcProcessor.name);

  constructor(
    private prisma: PrismaService,
    private platformFee: PlatformFeeService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job<FeeCalcJobData>) {
    if (job.name !== JOBS.PLATFORM_FEE_CALC) return;

    const orders = await this.prisma.order.findMany({
      where: { id: { in: job.data.orderIds }, status: 'PAID' },
      select: { id: true, amountCents: true, feeCents: true, platformFeeCents: true, organizationId: true, ticketType: true },
    });

    let failures = 0;
    for (const order of orders) {
      try {
        const ticketType = order.ticketType as ExemptTicketType | undefined;
        const expected = await this.platformFee.calculate(
          order.amountCents, order.feeCents ?? 0, order.organizationId, ticketType,
        );
        const stored = order.platformFeeCents;
        // Allow ±1 cent rounding tolerance
        if (Math.abs(expected.platformFeeCents - stored) > 1) {
          this.alerts.feeCalculationFailure(
            order.id,
            `Fee mismatch: stored=${stored} expected=${expected.platformFeeCents}`,
          );
          failures++;
        } else {
          this.metrics.feeCalculations.inc({ status: 'verified', ticket_type: ticketType ?? 'PAID' });
        }
      } catch (err) {
        this.alerts.feeCalculationFailure(order.id, err instanceof Error ? err.message : String(err));
        failures++;
      }
    }

    this.logger.log(`Fee verification: ${orders.length} orders checked, ${failures} failures`);
    return { checked: orders.length, failures };
  }
}
