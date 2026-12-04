import { IsString, IsOptional, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class OnboardMerchantDto {
  @ApiProperty({ example: 'BDO Unibank' })
  @IsString() @MaxLength(120)
  bankName!: string;

  @ApiProperty({ example: 'Acme Raffles Inc.' })
  @IsString() @MaxLength(120)
  accountName!: string;

  @ApiProperty({ example: '1234567890' })
  @IsString() @MaxLength(30)
  accountNumber!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120)
  bankBranch?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20)
  swiftCode?: string;

  @ApiProperty({ enum: ['hitpay', 'stripe', 'paymongo'], default: 'hitpay' })
  @IsIn(['hitpay', 'stripe', 'paymongo'])
  gatewayProvider!: string;

  /**
   * Gateway account reference — NOT a secret key.
   * This is the provider-assigned account ID (e.g. HitPay business ID).
   * Secret keys are never stored here.
   */
  @ApiPropertyOptional({ description: 'Provider-assigned account ID (not a secret key)' })
  @IsOptional() @IsString() @MaxLength(120)
  gatewayAccountId?: string;
}

export class UpdateMerchantDto extends PartialType(OnboardMerchantDto) {}

export class ReviewMerchantDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  reviewNote?: string;
}
