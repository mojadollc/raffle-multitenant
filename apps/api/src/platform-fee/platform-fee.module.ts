import {
  Controller, Get, Patch, Post, Body, Query, UseGuards, Param, Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Request } from 'express';
import { PlatformFeeService } from './platform-fee.service';
import { SuperAdminGuard, FinanceAdminGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../auth/jwt.strategy';

class SetFeeConfigDto {
  @ApiProperty({ description: 'Fee in basis points. 100 = 1%, 50 = 0.5%', example: 100 })
  @Type(() => Number) @IsInt() @Min(0) @Max(5000)
  rateBps!: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  minFeeCents?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  maxFeeCents?: number | null;

  @ApiPropertyOptional() @IsOptional() @IsString()
  description?: string;
}

class SetOrgFeeOverrideDto {
  @ApiProperty({ nullable: true, description: 'null to clear override and use global rate' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(5000)
  rateBps!: number | null;
}

function auditCtx(user: AuthUser, req: Request) {
  return {
    adminId: user.id,
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress,
  };
}

@ApiTags('platform-fees')
@ApiBearerAuth()
@Controller('platform-fees')
export class PlatformFeeController {
  constructor(private readonly svc: PlatformFeeService) {}

  @Get('config')
  @UseGuards(FinanceAdminGuard)
  getConfig() { return this.svc.getActiveConfig(); }

  @Get('configs')
  @UseGuards(FinanceAdminGuard)
  listConfigs() { return this.svc.listConfigs(); }

  @Post('config')
  @UseGuards(SuperAdminGuard)
  setConfig(@Body() dto: SetFeeConfigDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.svc.setConfig(
      dto.rateBps,
      dto.minFeeCents ?? 0,
      dto.maxFeeCents ?? null,
      dto.description ?? '',
      auditCtx(user, req),
    );
  }

  @Post('org/:orgId/override')
  @UseGuards(SuperAdminGuard)
  setOrgOverride(
    @Param('orgId') orgId: string,
    @Body() dto: SetOrgFeeOverrideDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.setOrgFeeOverride(orgId, dto.rateBps, auditCtx(user, req));
  }

  @Get('revenue')
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'from', required: false }) @ApiQuery({ name: 'to', required: false })
  getRevenue(@Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.getRevenueSummary(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

  @Get('transactions')
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'orgId', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'offset', required: false })
  getTransactions(
    @Query('orgId') orgId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.svc.getTransactions(orgId, limit ? +limit : 100, offset ? +offset : 0);
  }

  @Get('organizer/:orgId')
  @UseGuards(FinanceAdminGuard)
  getOrgRevenue(@Param('orgId') orgId: string) {
    return this.svc.getTransactions(orgId, 500, 0);
  }
}

// ── Module ────────────────────────────────────────────────────────────────────

import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AdminModule, AuthModule],
  controllers: [PlatformFeeController],
  providers: [PlatformFeeService],
  exports: [PlatformFeeService],
})
export class PlatformFeeModule {}
