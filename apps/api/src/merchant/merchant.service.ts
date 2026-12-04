import {
  Injectable, NotFoundException, ConflictException,
  BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { OnboardMerchantDto, UpdateMerchantDto, ReviewMerchantDto } from './merchant.dto';

@Injectable()
export class MerchantService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private encryption: EncryptionService,
  ) {}

  // ── Onboard ───────────────────────────────────────────────────────────────────

  async onboard(orgId: string, dto: OnboardMerchantDto, userId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');

    const existing = await this.prisma.merchantAccount.findUnique({ where: { organizationId: orgId } });
    if (existing) throw new ConflictException('Merchant account already exists for this organization');

    const merchant = await this.prisma.merchantAccount.create({
      data: {
        organizationId: orgId,
        bankName: dto.bankName,
        accountName: dto.accountName,
        accountNumber: this.encryption.encrypt(dto.accountNumber), // encrypted at rest
        bankBranch: dto.bankBranch ?? '',
        swiftCode: dto.swiftCode ? this.encryption.encrypt(dto.swiftCode) : '',
        gatewayProvider: dto.gatewayProvider,
        gatewayAccountId: dto.gatewayAccountId ? this.encryption.encrypt(dto.gatewayAccountId) : '',
        status: 'PENDING',
      },
    });

    await this.prisma.organization.update({
      where: { id: orgId },
      data: { merchantStatus: 'PENDING' },
    });

    await this.audit.log(
      { adminId: userId },
      'MERCHANT_SUBMITTED',
      'Organization',
      orgId,
      null,
      { merchantId: merchant.id, gatewayProvider: dto.gatewayProvider },
    );

    return merchant;
  }

  // ── Get merchant for org ──────────────────────────────────────────────────────

  async getByOrg(orgId: string) {
    const merchant = await this.prisma.merchantAccount.findUnique({
      where: { organizationId: orgId },
      // Never return accountNumber in full — mask it
    });
    if (!merchant) throw new NotFoundException('No merchant account found');
    return this.mask(merchant);
  }

  // ── Update ────────────────────────────────────────────────────────────────────

  async update(orgId: string, dto: UpdateMerchantDto, userId: string) {
    const merchant = await this.prisma.merchantAccount.findUnique({ where: { organizationId: orgId } });
    if (!merchant) throw new NotFoundException('No merchant account found');

    if (merchant.status === 'APPROVED') {
      throw new BadRequestException('Cannot edit an approved merchant account. Contact support.');
    }

    const updated = await this.prisma.merchantAccount.update({
      where: { organizationId: orgId },
      data: {
        ...(dto.bankName && { bankName: dto.bankName }),
        ...(dto.accountName && { accountName: dto.accountName }),
        ...(dto.accountNumber && { accountNumber: dto.accountNumber }),
        ...(dto.bankBranch !== undefined && { bankBranch: dto.bankBranch }),
        ...(dto.swiftCode !== undefined && { swiftCode: dto.swiftCode }),
        ...(dto.gatewayProvider && { gatewayProvider: dto.gatewayProvider }),
        ...(dto.gatewayAccountId !== undefined && { gatewayAccountId: dto.gatewayAccountId }),
        status: 'PENDING', // reset to pending on edit
      },
    });

    return this.mask(updated);
  }

  // ── Admin: list all pending ───────────────────────────────────────────────────

  listAll(status?: string) {
    return this.prisma.merchantAccount.findMany({
      where: status ? { status: status as never } : undefined,
      include: {
        organization: { select: { id: true, name: true, slug: true, contactEmail: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Admin: review ─────────────────────────────────────────────────────────────

  async review(merchantId: string, dto: ReviewMerchantDto, ctx: AuditContext) {
    const merchant = await this.prisma.merchantAccount.findUnique({ where: { id: merchantId } });
    if (!merchant) throw new NotFoundException('Merchant account not found');
    if (merchant.status !== 'PENDING') throw new BadRequestException('Merchant is not in PENDING state');

    const approved = dto.decision === 'APPROVED';

    await this.prisma.$transaction(async (tx) => {
      await tx.merchantAccount.update({
        where: { id: merchantId },
        data: {
          status: dto.decision,
          reviewedByUserId: ctx.adminId,
          reviewedAt: new Date(),
          reviewNote: dto.reviewNote ?? null,
        },
      });
      await tx.organization.update({
        where: { id: merchant.organizationId },
        data: { merchantStatus: dto.decision },
      });
    });

    await this.audit.log(
      ctx,
      approved ? 'MERCHANT_APPROVED' : 'MERCHANT_REJECTED',
      'Organization',
      merchant.organizationId,
      { merchantStatus: 'PENDING' },
      { merchantStatus: dto.decision, reviewNote: dto.reviewNote },
    );

    return { message: `Merchant account ${dto.decision.toLowerCase()}` };
  }

  // ── Mask sensitive fields ─────────────────────────────────────────────────────

  private mask(m: { accountNumber: string; swiftCode?: string; gatewayAccountId?: string; [key: string]: unknown }) {
    const { accountNumber, swiftCode, gatewayAccountId, ...rest } = m;
    return {
      ...rest,
      accountNumberMasked: this.encryption.mask(accountNumber),
      // Never return swiftCode or gatewayAccountId to clients
    };
  }
}
