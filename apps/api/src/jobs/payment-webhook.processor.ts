import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { PlatformFeeService } from '../platform-fee/platform-fee.service';
import { LedgerService } from '../ledger/ledger.service';
import { WebhookStoreService } from '../webhook-store/webhook-store.service';
import { AlertsService } from '../alerts/alerts.service';
import { MetricsService } from '../metrics/metrics.service';
import { NotificationService } from '../notification/notification.service';
import { QUEUES, JOBS } from '../queue/queue.constants';
import type { ExemptTicketType } from '../ledger/accounts';

export interface PaymentWebhookJobData {
  webhookEventId: string;
  orderId: string;
  status: 'SUCCEEDED' | 'FAILED';
  providerRef: string;
  amountCents: number;
  provider: string;
}

@Processor(QUEUES.FINANCIAL)
export class PaymentWebhookProcessor extends WorkerHost {
  private readonly logger = new Logger(PaymentWebhookProcessor.name);

  constructor(
    private prisma: PrismaService,
    private platformFee: PlatformFeeService,
    private ledger: LedgerService,
    private webhookStore: WebhookStoreService,
    private alerts: AlertsService,
    private metrics: MetricsService,
    private notifications: NotificationService,
  ) { super(); }

  async process(job: Job<PaymentWebhookJobData>) {
    if (job.name !== JOBS.PAYMENT_WEBHOOK) return;

    const { webhookEventId, orderId, status, providerRef, amountCents, provider } = job.data;
    const end = this.metrics.paymentProcessingDuration.startTimer({ provider });

    try {
      // Idempotency — check order is still PENDING before doing anything
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: {
          id: true, status: true, amountCents: true, feeCents: true,
          organizationId: true, ticketType: true, userId: true,
          raffleId: true, slotNumber: true,
        },
      });

      if (!order) {
        this.logger.warn(`Webhook job: order ${orderId} not found`);
        await this.webhookStore.markFailed(webhookEventId, 'Order not found');
        return;
      }

      if (order.status === 'PAID' || order.status === 'REFUNDED') {
        this.logger.log(`Webhook job: order ${orderId} already ${order.status} — skipping`);
        await this.webhookStore.markProcessed(webhookEventId);
        return;
      }

      if (status === 'FAILED') {
        await this.prisma.$transaction([
          this.prisma.order.update({ where: { id: orderId }, data: { status: 'FAILED', cancelledAt: new Date() } }),
          this.prisma.paymentAttempt.updateMany({ where: { orderId, status: 'PENDING' }, data: { status: 'FAILED', failureReason: 'Webhook: payment failed' } }),
        ]);
        this.metrics.paymentsReceived.inc({ provider, status: 'failed' });
        await this.webhookStore.markProcessed(webhookEventId);
        return;
      }

      // ── Successful payment — atomic PostgreSQL transaction ────────────────────
      const ticketType = order.ticketType as ExemptTicketType | undefined;
      const fees = await this.platformFee.calculate(
        order.amountCents, order.feeCents ?? 0, order.organizationId, ticketType,
      );

      await this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'PAID', providerOrderId: providerRef, paidAt: new Date(),
            platformFeeCents: fees.platformFeeCents,
            organizerNetCents: fees.organizerNetCents,
          },
        });
        await tx.paymentAttempt.updateMany({
          where: { orderId, status: 'PENDING' },
          data: { status: 'SUCCEEDED', providerRef },
        });
        await tx.slotReservation.updateMany({
          where: { raffleId: order.raffleId, slotNumber: order.slotNumber, userId: order.userId },
          data: { state: 'CONFIRMED', confirmedAt: new Date() },
        });
        const existing = await tx.ticket.findUnique({
          where: { raffleId_ticketNumber: { raffleId: order.raffleId, ticketNumber: order.slotNumber } },
        });
        if (!existing) {
          await tx.ticket.create({
            data: { ticketNumber: order.slotNumber, raffleId: order.raffleId, userId: order.userId, status: 'PAID', purchasedAt: new Date() },
          });
          await tx.raffle.update({ where: { id: order.raffleId }, data: { soldTickets: { increment: 1 } } });
        }
      });

      // Ledger write outside main tx — failure logged, never thrown
      await this.ledger.recordPayment(orderId, order.organizationId, fees, providerRef);

      await this.notifications.createForUser(
        order.userId, 'TICKET_PURCHASED', 'Payment Confirmed',
        `Ticket #${order.slotNumber} confirmed.`,
      );

      this.metrics.paymentsReceived.inc({ provider, status: 'succeeded' });
      await this.webhookStore.markProcessed(webhookEventId);
      this.logger.log(`Payment processed: order=${orderId} provider=${provider}`);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.alerts.feeCalculationFailure(orderId, error);
      await this.webhookStore.markFailed(webhookEventId, error);
      throw err; // re-throw so BullMQ retries
    } finally {
      end();
    }
  }
}
