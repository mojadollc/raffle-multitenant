import {
  IsString, IsEmail, IsOptional, IsUrl, MinLength, MaxLength, Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class RegisterOrganizationDto {
  @ApiProperty({ example: 'Acme Raffles Inc.' })
  @IsString() @MinLength(2) @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'acme-raffles', description: 'URL-safe slug, lowercase letters, numbers and hyphens only' })
  @IsString()
  @Matches(/^[a-z0-9-]{2,60}$/, { message: 'Slug must be 2-60 lowercase letters, numbers or hyphens' })
  slug!: string;

  @ApiProperty({ example: 'hello@acmeraffles.com' })
  @IsEmail()
  contactEmail!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  contactPhone?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'PH' }) @IsOptional() @IsString()
  country?: string;

  @ApiPropertyOptional() @IsOptional() @IsUrl()
  websiteUrl?: string;
}

export class UpdateOrganizationDto extends PartialType(RegisterOrganizationDto) {
  @ApiPropertyOptional() @IsOptional() @IsString()
  logoUrl?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  primaryColor?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  accentColor?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  businessRegNumber?: string;
}

export class SubmitVerificationDto {
  @ApiProperty({ description: 'R2 URL of business registration document' })
  @IsString()
  businessRegDocUrl!: string;

  @ApiProperty({ description: 'R2 URL of government-issued ID' })
  @IsString()
  govIdDocUrl!: string;

  @ApiProperty({ description: 'R2 URL of proof of address' })
  @IsString()
  proofOfAddressUrl!: string;

  @ApiPropertyOptional({ type: [String] }) @IsOptional()
  additionalDocUrls?: string[];

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000)
  notes?: string;
}

export class ReviewVerificationDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsString()
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000)
  reviewNote?: string;
}
