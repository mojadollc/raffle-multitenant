import {
  Controller, Get, Post, Patch, Param, Body,
  UseGuards, Req, Query, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { MerchantService } from './merchant.service';
import { OnboardMerchantDto, UpdateMerchantDto, ReviewMerchantDto } from './merchant.dto';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { FinanceAdminGuard, ComplianceAdminGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';

function auditCtx(user: AuthUser, req: Request) {
  return {
    adminId: user.id,
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress,
  };
}

@ApiTags('merchants')
@ApiBearerAuth()
@Controller('merchants')
export class MerchantController {
  constructor(private readonly svc: MerchantService) {}

  /** POST /api/merchants/onboard/:orgId */
  @Post('onboard/:orgId')
  @UseGuards(JwtAuthGuard)
  onboard(
    @Param('orgId') orgId: string,
    @Body() dto: OnboardMerchantDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.svc.onboard(orgId, dto, user.id);
  }

  /** GET /api/merchants/org/:orgId */
  @Get('org/:orgId')
  @UseGuards(JwtAuthGuard)
  getByOrg(@Param('orgId') orgId: string) {
    return this.svc.getByOrg(orgId);
  }

  /** PATCH /api/merchants/org/:orgId */
  @Patch('org/:orgId')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateMerchantDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.svc.update(orgId, dto, user.id);
  }

  /** GET /api/merchants — finance/compliance admin */
  @Get()
  @UseGuards(FinanceAdminGuard)
  @ApiQuery({ name: 'status', required: false })
  listAll(@Query('status') status?: string) {
    return this.svc.listAll(status);
  }

  /** POST /api/merchants/:id/review — compliance admin */
  @Post(':id/review')
  @UseGuards(ComplianceAdminGuard)
  @HttpCode(200)
  review(
    @Param('id') id: string,
    @Body() dto: ReviewMerchantDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.review(id, dto, auditCtx(user, req));
  }
}
