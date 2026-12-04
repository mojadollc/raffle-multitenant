import {
  Controller, Get, Post, Param, Body,
  UseGuards, Req, Query, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { SettlementService } from './settlement.service';
import { RequestSettlementDto, ReviewSettlementDto, MarkPaidDto } from './settlement.dto';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { FinanceAdminGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import { PrismaService } from '../common/prisma.service';

function auditCtx(user: AuthUser, req: Request) {
  return {
    adminId: user.id,
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress,
  };
}

@ApiTags('settlements')
@ApiBearerAuth()
@Controller('settlements')
export class SettlementController {
  constructor(
    private readonly svc: SettlementService,
    private readonly prisma: PrismaService,
  ) {}

  // ── Organizer self-service ────────────────────────────────────────────────────

  /** POST /api/settlements/request */
  @Post('request')
  @UseGuards(JwtAuthGuard)
  async request(@Body() dto: RequestSettlementDto, @CurrentUser() user: AuthUser) {
    const orgId = await this.resolveOrgId(user.id);
    return this.svc.request(orgId, dto, user.id, user.role);
  }

  /** GET /api/settlements/me */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMySettlements(@CurrentUser() user: AuthUser) {
    return this.svc.getMySettlements(user.id);
  }

  /** GET /api/settlements/:id */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.svc.findOne(id);
  }

  // ── Finance admin ─────────────────────────────────────────────────────────────

  /** GET /api/settlements — admin: list all */
  @Get()
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'status', required: false })
  listAll(@Query('status') status?: string) {
    return this.svc.listAll(status);
  }

  /** POST /api/settlements/:id/approve */
  @Post(':id/approve')
  @UseGuards(FinanceAdminGuard)
  @HttpCode(200)
  approve(
    @Param('id') id: string,
    @Body() dto: ReviewSettlementDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.approve(id, dto, auditCtx(user, req));
  }

  /** POST /api/settlements/:id/reject */
  @Post(':id/reject')
  @UseGuards(FinanceAdminGuard)
  @HttpCode(200)
  reject(
    @Param('id') id: string,
    @Body() dto: ReviewSettlementDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.reject(id, dto, auditCtx(user, req));
  }

  /** POST /api/settlements/:id/mark-paid */
  @Post(':id/mark-paid')
  @UseGuards(FinanceAdminGuard)
  @HttpCode(200)
  markPaid(
    @Param('id') id: string,
    @Body() dto: MarkPaidDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.markPaid(id, dto, auditCtx(user, req));
  }

  private async resolveOrgId(userId: string): Promise<string> {
    const m = await this.prisma.orgMember.findFirst({
      where: { userId, role: 'OWNER' },
      select: { organizationId: true },
    });
    if (!m) throw new Error('No organization found for this user');
    return m.organizationId;
  }
}

// ── Module ────────────────────────────────────────────────────────────────────

import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { LedgerModule } from '../ledger/ledger.module';

@Module({
  imports: [PrismaModule, AdminModule, AuthModule, LedgerModule],
  controllers: [SettlementController],
  providers: [SettlementService],
  exports: [SettlementService],
})
export class SettlementModule {}
