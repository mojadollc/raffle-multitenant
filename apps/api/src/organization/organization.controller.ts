import {
  Controller, Get, Post, Patch, Param, Body,
  UseGuards, Req, Query, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { OrganizationService } from './organization.service';
import {
  RegisterOrganizationDto, UpdateOrganizationDto,
  SubmitVerificationDto, ReviewVerificationDto,
} from './organization.dto';
import { IsString, IsIn, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { OrgGuard } from '../auth/roles.guard';
import { OrgMemberGuard, OrgMinRole } from '../auth/org-member.guard';
import { PlatformAdminGuard, ComplianceAdminGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';

class AddMemberDto {
  @ApiProperty() @IsString() userId!: string;
  @ApiProperty({ enum: ['ADMIN', 'STAFF', 'FINANCE', 'VIEWER'] })
  @IsIn(['ADMIN', 'STAFF', 'FINANCE', 'VIEWER'])
  role!: string;
}

class ReviewDto extends ReviewVerificationDto {}

function auditCtx(user: AuthUser, req: Request) {
  return {
    adminId: user.id,
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress,
  };
}

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationController {
  constructor(private readonly svc: OrganizationService) {}

  // ── Organizer self-service ────────────────────────────────────────────────────

  /** POST /api/organizations/register — any authenticated user can register an org */
  @Post('register')
  @UseGuards(JwtAuthGuard)
  register(@Body() dto: RegisterOrganizationDto, @CurrentUser() user: AuthUser) {
    return this.svc.register(dto, user.id);
  }

  /** GET /api/organizations/me — returns the org the caller owns */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyOrg(@CurrentUser() user: AuthUser) {
    return this.svc.getMyOrg(user.id);
  }

  /** PATCH /api/organizations/me — update own org profile */
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMyOrg(
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.update(org.id, dto, user.id, auditCtx(user, req));
  }

  /** POST /api/organizations/me/submit-verification */
  @Post('me/submit-verification')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async submitMyVerification(
    @Body() dto: SubmitVerificationDto,
    @CurrentUser() user: AuthUser,
  ) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.submitVerification(org.id, dto, user.id);
  }

  /** GET /api/organizations/me/verification */
  @Get('me/verification')
  @UseGuards(JwtAuthGuard)
  async getMyVerification(@CurrentUser() user: AuthUser) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.getVerification(org.id);
  }

  /** GET /api/organizations/me/members */
  @Get('me/members')
  @UseGuards(JwtAuthGuard)
  async getMyMembers(@CurrentUser() user: AuthUser) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.getMembers(org.id);
  }

  /** POST /api/organizations/me/members */
  @Post('me/members')
  @UseGuards(JwtAuthGuard)
  async addMyMember(
    @Body() dto: AddMemberDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.addMember(org.id, dto.userId, dto.role, auditCtx(user, req));
  }

  /** POST /api/organizations/me/members/:userId/remove */
  @Post('me/members/:userId/remove')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async removeMyMember(
    @Param('userId') targetUserId: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    const org = await this.svc.getMyOrg(user.id);
    return this.svc.removeMember(org.id, targetUserId, auditCtx(user, req));
  }

  // ── Public / org-scoped ───────────────────────────────────────────────────────

  /** GET /api/organizations/:id — public profile (status, name, slug) */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.svc.findOne(id);
  }

  // ── Platform admin endpoints ──────────────────────────────────────────────────

  /** GET /api/organizations — admin: list all orgs */
  @Get()
  @UseGuards(PlatformAdminGuard)
  @ApiQuery({ name: 'status', required: false })
  listAll(@Query('status') status?: string) {
    return this.svc.listAll(status);
  }

  /** PATCH /api/organizations/:id — admin: update any org */
  @Patch(':id')
  @UseGuards(PlatformAdminGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.update(id, dto, user.id, auditCtx(user, req));
  }

  /** GET /api/organizations/:id/verification — admin: view verification docs */
  @Get(':id/verification')
  @UseGuards(ComplianceAdminGuard)
  getVerification(@Param('id') id: string) {
    return this.svc.getVerification(id);
  }

  /** POST /api/organizations/:id/review-verification — compliance admin */
  @Post(':id/review-verification')
  @UseGuards(ComplianceAdminGuard)
  @HttpCode(200)
  reviewVerification(
    @Param('id') id: string,
    @Body() dto: ReviewDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.reviewVerification(id, dto, auditCtx(user, req));
  }

  /** POST /api/organizations/:id/suspend */
  @Post(':id/suspend')
  @UseGuards(PlatformAdminGuard)
  @HttpCode(200)
  suspend(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.suspend(id, auditCtx(user, req));
  }

  /** POST /api/organizations/:id/activate */
  @Post(':id/activate')
  @UseGuards(PlatformAdminGuard)
  @HttpCode(200)
  activate(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.svc.activate(id, auditCtx(user, req));
  }

  /** GET /api/organizations/:id/members — admin */
  @Get(':id/members')
  @UseGuards(PlatformAdminGuard)
  getMembers(@Param('id') id: string) {
    return this.svc.getMembers(id);
  }
}
