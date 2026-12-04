import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { PlatformFeeService } from '../platform-fee/platform-fee.service';
import { LedgerService } from '../ledger/ledger.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { gatewayRefundFraction, type ExemptTicketType } from '../ledger/accounts';
import { QUEUES, JOBS } from '../queue/queue.constants';

export interface RefundJobData {
  orderId: string;
  refundId: string;
  amountCents: number;
  providerRef: string;
  provider: string;
  isPartial: boolean;
}

@Processor(QUEUES.FINANCIAL)
export class RefundProcessor extends WorkerHost {
  private readonly logger = new Logger(RefundProcessor.name);

  constructor(
    private prisma: PrismaService,
    private platformFee: PlatformFeeService,
    private ledger: LedgerService,
    private alerts: AlertsService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job<RefundJobData>) {
    if (job.name !== JOBS.REFUND_PROCESSING) return;

    const { orderId, refundId, amountCents, providerRef, provider, isPartial } = job.data;

    try {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { amountCents: true, feeCents: true, organizationId: true, ticketType: true },
      });
      if (!order) throw new Error(`Order ${orderId} not found`);

      const ticketType = order.ticketType as ExemptTicketType | undefined;
      const originalFees = await this.platformFee.calculate(
        order.amountCents, order.feeCents ?? 0, order.organizationId, ticketType,
      );

      const gwFraction = gatewayRefundFraction(provider, amountCents, order.amountCents);

      if (isPartial) {
        await this.ledger.recordPartialRefund(orderId, order.organizationId, amountCents, originalFees, providerRef, gwFraction);
      } else {
        await this.ledger.recordRefund(orderId, order.organizationId, originalFees, providerRef, gwFraction);
      }

      // Update refund record with fee reversal snapshot
      const reversal = this.platformFee.calculateRefundReversal(amountCents, originalFees, provider);
      await this.prisma.refund.update({
        where: { id: refundId },
        data: {
          feeReversalCents:     reversal.platformReversalCents,
          gatewayReversalCents: reversal.gatewayReversalCents,
          originalFeeCents:     originalFees.platformFeeCents,
        },
      });

      this.metrics.refundsProcessed.inc({ type: isPartial ? 'partial' : 'full', status: 'succeeded' });
      this.logger.log(`Refund processed: order=${orderId} amount=${amountCents} partial=${isPartial}`);
    } catch (err) {
      this.metrics.refundsProcessed.inc({ type: isPartial ? 'partial' : 'full', status: 'failed' });
      throw err;
    }
  }
}
