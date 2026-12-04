import {
  Injectable, BadRequestException, ForbiddenException, Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import * as speakeasy from 'speakeasy';
import { randomBytes, createHash } from 'crypto';

/** Roles that MUST have 2FA enabled before accessing financial operations */
export const REQUIRES_2FA_ROLES = new Set([
  'FINANCE_ADMIN',
  'SUPER_ADMIN',
  'ORGANIZER', // required before requesting settlements
]);

export interface TotpSetupResult {
  secret: string;        // base32 secret — show to user once, then discard
  otpauthUrl: string;    // for QR code generation
  backupCodes: string[]; // 8 single-use backup codes
}

@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  private readonly issuer: string;

  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
    private config: ConfigService,
  ) {
    this.issuer = this.config.get<string>('APP_NAME', 'BYS Raffle');
  }

  // ── Setup — generate secret and backup codes ──────────────────────────────────

  async setup(userId: string, userEmail: string): Promise<TotpSetupResult> {
    const existing = await this.prisma.totpSecret.findUnique({ where: { userId } });
    if (existing?.isVerified) {
      throw new BadRequestException('2FA is already enabled. Disable it first to re-enroll.');
    }

    const generated  = speakeasy.generateSecret({ length: 32, issuer: this.issuer, name: userEmail });
    const secret     = generated.base32;
    const otpauthUrl = generated.otpauth_url ?? '';
    const backupCodes = this.generateBackupCodes();

    await this.prisma.totpSecret.upsert({
      where: { userId },
      create: {
        userId,
        encryptedSecret: this.encryption.encrypt(secret),
        backupCodesHash: JSON.stringify(backupCodes.map((c) => this.hashCode(c))),
        isVerified: false,
      },
      update: {
        encryptedSecret: this.encryption.encrypt(secret),
        backupCodesHash: JSON.stringify(backupCodes.map((c) => this.hashCode(c))),
        isVerified: false,
      },
    });

    return { secret, otpauthUrl, backupCodes };
  }

  // ── Confirm setup — user proves they can generate codes ───────────────────────

  async confirmSetup(userId: string, token: string): Promise<void> {
    const record = await this.getRecord(userId);
    const secret = this.encryption.decrypt(record.encryptedSecret);

    const valid = speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
    if (!valid) throw new BadRequestException('Invalid TOTP code');

    await this.prisma.$transaction([
      this.prisma.totpSecret.update({ where: { userId }, data: { isVerified: true } }),
      this.prisma.user.update({ where: { id: userId }, data: { isTwoFactorEnabled: true } }),
    ]);

    this.logger.log(`2FA enabled for user ${userId}`);
  }

  // ── Verify a token (login step / sensitive action gate) ───────────────────────

  async verify(userId: string, token: string): Promise<void> {
    const record = await this.getRecord(userId);
    if (!record.isVerified) throw new BadRequestException('2FA setup not completed');

    const secret = this.encryption.decrypt(record.encryptedSecret);

    // 8-char hex = backup code; 6-digit = TOTP
    if (token.length === 8 && !/^\d{6}$/.test(token)) {
      await this.consumeBackupCode(userId, record, token);
      return;
    }

    const valid = speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
    if (!valid) throw new BadRequestException('Invalid or expired 2FA code');
  }

  // ── Disable 2FA ───────────────────────────────────────────────────────────────

  async disable(userId: string, token: string): Promise<void> {
    await this.verify(userId, token);
    await this.prisma.$transaction([
      this.prisma.totpSecret.delete({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { isTwoFactorEnabled: false } }),
    ]);
    this.logger.log(`2FA disabled for user ${userId}`);
  }

  // ── Status check ──────────────────────────────────────────────────────────────

  async isEnabled(userId: string): Promise<boolean> {
    const record = await this.prisma.totpSecret.findUnique({
      where: { userId }, select: { isVerified: true },
    });
    return record?.isVerified ?? false;
  }

  // ── Enforcement gate — call before any financial operation ────────────────────

  async requireVerified(userId: string, role: string): Promise<void> {
    if (!REQUIRES_2FA_ROLES.has(role)) return;
    const enabled = await this.isEnabled(userId);
    if (!enabled) {
      throw new ForbiddenException(
        '2FA is required for this operation. Enable two-factor authentication in your security settings.',
      );
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private async getRecord(userId: string) {
    const record = await this.prisma.totpSecret.findUnique({ where: { userId } });
    if (!record) throw new BadRequestException('2FA not set up for this account');
    return record;
  }

  private generateBackupCodes(): string[] {
    return Array.from({ length: 8 }, () => randomBytes(4).toString('hex').toUpperCase());
  }

  private hashCode(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  private async consumeBackupCode(
    userId: string,
    record: { backupCodesHash: string },
    code: string,
  ): Promise<void> {
    const hashes: string[] = JSON.parse(record.backupCodesHash);
    const idx = hashes.findIndex((h) => h === this.hashCode(code.toUpperCase()));
    if (idx === -1) throw new BadRequestException('Invalid backup code');

    hashes.splice(idx, 1);
    await this.prisma.totpSecret.update({
      where: { userId },
      data: { backupCodesHash: JSON.stringify(hashes) },
    });
    this.logger.warn(`Backup code consumed for user ${userId} — ${hashes.length} remaining`);
  }
}
