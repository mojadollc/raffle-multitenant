import { IsString, IsInt, IsPositive, IsOptional, IsArray, ArrayMinSize, ArrayMaxSize, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrderDto {
  @ApiProperty() @IsString() raffleId!: string;
  @ApiProperty({ type: [Number] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @IsInt({ each: true }) @IsPositive({ each: true }) slotNumbers!: number[];
  @ApiProperty() @IsString() @Length(8, 128) idempotencyKey!: string;
}

export class RefundOrderDto {
  @ApiProperty() @IsString() orderId!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
  /** Partial refund amount in cents. Omit for full refund. */
  @ApiPropertyOptional() @IsOptional() @IsInt() @IsPositive() amountCents?: number;
}
