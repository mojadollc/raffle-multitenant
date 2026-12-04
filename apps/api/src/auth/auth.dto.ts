import { IsEmail, IsString, MinLength, IsOptional, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty() @IsEmail()              email!: string;
  @ApiProperty() @IsString()             name!: string;
  @ApiProperty() @IsString() @MinLength(8) password!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() referralCode?: string;
}

export class LoginDto {
  @ApiProperty() @IsEmail()   email!: string;
  @ApiProperty() @IsString()  password!: string;
}

export class RefreshTokenDto {
  @ApiProperty() @IsString() refreshToken!: string;
}

export class VerifyEmailDto {
  @ApiProperty() @IsString() token!: string;
}

export class ForgotPasswordDto {
  @ApiProperty() @IsEmail() email!: string;
}

export class ResetPasswordDto {
  @ApiProperty() @IsString()             token!: string;
  @ApiProperty() @IsString() @MinLength(8) password!: string;
}

export class ChangePasswordDto {
  @ApiProperty() @IsString()             currentPassword!: string;
  @ApiProperty() @IsString() @MinLength(8) newPassword!: string;
}

export class FirebaseVerifyEmailDto {
  @ApiProperty({ description: 'Firebase ID token after email link sign-in' })
  @IsString() idToken!: string;
}

export class FirebaseVerifyPhoneDto {
  @ApiProperty({ description: 'Firebase ID token after phone OTP sign-in' })
  @IsString() idToken!: string;
  @ApiProperty({ description: 'E.164 phone number confirmed by Firebase' })
  @IsString() phone!: string;
}

// ── 2FA DTOs ──────────────────────────────────────────────────────────────────

export class TotpConfirmDto {
  @ApiProperty({ description: '6-digit TOTP code from authenticator app' })
  @IsString() @Length(6, 6) token!: string;
}

export class TotpVerifyDto {
  @ApiProperty({ description: '6-digit TOTP code or 8-char backup code' })
  @IsString() @Length(6, 8) token!: string;
}

export class TotpDisableDto {
  @ApiProperty({ description: 'Current TOTP code to confirm identity before disabling' })
  @IsString() @Length(6, 8) token!: string;
}
