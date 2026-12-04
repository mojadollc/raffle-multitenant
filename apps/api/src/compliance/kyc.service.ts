import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';

export type KycDocType =
  | 'GOVERNMENT_ID'
  | 'BUSINESS_REGISTRATION'
  | 'PROOF_OF_ADDRESS'
  | 'TAX_IDENTIFICATION'
  | 'BANK_STATEMENT'
  | 'BENEFICIAL_OWNER_ID'
  | 'OTHER';

export type KycStatus = 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export interface SubmitKycDto {
  docType: KycDocType;
  fileUrl: string;
  expiresAt?: string;
  notes?: string;
}

export interface ReviewKycDto {
  decision: 'APPROVED' | 'REJECTED';
  reviewNote?: string;
}

/**
 * KycService — KYC document management for organizer onboarding.
 *
 * Required documents before an org can run live paid raffles:
 *   1. GOVERNMENT_ID (owner)
 *   2. BUSINESS_REGISTRATION
 *   3. PROOF_OF_ADDRESS
 *   4. TAX_IDENTIFICATION (DTI/SEC/BIR)
 *
 * All 4 must be APPROVED before org.verificationStatus → APPROVED.
 */
const REQUIRED_DOC_TYPES: KycDocType[] = [
  'GOVERNMENT_ID',
  'BUSINESS_REGISTRATION',
  'PROOF_OF_ADDRESS',
  'TAX_IDENTIFICATION',
];

@Injectable()
export class KycService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ── Submit a KYC document ─────────────────────────────────────────────────────

  async submit(orgId: string, dto: SubmitKycDto, userId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');

    const doc = await this.prisma.kycDocument.create({
      data: {
        organizationId: orgId,
        uploadedByUserId: userId,
        docType: dto.docType,
        fileUrl: dto.fileUrl,
        status: 'PENDING',
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        notes: dto.notes ?? '',
      },
    });

    await this.audit.log(
      { adminId: userId }, 'VERIFICATION_SUBMITTED', 'KycDocument', doc.id,
      null, { docType: dto.docType, orgId },
    );

    return doc;
  }

  // ── List documents for an org ─────────────────────────────────────────────────

  listForOrg(orgId: string) {
    return this.prisma.kycDocument.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Check KYC completeness ────────────────────────────────────────────────────

  async checkCompleteness(orgId: string): Promise<{
    isComplete: boolean;
    missing: KycDocType[];
    expired: KycDocType[];
  }> {
    const docs = await this.prisma.kycDocument.findMany({
      where: { organizationId: orgId, status: 'APPROVED' },
      select: { docType: true, expiresAt: true },
    });

    const now = new Date();
    const approvedTypes = new Set(
      docs.filter((d) => !d.expiresAt || d.expiresAt > now).map((d) => d.docType),
    );
    const expiredTypes = docs
      .filter((d) => d.expiresAt && d.expiresAt <= now)
      .map((d) => d.docType as KycDocType);

    const missing = REQUIRED_DOC_TYPES.filter((t) => !approvedTypes.has(t));

    return { isComplete: missing.length === 0, missing, expired: expiredTypes };
  }

  // ── Admin: review a document ──────────────────────────────────────────────────

  async review(docId: string, dto: ReviewKycDto, ctx: AuditContext) {
    const doc = await this.prisma.kycDocument.findUnique({ where: { id: docId } });
    if (!doc) throw new NotFoundException('KYC document not found');
    if (doc.status !== 'PENDING' && doc.status !== 'UNDER_REVIEW') {
      throw new BadRequestException(`Document is already ${doc.status}`);
    }

    await this.prisma.kycDocument.update({
      where: { id: docId },
      data: {
        status: dto.decision,
        reviewedByUserId: ctx.adminId,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote ?? null,
      },
    });

    // If all required docs approved, promote org verification status
    if (dto.decision === 'APPROVED') {
      const { isComplete } = await this.checkCompleteness(doc.organizationId);
      if (isComplete) {
        await this.prisma.organization.update({
          where: { id: doc.organizationId },
          data: { verificationStatus: 'APPROVED' },
        });
        await this.audit.log(
          ctx, 'VERIFICATION_APPROVED', 'Organization', doc.organizationId,
          { verificationStatus: 'PENDING' }, { verificationStatus: 'APPROVED' },
        );
      }
    }

    await this.audit.log(
      ctx,
      dto.decision === 'APPROVED' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
      'KycDocument', docId,
      { status: doc.status }, { status: dto.decision, reviewNote: dto.reviewNote },
    );

    return { message: `Document ${dto.decision.toLowerCase()}` };
  }

  // ── Admin: list all pending ───────────────────────────────────────────────────

  listPending() {
    return this.prisma.kycDocument.findMany({
      where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
      include: { organization: { select: { id: true, name: true, slug: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }
}
