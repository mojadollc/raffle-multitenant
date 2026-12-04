import { IsString, IsInt, IsPositive, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class RequestSettlementDto {
  @ApiProperty({ description: 'Amount to withdraw in centavos', example: 500000 })
  @Type(() => Number) @IsInt() @IsPositive()
  amountCents!: number;

  @ApiProperty({ example: 'BDO Unibank' })
  @IsString() @MaxLength(120)
  bankName!: string;

  @ApiProperty({ example: 'Acme Raffles Inc.' })
  @IsString() @MaxLength(120)
  accountName!: string;

  @ApiProperty({ example: '1234567890' })
  @IsString() @MaxLength(30)
  accountNumber!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

export class ReviewSettlementDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  reviewNote?: string;
}

export class MarkPaidDto {
  @ApiPropertyOptional({ description: 'Bank transfer or payout reference number' })
  @IsOptional() @IsString() @MaxLength(120)
  providerRef?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}
