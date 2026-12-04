import {
  Injectable, UnauthorizedException, ConflictException,
  BadRequestException, NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { FirebaseService } from '../common/firebase.service';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import {
  RegisterDto, LoginDto, RefreshTokenDto,
  VerifyEmailDto, ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto,
  FirebaseVerifyEmailDto, FirebaseVerifyPhoneDto,
} from './auth.dto';

const SAFE_USER = {
  id: true, email: true, name: true, role: true,
  phone: true, avatarUrl: true, isEmailVerified: true,
  isTwoFactorEnabled: true, referralCode: true, rewardPoints: true,
  createdAt: true, updatedAt: true,
  orgMemberships: {
    select: { organizationId: true, role: true },
  },
} as const;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private firebase: FirebaseService,
  ) {}

  // ── Register ────────────────────────────────────────────────────────────────

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { email: dto.email, name: dto.name, passwordHash },
      select: SAFE_USER,
    });

    // Handle referral
    if (dto.referralCode) {
      const referrer = await this.prisma.user.findUnique({ where: { referralCode: dto.referralCode } });
      if (referrer && referrer.id !== user.id) {
        await this.prisma.referral.create({
          data: { referrerId: referrer.id, referredId: user.id },
        });
        await this.prisma.reward.create({
          data: { userId: referrer.id, type: 'REFERRAL_BONUS', points: 100, description: `Referral bonus for inviting ${user.name}` },
        });
        await this.prisma.user.update({ where: { id: referrer.id }, data: { rewardPoints: { increment: 100 } } });
        await this.createNotification(referrer.id, 'REFERRAL_JOINED', 'New Referral!', `${user.name} joined using your referral code. +100 points awarded.`);
      }
    }

    // Welcome reward
    await this.prisma.reward.create({
      data: { userId: user.id, type: 'WELCOME_BONUS', points: 50, description: 'Welcome to BYS!' },
    });
    await this.prisma.user.update({ where: { id: user.id }, data: { rewardPoints: { increment: 50 } } });

    // Email verification token
    const verifyToken = randomBytes(32).toString('hex');
    await this.prisma.emailVerification.create({
      data: { email: user.email, token: verifyToken, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });

    await this.createNotification(user.id, 'ACCOUNT_VERIFIED', 'Welcome to BYS!', 'Your account has been created. Please verify your email.');

    const tokens = await this.generateTokens(user.id, user.email, user.role);
    return { user, ...tokens, verifyToken };
  }

  // ── Login ───────────────────────────────────────────────────────────────────

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const safeUser = await this.prisma.user.findUnique({ where: { id: user.id }, select: SAFE_USER });
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    return { user: safeUser, ...tokens };
  }

  // ── Refresh ─────────────────────────────────────────────────────────────────

  async refresh(dto: RefreshTokenDto) {
    const stored = await this.prisma.refreshToken.findUnique({ where: { token: dto.refreshToken } });
    if (!stored || stored.expiresAt < new Date()) {
      if (stored) await this.prisma.refreshToken.delete({ where: { id: stored.id } });
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const user = await this.prisma.user.findUnique({ where: { id: stored.userId }, select: SAFE_USER });
    if (!user) throw new UnauthorizedException();
    await this.prisma.refreshToken.delete({ where: { id: stored.id } });
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    return { user, ...tokens };
  }

  // ── Logout ──────────────────────────────────────────────────────────────────

  async logout(refreshToken: string) {
    await this.prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
    return { message: 'Logged out' };
  }

  // ── Verify Email ────────────────────────────────────────────────────────────

  async verifyEmail(dto: VerifyEmailDto) {
    const record = await this.prisma.emailVerification.findUnique({ where: { token: dto.token } });
    if (!record || record.expiresAt < new Date()) throw new BadRequestException('Invalid or expired verification token');

    await this.prisma.user.update({ where: { email: record.email }, data: { isEmailVerified: true } });
    await this.prisma.emailVerification.delete({ where: { id: record.id } });
    await this.createNotification(
      (await this.prisma.user.findUnique({ where: { email: record.email }, select: { id: true } }))!.id,
      'ACCOUNT_VERIFIED', 'Email Verified', 'Your email address has been verified successfully.',
    );
    return { message: 'Email verified' };
  }

  // ── Forgot Password ─────────────────────────────────────────────────────────

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    // Always return success to prevent email enumeration
    if (!user) return { message: 'If that email exists, a reset link has been sent.' };

    const token = randomBytes(32).toString('hex');
    await this.prisma.passwordReset.create({
      data: { email: dto.email, token, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    // In production: send email with token. For now return token in response (dev only).
    return { message: 'If that email exists, a reset link has been sent.', resetToken: token };
  }

  // ── Reset Password ──────────────────────────────────────────────────────────

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.passwordReset.findUnique({ where: { token: dto.token } });
    if (!record || record.used || record.expiresAt < new Date()) throw new BadRequestException('Invalid or expired reset token');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.prisma.user.update({ where: { email: record.email }, data: { passwordHash } });
    await this.prisma.passwordReset.update({ where: { id: record.id }, data: { used: true } });
    await this.prisma.refreshToken.deleteMany({ where: { user: { email: record.email } } });

    const user = await this.prisma.user.findUnique({ where: { email: record.email }, select: { id: true } });
    if (user) await this.createNotification(user.id, 'PASSWORD_CHANGED', 'Password Changed', 'Your password was reset successfully.');
    return { message: 'Password reset successfully' };
  }

  // ── Change Password ─────────────────────────────────────────────────────────

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
    await this.createNotification(userId, 'PASSWORD_CHANGED', 'Password Changed', 'Your password was changed successfully.');
    return { message: 'Password changed' };
  }

  // ── Firebase OTP — Email ────────────────────────────────────────────────────

  async verifyFirebaseEmail(userId: string, dto: FirebaseVerifyEmailDto) {
    const decoded = await this.firebase.verifyIdToken(dto.idToken).catch((err) => {
      throw new BadRequestException(`Invalid Firebase token: ${err?.message ?? err}`);
    });
    if (!decoded.email_verified) throw new BadRequestException('Email not verified in Firebase token');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    if (decoded.email !== user.email) throw new BadRequestException('Token email does not match account email');

    await this.prisma.user.update({ where: { id: userId }, data: { isEmailVerified: true } });
    await this.createNotification(userId, 'ACCOUNT_VERIFIED', 'Email Verified', 'Your email address has been verified successfully.');
    return { message: 'Email verified' };
  }

  // ── Firebase OTP — Phone ────────────────────────────────────────────────────

  async verifyFirebasePhone(userId: string, dto: FirebaseVerifyPhoneDto) {
    const decoded = await this.firebase.verifyIdToken(dto.idToken).catch(() => {
      throw new BadRequestException('Invalid Firebase token');
    });
    const firebasePhone = decoded.phone_number;
    if (!firebasePhone) throw new BadRequestException('No phone number in Firebase token');
    if (firebasePhone !== dto.phone) throw new BadRequestException('Phone number mismatch');

    await this.prisma.user.update({ where: { id: userId }, data: { phone: dto.phone } });
    await this.createNotification(userId, 'ACCOUNT_VERIFIED', 'Phone Verified', `Your phone number ${dto.phone} has been verified.`);
    return { message: 'Phone verified' };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private async generateTokens(userId: string, email: string, role: string) {
    const secret = this.config.get<string>('JWT_SECRET', 'bys-dev-secret-change-in-prod');
    // role is embedded in JWT so guards can check it without a DB hit
    const accessToken = this.jwt.sign(
      { sub: userId, email, role },
      { secret, expiresIn: '15m' },
    );
    const rawRefresh = randomBytes(40).toString('hex');
    await this.prisma.refreshToken.create({
      data: { token: rawRefresh, userId, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });
    return { accessToken, refreshToken: rawRefresh };
  }

  private async createNotification(userId: string, type: any, title: string, body: string) {
    await this.prisma.notification.create({ data: { userId, type, title, body } });
  }
}
