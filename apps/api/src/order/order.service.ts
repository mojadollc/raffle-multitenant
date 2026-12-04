import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, Logger, Inject,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { NotificationService } from '../notification/notification.service';
import { EmailService } from '../common/email.service';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payment/payment-provider.interface';
import { FraudService } from '../admin/fraud.service';
import { PlatformFeeService } from '../platform-fee/platform-fee.service';
import { LedgerService } from '../ledger/ledger.service';
import { CreateOrderDto, RefundOrderDto } from './order.dto';
import { ConfigService } from '@nestjs/config';
import { gatewayRefundFraction, type ExemptTicketType } from '../ledger/accounts';

const IDEMPOTENCY_TTL = 86400;

// HitPay PH default: 3.4% + ₱15 fixed per transaction
// Configurable via HITPAY_FEE_PERCENT (e.g. "3.4") and HITPAY_FEE_FIXED_CENTS (e.g. "1500")
function calcFee(subtotalCents: number, feePercent: number, feeFixedCents: number): number {
  return Math.round(subtotalCents * (feePercent / 100)) + feeFixedCents;
}

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);
  private readonly feePercent: number;
  private readonly feeFixedCents: number;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private notifications: NotificationService,
    private email: EmailService,
    private fraud: FraudService,
    private config: ConfigService,
    private platformFee: PlatformFeeService,
    private ledger: LedgerService,
    @Inject(PAYMENT_PROVIDER) private payment: PaymentProvider,
  ) {
    const provider = this.config.get<string>('PAYMENT_PROVIDER', 'mock');
    // Only apply fees for real providers
    if (provider === 'hitpay') {
      this.feePercent    = parseFloat(this.config.get<string>('HITPAY_FEE_PERCENT', '3.4'));
      this.feeFixedCents = parseInt(this.config.get<string>('HITPAY_FEE_FIXED_CENTS', '1500'), 10);
    } else if (provider === 'stripe') {
      this.feePercent    = parseFloat(this.config.get<string>('STRIPE_FEE_PERCENT', '3.4'));
      this.feeFixedCents = parseInt(this.config.get<string>('STRIPE_FEE_FIXED_CENTS', '1500'), 10);
    } else {
      this.feePercent    = 0;
      this.feeFixedCents = 0;
    }
  }

  // ── Create batch order (multiple slots) ──────────────────────────────────────

  async createOrder(dto: CreateOrderDto, userId: string) {
    // Idempotency check
    const idempKey = `idempotency:order:${dto.idempotencyKey}`;
    const existingId = await this.redis.client.get(idempKey);
    if (existingId) {
      const order = await this.prisma.order.findUnique({ where: { id: existingId }, include: { paymentAttempts: true } });
      if (order) return this.buildResponse([order]);
    }

    const raffle = await this.prisma.raffle.findUnique({
      where: { id: dto.raffleId },
      select: { ticketPrice: true, title: true, status: true },
    });
    if (!raffle) throw new NotFoundException('Raffle not found');
    if (raffle.status !== 'ACTIVE') throw new BadRequestException('Raffle is not active');

    const ticketPriceCents = Math.round(Number(raffle.ticketPrice) * 100);
    const slotNumbers = [...new Set(dto.slotNumbers)]; // deduplicate

    // Validate all reservations exist and belong to user
    const reservations = await this.prisma.slotReservation.findMany({
      where: { raffleId: dto.raffleId, slotNumber: { in: slotNumbers } },
    });

    for (const slot of slotNumbers) {
      const res = reservations.find((r) => r.slotNumber === slot);
      if (!res) throw new NotFoundException(`Slot #${slot} reservation not found — reserve it first`);
      if (res.userId !== userId) throw new ForbiddenException(`You do not own slot #${slot}`);
      if (res.state !== 'RESERVED' && res.state !== 'CONFIRMED')
        throw new BadRequestException(`Slot #${slot} is not in a payable state`);
      if (res.state === 'RESERVED' && res.expiresAt < new Date())
        throw new BadRequestException(`Slot #${slot} reservation has expired`);
    }

    // Skip slots that already have a PENDING/PAID order
    const existingOrders = await this.prisma.order.findMany({
      where: { raffleId: dto.raffleId, slotNumber: { in: slotNumbers }, status: { in: ['PENDING', 'PAID'] } },
    });
    const alreadyOrdered = new Set(existingOrders.map((o) => o.slotNumber));
    const newSlots = slotNumbers.filter((s) => !alreadyOrdered.has(s));

    // If all slots already ordered, return existing
    if (!newSlots.length) {
      return this.buildResponse(existingOrders);
    }

    const subtotalCents = ticketPriceCents * newSlots.length;
    const feeCents      = calcFee(subtotalCents, this.feePercent, newSlots.length > 0 ? this.feeFixedCents : 0);
    const grandTotal    = subtotalCents + feeCents;

    // Create one order per slot in a transaction (each slot = one ticket)
    const orders = await this.prisma.$transaction(async (tx) => {
      const created = [];
      for (let i = 0; i < newSlots.length; i++) {
        const slot = newSlots[i];
        // Distribute fee proportionally across slots (last slot gets remainder)
        const slotFee = i === newSlots.length - 1
          ? feeCents - Math.round((feeCents / newSlots.length) * i)
          : Math.round(feeCents / newSlots.length);

        const o = await tx.order.create({
          data: {
            userId,
            raffleId: dto.raffleId,
            slotNumber: slot,
            amountCents: ticketPriceCents,
            feePercent: this.feePercent,
            feeCents: slotFee,
            idempotencyKey: `${dto.idempotencyKey}-${slot}`,
            status: 'PENDING',
          },
        });
        await tx.paymentAttempt.create({
          data: { orderId: o.id, amountCents: ticketPriceCents + slotFee, status: 'PENDING' },
        });
        created.push(o);
      }
      return created;
    });

    // Store idempotency → first orderId
    await this.redis.client.set(idempKey, orders[0].id, 'EX', IDEMPOTENCY_TTL);

    // Charge total via payment provider (single charge for all slots)
    // Fetch user email for HitPay payment request
    const orderUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });

    const charge = await this.payment.charge(
      orders.map((o) => o.id).join(','),
      grandTotal,
      'PHP',
      dto.idempotencyKey,
      orderUser?.email ?? '',
      orderUser?.name ?? '',
    );

    // HitPay returns a redirect URL encoded as REDIRECT:<url> in failureReason
    const redirectUrl = charge.failureReason?.startsWith('REDIRECT:')
      ? charge.failureReason.slice('REDIRECT:'.length)
      : null;

    if (charge.status === 'SUCCEEDED') {
      const newlyPaidIds: string[] = [];
      for (const order of orders) {
        await this.handlePaymentSuccess(order.id, charge.providerRef, order.amountCents + order.feeCents, null);
        newlyPaidIds.push(order.id);
      }
      // Send receipt email for mock/direct-success providers
      this.sendReceiptEmail(newlyPaidIds).catch((e) =>
        this.logger.error(`Receipt email failed: ${e}`),
      );
    } else if (!redirectUrl) {
      // Only fail orders if it's a real failure (not a redirect)
      for (const order of orders) {
        await this.handlePaymentFailure(order.id, charge.failureReason ?? 'Provider declined');
      }
    }
    // If redirectUrl: orders stay PENDING — HitPay webhook will confirm them
    // Store the payment_request_id (providerRef) on attempts so refunds work later
    if (redirectUrl && charge.providerRef) {
      await this.prisma.paymentAttempt.updateMany({
        where: { orderId: { in: orders.map((o) => o.id) }, status: 'PENDING' },
        data: { providerRef: charge.providerRef },
      });
    }

    const finalOrders = await this.prisma.order.findMany({
      where: { id: { in: orders.map((o) => o.id) } },
      include: { paymentAttempts: true },
    });

    return { ...this.buildResponse(finalOrders, subtotalCents, feeCents, grandTotal), paymentUrl: redirectUrl };
  }

  private buildResponse(
    orders: Array<{ amountCents: number; feeCents: number | null; slotNumber: number; id: string; [key: string]: unknown }>,
    subtotalCents?: number,
    feeCents?: number,
    grandTotalCents?: number,
  ) {
    const sub   = subtotalCents   ?? orders.reduce((s, o) => s + o.amountCents, 0);
    const fee   = feeCents        ?? orders.reduce((s, o) => s + (o.feeCents ?? 0), 0);
    const grand = grandTotalCents ?? sub + fee;
    return { orders, subtotalCents: sub, feeCents: fee, grandTotalCents: grand, paymentUrl: null as string | null };
  }

  // ── Webhook handler ──────────────────────────────────────────────────────────

  async handleWebhook(orderId: string, status: 'SUCCEEDED' | 'FAILED', providerRef: string, amountCents: number) {
    const ids = orderId.split(',').map((s) => s.trim()).filter(Boolean);
    const newlyPaidIds: string[] = [];

    for (const id of ids) {
      const order = await this.prisma.order.findUnique({ where: { id } });

      // Out-of-order webhook: order not yet in DB — store for retry
      if (!order) {
        this.logger.warn(`Webhook for unknown orderId=${id} — storing for retry`);
        // Store in Redis with 1h TTL for retry by reconciliation cron
        await this.redis.client.set(
          `webhook:pending:${id}`,
          JSON.stringify({ orderId: id, status, providerRef, amountCents, receivedAt: new Date().toISOString() }),
          'EX', 3600,
        );
        continue;
      }

      if (order.status === 'PAID' || order.status === 'REFUNDED') continue;
      if (status === 'SUCCEEDED') {
        await this.handlePaymentSuccess(id, providerRef, amountCents, null);
        newlyPaidIds.push(id);
      } else {
        await this.handlePaymentFailure(id, 'Webhook: payment failed');
      }
    }

    // Send one combined receipt email for all newly paid orders
    if (newlyPaidIds.length > 0) {
      this.sendReceiptEmail(newlyPaidIds).catch((e) =>
        this.logger.error(`Receipt email failed: ${e}`),
      );
    }
  }

  // ── Get order ────────────────────────────────────────────────────────────────

  async getOrder(orderId: string, userId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { paymentAttempts: true, refunds: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException('Access denied');
    return order;
  }

  getMyOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: {
        raffle: { select: { id: true, title: true, status: true, drawDate: true, prizeDescription: true } },
        paymentAttempts: { orderBy: { createdAt: 'desc' }, take: 1 },
        refunds: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Refund ────────────────────────────────────────────────────────────────────

  async refundOrder(dto: RefundOrderDto, userId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { paymentAttempts: { where: { status: 'SUCCEEDED' }, orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException('Access denied');
    if (order.status !== 'PAID') throw new BadRequestException('Only PAID orders can be refunded');

    const successfulAttempt = order.paymentAttempts[0];
    if (!successfulAttempt?.providerRef) throw new BadRequestException('No successful payment attempt found');

    // Determine refund amount — partial if dto.amountCents provided and less than full
    const refundAmountCents = dto.amountCents && dto.amountCents < order.amountCents
      ? dto.amountCents
      : order.amountCents;
    const isPartial = refundAmountCents < order.amountCents;
    const reason = dto.reason ?? 'Customer requested refund';

    const refundResult = await this.payment.refund(
      successfulAttempt.providerRef,
      refundAmountCents,
      reason,
    );

    // Recalculate original fees for reversal computation
    const ticketType = (order.ticketType as ExemptTicketType | undefined);
    const originalFees = await this.platformFee.calculate(
      order.amountCents,
      order.feeCents ?? 0,
      order.organizationId,
      ticketType,
    );

    const provider = this.config.get<string>('PAYMENT_PROVIDER', 'mock');
    const reversal = this.platformFee.calculateRefundReversal(
      refundAmountCents,
      originalFees,
      provider,
    );

    const refund = await this.prisma.$transaction(async (tx) => {
      const r = await tx.refund.create({
        data: {
          orderId: order.id,
          amountCents: refundAmountCents,
          refundType: isPartial ? 'PARTIAL' : 'FULL',
          reason,
          status: refundResult.status,
          providerRef: refundResult.providerRef,
          processedAt: refundResult.status === 'SUCCEEDED' ? new Date() : null,
          originalFeeCents: originalFees.platformFeeCents,
          feeReversalCents: reversal.platformReversalCents,
          gatewayReversalCents: reversal.gatewayReversalCents,
        },
      });
      if (refundResult.status === 'SUCCEEDED' && !isPartial) {
        await tx.order.update({ where: { id: order.id }, data: { status: 'REFUNDED' } });
        await tx.slotReservation.updateMany({
          where: { raffleId: order.raffleId, slotNumber: order.slotNumber },
          data: { state: 'EXPIRED', releasedAt: new Date() },
        });
      }
      return r;
    });

    if (refundResult.status === 'SUCCEEDED') {
      const gwFraction = gatewayRefundFraction(provider, refundAmountCents, order.amountCents);
      if (isPartial) {
        await this.ledger.recordPartialRefund(
          order.id, order.organizationId, refundAmountCents,
          originalFees, refundResult.providerRef, gwFraction,
        );
      } else {
        await this.ledger.recordRefund(
          order.id, order.organizationId, originalFees,
          refundResult.providerRef, gwFraction,
        );
        await this.redis.releaseSlot(order.raffleId, order.slotNumber, userId);
        await this.redis.publishGridUpdate(order.raffleId, { event: 'RELEASED', slotNumber: order.slotNumber });
      }
      await this.notifications.createForUser(
        userId, 'SYSTEM',
        isPartial ? 'Partial Refund Processed' : 'Refund Processed',
        `Your refund of ₱${(refundAmountCents / 100).toLocaleString('en-PH')} has been processed.`,
      );
    }

    return refund;
  }

  // ── Fee info (for frontend display) ─────────────────────────────────────────

  getFeeInfo() {
    return { feePercent: this.feePercent, feeFixedCents: this.feeFixedCents };
  }

  // ── Reconciliation cron ───────────────────────────────────────────────────────

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcilePendingOrders(): Promise<void> {
    const staleAt = new Date(Date.now() - 10 * 60 * 1000);
    const stale = await this.prisma.order.findMany({
      where: { status: 'PENDING', createdAt: { lt: staleAt } },
      select: { id: true },
    });
    if (!stale.length) return;
    await this.prisma.order.updateMany({
      where: { id: { in: stale.map((o) => o.id) } },
      data: { status: 'FAILED', cancelledAt: new Date() },
    });
    this.logger.warn(`Reconciliation: marked ${stale.length} stale PENDING order(s) as FAILED`);
  }

  // ── Internal helpers ──────────────────────────────────────────────────────────

  private async handlePaymentSuccess(orderId: string, providerRef: string, amountCents: number, rawWebhook: object | null) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { userId: true, raffleId: true, slotNumber: true, amountCents: true, feeCents: true, status: true, organizationId: true, ticketType: true },
    });
    if (!order) return;
    if (order.status === 'PAID') return; // idempotent

    // Calculate platform fee and organizer net
    // ticketType drives zero-fee exemption (FREE_PROMO / ADMIN_TEST)
    const ticketType = (order.ticketType as ExemptTicketType | undefined);
    const fees = await this.platformFee.calculate(
      order.amountCents,
      order.feeCents ?? 0,
      order.organizationId,
      ticketType,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'PAID',
          providerOrderId: providerRef,
          paidAt: new Date(),
          platformFeeCents: fees.platformFeeCents,
          organizerNetCents: fees.organizerNetCents,
        },
      });
      await tx.paymentAttempt.updateMany({
        where: { orderId, status: 'PENDING' },
        data: { status: 'SUCCEEDED', providerRef, rawWebhook: rawWebhook ?? undefined },
      });
      await tx.slotReservation.updateMany({
        where: { raffleId: order.raffleId, slotNumber: order.slotNumber, userId: order.userId },
        data: { state: 'CONFIRMED', confirmedAt: new Date() },
      });

      const existingTicket = await tx.ticket.findUnique({
        where: { raffleId_ticketNumber: { raffleId: order.raffleId, ticketNumber: order.slotNumber } },
      });
      if (!existingTicket) {
        await tx.ticket.create({
          data: {
            ticketNumber: order.slotNumber,
            raffleId: order.raffleId,
            userId: order.userId,
            status: 'PAID',
            purchasedAt: new Date(),
          },
        });
        await tx.raffle.update({
          where: { id: order.raffleId },
          data: { soldTickets: { increment: 1 } },
        });
      }
    });

    // Write ledger entries (non-blocking — failure logged, not thrown)
    await this.ledger.recordPayment(orderId, order.organizationId, fees, providerRef);

    await this.redis.extendSlot(order.raffleId, order.slotNumber, order.userId, 86400);
    await this.redis.publishGridUpdate(order.raffleId, { event: 'CONFIRMED', slotNumber: order.slotNumber });
    await this.notifications.createForUser(
      order.userId, 'TICKET_PURCHASED', 'Payment Confirmed',
      `Ticket #${order.slotNumber} confirmed. ₱${((order.amountCents + (order.feeCents ?? 0)) / 100).toLocaleString('en-PH')} charged.`,
    );
    this.fraud.checkVelocity(order.userId, orderId).catch(() => {});
  }

  private async sendReceiptEmail(orderIds: string[]): Promise<void> {
    const orders = await this.prisma.order.findMany({
      where: { id: { in: orderIds } },
      include: {
        user: { select: { email: true, name: true } },
        raffle: { select: { title: true, drawDate: true } },
      },
    });
    if (!orders.length) return;

    const first = orders[0];
    const webUrl = this.config.get<string>('WEB_URL', 'https://bys.beegoo.app');

    await this.email.sendTicketReceipt({
      toEmail:     first.user.email,
      toName:      first.user.name,
      raffleTitle: first.raffle.title,
      tickets: orders.map((o) => ({
        ticketNumber: o.slotNumber,
        slotNumber:   o.slotNumber,
        amountCents:  o.amountCents,
      })),
      feeCents:        orders.reduce((s, o) => s + (o.feeCents ?? 0), 0),
      grandTotalCents: orders.reduce((s, o) => s + o.amountCents + (o.feeCents ?? 0), 0),
      purchasedAt:  first.paidAt ?? new Date(),
      drawDate:     first.raffle.drawDate,
      dashboardUrl: `${webUrl}/dashboard/tickets?payment=success`,
    });
  }

  private async handlePaymentFailure(orderId: string, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data: { status: 'FAILED', cancelledAt: new Date() } });
      await tx.paymentAttempt.updateMany({
        where: { orderId, status: 'PENDING' },
        data: { status: 'FAILED', failureReason: reason },
      });
    });
    this.logger.warn(`Payment failed for order ${orderId}: ${reason}`);
  }
}
