import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, Query, UseGuards, Req, HttpCode,
  UseInterceptors, UploadedFiles, Logger,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { IsString, IsInt, IsPositive, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Request } from 'express';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { AdminGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/jwt-auth.guard';
import { AdminService } from './admin.service';
import { AuditService } from './audit.service';
import { VehicleService, CreateVehicleDto, UpdateVehicleDto } from './vehicle.service';
import { CampaignService, CreateCampaignDto, UpdateCampaignDto } from './campaign.service';
import { WinnerStoryService, CreateWinnerStoryDto, UpdateWinnerStoryDto } from './winner-story.service';
import { FraudService } from './fraud.service';
import { ReferralLinkService } from './referral-link.service';
import { R2Service } from '../common/r2.service';
import { FirebaseService } from '../common/firebase.service';
import type { AuditContext } from './audit.service';

class ChangeRoleDto {
  @ApiProperty({ enum: ['USER', 'ORGANIZER', 'ORGANIZER_STAFF', 'ADMIN', 'FINANCE_ADMIN', 'COMPLIANCE_ADMIN', 'SUPER_ADMIN'] })
  @IsIn(['USER', 'ORGANIZER', 'ORGANIZER_STAFF', 'ADMIN', 'FINANCE_ADMIN', 'COMPLIANCE_ADMIN', 'SUPER_ADMIN'])
  role!: 'USER' | 'ORGANIZER' | 'ORGANIZER_STAFF' | 'ADMIN' | 'FINANCE_ADMIN' | 'COMPLIANCE_ADMIN' | 'SUPER_ADMIN';
}
class AdminRefundDto {
  @ApiProperty() @IsString() reason!: string;
}
class RewardAdjustDto {
  @ApiProperty() @IsInt() @IsPositive() points!: number;
  @ApiProperty() @IsString() description!: string;
}
class ResolveFlagDto {
  @ApiProperty() @IsString() note!: string;
  @ApiPropertyOptional() @IsOptional() dismiss?: boolean;
}


function auditCtx(user: { id: string }, req: Request): AuditContext {
  return {
    adminId: user.id,
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress,
  };
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  private readonly logger = new Logger(AdminController.name);
  constructor(
    private admin: AdminService,
    private audit: AuditService,
    private vehicles: VehicleService,
    private campaigns: CampaignService,
    private fraud: FraudService,
    private referralLinks: ReferralLinkService,
    private r2: R2Service,
    private winnerStories: WinnerStoryService,
    private firebase: FirebaseService,
  ) {}

  // ── Env vars ──────────────────────────────────────────────────────────────────
  @Get('env')
  getEnv() {
    const keys = [
      'R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PUBLIC_URL',
      'PAYMENT_PROVIDER', 'MOCK_WEBHOOK_SECRET', 'HITPAY_API_KEY', 'HITPAY_WEBHOOK_SALT',
      'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET',
      'HITPAY_FEE_PERCENT', 'HITPAY_FEE_FIXED_CENTS',
      'STRIPE_FEE_PERCENT', 'STRIPE_FEE_FIXED_CENTS',
      'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY',
      'NEXT_PUBLIC_FIREBASE_API_KEY', 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'NEXT_PUBLIC_FIREBASE_PROJECT_ID', 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
      'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', 'NEXT_PUBLIC_FIREBASE_APP_ID',
    ];
    return Object.fromEntries(keys.map((k) => [k, process.env[k] ?? '']));
  }

  @Post('env') @HttpCode(200)
  async saveEnv(@Body() body: Record<string, string>) {
    try {
      // 1. Apply to process.env immediately so in-process services pick up values
      for (const [key, value] of Object.entries(body)) {
        if (value) process.env[key] = value;
      }

      // 2. Find the .env file — check mounted host path first, then cwd
      const candidates = [
        '/opt/bys/.env',
        join(process.cwd(), '../../.env'),
        join(process.cwd(), '.env'),
      ];
      const target = candidates.find((p) => existsSync(p)) ?? candidates[0]!;

      // 3. Read existing content (or start empty)
      let lines: string[] = existsSync(target)
        ? readFileSync(target, 'utf8').split('\n')
        : [];

      // 4. Upsert each key — always double-quote, escape backslashes + quotes + newlines
      // PAYMENT_PROVIDER is always written even if value is 'mock' (falsy check would skip it)
      const alwaysWrite = new Set(['PAYMENT_PROVIDER']);
      for (const [key, value] of Object.entries(body)) {
        if (!value && !alwaysWrite.has(key)) continue;
        const safe = (value ?? '')
          .replace(/\\/g, '\\\\')
          .replace(/"/g, '\\"')
          .replace(/\r?\n/g, '\\n');
        const line = `${key}="${safe}"`;
        const idx = lines.findIndex((l) => l.startsWith(`${key}=`));
        if (idx >= 0) lines[idx] = line;
        else lines.push(line);
      }

      // 5. Write back — filter blank lines that may have crept in
      const content = lines.filter((l) => l.trim() !== '').join('\n') + '\n';
      writeFileSync(target, content, 'utf8');
      this.logger.log(`Env vars saved to ${target} (${Object.keys(body).length} keys)`);

      // 6. Re-init Firebase in-process if its keys changed
      const firebaseKeys = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];
      if (firebaseKeys.some((k) => k in body && body[k])) {
        try { await this.firebase.tryInit(); } catch (e) {
          this.logger.warn(`Firebase re-init after save: ${e}`);
        }
      }

      return { message: 'Saved.', target };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`saveEnv failed: ${msg}`);
      // Return a readable error instead of a 500
      throw new (await import('@nestjs/common').then(m => m.BadRequestException))(`Could not write .env: ${msg}`);
    }
  }

  @Post('env/restart') @HttpCode(200)
  restartApi() {
    setTimeout(() => process.exit(0), 300);
    return { message: 'Restarting…' };
  }

  @Post('env/rebuild-web') @HttpCode(200)
  rebuildWeb() {
    // Runs in background — client polls health to know when done
    const { execSync } = require('child_process') as typeof import('child_process');
    setTimeout(() => {
      try {
        execSync(
          'docker compose -f /opt/bys/docker-compose.prod.yml build --no-cache web && docker compose -f /opt/bys/docker-compose.prod.yml up -d --no-deps web',
          { stdio: 'ignore', timeout: 300_000 },
        );
      } catch { /* logged by docker */ }
    }, 300);
    return { message: 'Web rebuild started…' };
  }

  // ── R2 Upload (server-side, avoids CORS) ─────────────────────────────────────
  @Post('upload')
  @UseInterceptors(FilesInterceptor('files', 10, { limits: { fileSize: 10 * 1024 * 1024 } }))
  async uploadFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @Query('folder') folder = 'uploads',
  ) {
    const urls = await Promise.all(
      files.map((f) => this.r2.uploadBuffer(folder, f.buffer, f.mimetype)),
    );
    return { urls };
  }

  // ── Arena Demo Mode ──────────────────────────────────────────────────────────
  @Get('arena/demo-mode')
  getDemoMode() {
    return { enabled: process.env['ARENA_DEMO_MODE'] === 'true' };
  }

  @Post('arena/demo-mode') @HttpCode(200)
  setDemoMode(@Body() body: { enabled: boolean }) {
    process.env['ARENA_DEMO_MODE'] = body.enabled ? 'true' : 'false';
    return { enabled: body.enabled };
  }

  // ── Stats ─────────────────────────────────────────────────────────────────────
  @Get('stats') stats() { return this.admin.getStats(); }

  // ── Audit log ─────────────────────────────────────────────────────────────────
  @Get('audit')
  @ApiQuery({ name: 'limit', required: false }) @ApiQuery({ name: 'offset', required: false })
  getAudit(@Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.audit.findAll(limit ? +limit : 100, offset ? +offset : 0);
  }

  // ── Users ─────────────────────────────────────────────────────────────────────
  @Get('users') @ApiQuery({ name: 'search', required: false })
  listUsers(@Query('search') search?: string) { return this.admin.listUsers(search); }

  @Get('users/:id') getUser(@Param('id') id: string) { return this.admin.getUser(id); }

  @Get('users/:id/ip-location')
  async getIpLocation(@Param('id') id: string) {
    const user = await this.admin.getUser(id);
    const ip = (user as { lastIp?: string | null }).lastIp;
    if (!ip) return { ip: null, location: null };
    try {
      const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,lat,lon,isp,query`);
      const data = await res.json() as { status: string; country?: string; regionName?: string; city?: string; lat?: number; lon?: number; isp?: string; query?: string };
      if (data.status !== 'success') return { ip, location: null };
      return { ip, location: { country: data.country, region: data.regionName, city: data.city, lat: data.lat, lon: data.lon, isp: data.isp } };
    } catch { return { ip, location: null }; }
  }

  @Patch('users/:id/role')
  changeRole(@Param('id') id: string, @Body() dto: ChangeRoleDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.admin.changeUserRole(id, dto.role, auditCtx(u, req));
  }

  @Post('users/:id/ban') @HttpCode(200)
  banUser(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.admin.banUser(id, auditCtx(u, req));
  }

  // ── Orders ────────────────────────────────────────────────────────────────────
  @Get('orders') @ApiQuery({ name: 'status', required: false })
  listOrders(@Query('status') status?: string) { return this.admin.listOrders(status); }

  @Post('orders/:id/refund') @HttpCode(200)
  adminRefund(@Param('id') id: string, @Body() dto: AdminRefundDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.admin.adminRefund(id, dto.reason, auditCtx(u, req));
  }

  // ── Rewards ledger ────────────────────────────────────────────────────────────
  @Get('users/:id/rewards') getLedger(@Param('id') id: string) { return this.admin.getRewardsLedger(id); }

  @Post('users/:id/rewards/credit')
  credit(@Param('id') id: string, @Body() dto: RewardAdjustDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.admin.creditReward(id, dto.points, dto.description, auditCtx(u, req));
  }

  @Post('users/:id/rewards/debit')
  debit(@Param('id') id: string, @Body() dto: RewardAdjustDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.admin.debitReward(id, dto.points, dto.description, auditCtx(u, req));
  }

  // ── Vehicles ──────────────────────────────────────────────────────────────────
  @Get('vehicles') listVehicles() { return this.vehicles.findAll(false); }
  @Post('vehicles') createVehicle(@Body() dto: CreateVehicleDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.vehicles.create(dto, auditCtx(u, req));
  }
  @Patch('vehicles/:id') updateVehicle(@Param('id') id: string, @Body() dto: UpdateVehicleDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.vehicles.update(id, dto, auditCtx(u, req));
  }
  @Delete('vehicles/:id') removeVehicle(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.vehicles.remove(id, auditCtx(u, req));
  }

  // ── Campaigns ─────────────────────────────────────────────────────────────────
  @Get('campaigns') listCampaigns() { return this.campaigns.findAll(false); }
  @Post('campaigns') createCampaign(@Body() dto: CreateCampaignDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.campaigns.create(dto, auditCtx(u, req));
  }
  @Patch('campaigns/:id') updateCampaign(@Param('id') id: string, @Body() dto: UpdateCampaignDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.campaigns.update(id, dto, auditCtx(u, req));
  }
  @Delete('campaigns/:id') removeCampaign(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.campaigns.remove(id, auditCtx(u, req));
  }

  // ── Fraud ─────────────────────────────────────────────────────────────────────
  @Get('fraud') @ApiQuery({ name: 'status', required: false })
  listFlags(@Query('status') status?: string) { return this.fraud.listFlags(status); }

  @Post('fraud/:id/resolve') @HttpCode(200)
  resolveFlag(@Param('id') id: string, @Body() dto: ResolveFlagDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.fraud.resolveFlag(id, dto.note, dto.dismiss ?? false, auditCtx(u, req));
  }

  // ── Referral links ────────────────────────────────────────────────────────────
  @Get('referral-links') listReferralLinks() { return this.referralLinks.listAll(); }

  // ── Winner Stories ────────────────────────────────────────────────────────────
  @Get('winner-stories') listWinnerStories() { return this.winnerStories.findAll(); }
  @Post('winner-stories') createWinnerStory(@Body() dto: CreateWinnerStoryDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.winnerStories.create(dto, auditCtx(u, req));
  }
  @Patch('winner-stories/:id') updateWinnerStory(@Param('id') id: string, @Body() dto: UpdateWinnerStoryDto, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.winnerStories.update(id, dto, auditCtx(u, req));
  }
  @Delete('winner-stories/:id') removeWinnerStory(@Param('id') id: string, @CurrentUser() u: { id: string }, @Req() req: Request) {
    return this.winnerStories.remove(id, auditCtx(u, req));
  }
}
