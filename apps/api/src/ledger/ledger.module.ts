import {
  Controller, Get, Query, UseGuards, Param,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { LedgerService } from './ledger.service';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { FinanceAdminGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import { PrismaService } from '../common/prisma.service';

@ApiTags('wallet')
@ApiBearerAuth()
@Controller('wallet')
export class LedgerController {
  constructor(
    private readonly ledger: LedgerService,
    private readonly prisma: PrismaService,
  ) {}

  /** GET /api/wallet/me — organizer's own balance */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyBalance(@CurrentUser() user: AuthUser) {
    const orgId = await this.resolveOrgId(user.id);
    return this.ledger.getBalance(orgId);
  }

  /** GET /api/wallet/me/statement */
  @Get('me/statement')
  @UseGuards(JwtAuthGuard)
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'offset', required: false })
  async getMyStatement(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const orgId = await this.resolveOrgId(user.id);
    return this.ledger.getStatement(
      orgId,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
      limit ? +limit : 100,
      offset ? +offset : 0,
    );
  }

  /** GET /api/wallet/org/:orgId — admin: view any org balance */
  @Get('org/:orgId')
  @UseGuards(FinanceAdminGuard)
  getOrgBalance(@Param('orgId') orgId: string) {
    return this.ledger.getBalance(orgId);
  }

  /** GET /api/wallet/org/:orgId/statement — admin */
  @Get('org/:orgId/statement')
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  getOrgStatement(
    @Param('orgId') orgId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.ledger.getStatement(
      orgId,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
      limit ? +limit : 100,
      offset ? +offset : 0,
    );
  }

  /** GET /api/wallet/transactions — admin: all ledger entries */
  @Get('transactions')
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'offset', required: false })
  getAllTransactions(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.ledger.getAllTransactions(limit ? +limit : 200, offset ? +offset : 0);
  }

  private async resolveOrgId(userId: string): Promise<string> {
    const membership = await this.prisma.orgMember.findFirst({
      where: { userId, role: 'OWNER' },
      select: { organizationId: true },
    });
    if (!membership) throw new Error('No organization found for this user');
    return membership.organizationId;
  }
}

// ── Module ────────────────────────────────────────────────────────────────────

import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [LedgerController],
  providers: [LedgerService],
  exports: [LedgerService],
})
export class LedgerModule {}
