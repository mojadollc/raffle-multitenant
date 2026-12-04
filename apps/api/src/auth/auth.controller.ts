import { Controller, Get, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import {
  RegisterDto, LoginDto, RefreshTokenDto,
  VerifyEmailDto, ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto,
  FirebaseVerifyEmailDto, FirebaseVerifyPhoneDto,
  TotpConfirmDto, TotpVerifyDto, TotpDisableDto,
} from './auth.dto';
import { JwtAuthGuard, CurrentUser } from './jwt-auth.guard';
import { TotpService } from './totp.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly totpService: TotpService,
  ) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  changePassword(@CurrentUser() user: { id: string }, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.id, dto);
  }

  @Post('firebase/verify-email')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  verifyFirebaseEmail(@CurrentUser() user: { id: string }, @Body() dto: FirebaseVerifyEmailDto) {
    return this.authService.verifyFirebaseEmail(user.id, dto);
  }

  @Post('firebase/verify-phone')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  verifyFirebasePhone(@CurrentUser() user: { id: string }, @Body() dto: FirebaseVerifyPhoneDto) {
    return this.authService.verifyFirebasePhone(user.id, dto);
  }

  @Get('firebase/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  firebaseStatus() {
    const configured = !!(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
    return { configured, projectId: process.env.FIREBASE_PROJECT_ID ?? null };
  }

  // ── 2FA endpoints ──────────────────────────────────────────────────────────────────

  /** POST /api/auth/2fa/setup — generate TOTP secret + QR URL */
  @Post('2fa/setup')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  setup2fa(@CurrentUser() user: { id: string; email: string }) {
    return this.totpService.setup(user.id, user.email);
  }

  /** POST /api/auth/2fa/confirm — verify first code to activate 2FA */
  @Post('2fa/confirm')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  confirm2fa(@CurrentUser() user: { id: string }, @Body() dto: TotpConfirmDto) {
    return this.totpService.confirmSetup(user.id, dto.token);
  }

  /** POST /api/auth/2fa/verify — verify a TOTP code (login step 2) */
  @Post('2fa/verify')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  verify2fa(@CurrentUser() user: { id: string }, @Body() dto: TotpVerifyDto) {
    return this.totpService.verify(user.id, dto.token);
  }

  /** POST /api/auth/2fa/disable — disable 2FA (requires current code) */
  @Post('2fa/disable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  disable2fa(@CurrentUser() user: { id: string }, @Body() dto: TotpDisableDto) {
    return this.totpService.disable(user.id, dto.token);
  }

  /** GET /api/auth/2fa/status */
  @Get('2fa/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async status2fa(@CurrentUser() user: { id: string }) {
    const enabled = await this.totpService.isEnabled(user.id);
    return { enabled };
  }
}