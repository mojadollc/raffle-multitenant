import {
  Controller, Get, Post, Param, Query,
  UseGuards, Req, HttpCode, Body,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Request } from 'express';
import { PrismaService } from '../common/prisma.service';
import { ReconciliationService } from './reconciliation/reconciliation.service';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { FinanceAdminGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import type { PaymentBreakdown } from './payment-provider.interface';

class ManualReconcileDto {
  @ApiPropertyOptional() @IsOptional() @IsString() orderId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() to?: string;
}

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  // ── GET /api/payments/:id/breakdown ──────────────────────────────────────────

  @Get(':id/breakdown')
  @UseGuards(JwtAuthGuard)
  async getBreakdown(
    @Param('id') orderId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<PaymentBreakdown> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        refunds: { where: { status: 'SUCCEEDED' }, select: { amountCents: true } },
      },
    });

    if (!order) throw new Error('Order not found');

    // Only owner or platform admin can view breakdown
    const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN'].includes(user.role);
    if (order.userId !== user.id && !isAdmin) throw new Error('Access denied');

    const refundedCents = order.refunds.reduce((s, r) => s + r.amountCents, 0);

    return {
      ticketSubtotalCents: order.amountCents,
      platformFeeRateBps: 100, // fetched from config in production — stored on order in Phase 4
      platformFeeCents: order.platformFeeCents,
      gatewayFeeCents: order.feeCents ?? 0,
      refundedCents,
      organizerNetCents: order.organizerNetCents,
      grandTotalCents: order.amountCents + (order.feeCents ?? 0),
      currency: 'PHP',
    };
  }

  // ── GET /api/payments/:id/status ─────────────────────────────────────────────

  @Get(':id/status')
  @UseGuards(JwtAuthGuard)
  async getStatus(@Param('id') orderId: string, @CurrentUser() user: AuthUser) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true, status: true, paidAt: true, cancelledAt: true,
        userId: true, amountCents: true, feeCents: true,
        platformFeeCents: true, organizerNetCents: true,
        providerOrderId: true,
        paymentAttempts: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { status: true, providerRef: true, failureReason: true, createdAt: true },
        },
      },
    });

    if (!order) throw new Error('Order not found');
    const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN'].includes(user.role);
    if (order.userId !== user.id && !isAdmin) throw new Error('Access denied');

    return {
      orderId: order.id,
      status: order.status,
      paidAt: order.paidAt,
      cancelledAt: order.cancelledAt,
      providerRef: order.providerOrderId,
      latestAttempt: order.paymentAttempts[0] ?? null,
    };
  }

  // ── GET /api/payments/reconciliation/summary — admin ─────────────────────────

  @Get('reconciliation/summary')
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  getReconciliationSummary(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reconciliation.getSummary(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

  // ── POST /api/payments/reconciliation/run — admin: trigger manual run ────────

  @Post('reconciliation/run')
  @UseGuards(FinanceAdminGuard)
  @HttpCode(200)
  runReconciliation(@Body() dto: ManualReconcileDto) {
    const periodEnd = dto.to ? new Date(dto.to) : new Date();
    const periodStart = dto.from
      ? new Date(dto.from)
      : new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
    return this.reconciliation.reconcile(periodStart, periodEnd);
  }

  // ── POST /api/payments/reconciliation/order/:id — admin: reconcile one order ─

  @Post('reconciliation/order/:id')
  @UseGuards(FinanceAdminGuard)
  @HttpCode(200)
  reconcileOrder(@Param('id') orderId: string) {
    return this.reconciliation.reconcileOrder(orderId);
  }
}
