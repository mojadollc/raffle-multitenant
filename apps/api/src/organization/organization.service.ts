import {
  Injectable, ConflictException, NotFoundException,
  ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';
import {
  RegisterOrganizationDto, UpdateOrganizationDto,
  SubmitVerificationDto, ReviewVerificationDto,
} from './organization.dto';

@Injectable()
export class OrganizationService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ── Register ─────────────────────────────────────────────────────────────────

  async register(dto: RegisterOrganizationDto, userId: string) {
    const slugTaken = await this.prisma.organization.findUnique({ where: { slug: dto.slug } });
    if (slugTaken) throw new ConflictException('Slug already taken');

    const emailTaken = await this.prisma.organization.findFirst({ where: { contactEmail: dto.contactEmail } });
    if (emailTaken) throw new ConflictException('Contact email already registered to an organization');

    // Check user doesn't already own an org
    const existing = await this.prisma.orgMember.findFirst({
      where: { userId, role: 'OWNER' },
    });
    if (existing) throw new ConflictException('You already own an organization');

    const org = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          contactEmail: dto.contactEmail,
          description: dto.description ?? '',
          contactPhone: dto.contactPhone,
          address: dto.address ?? '',
          country: dto.country ?? 'PH',
          websiteUrl: dto.websiteUrl,
          status: 'PENDING',
          verificationStatus: 'NOT_SUBMITTED',
          merchantStatus: 'NOT_SUBMITTED',
        },
      });
      // Make registering user the OWNER member
      await tx.orgMember.create({
        data: { organizationId: created.id, userId, role: 'OWNER' },
      });
      return created;
    });

    await this.audit.log(
      { adminId: userId },
      'ORG_CREATED',
      'Organization',
      org.id,
      null,
      { name: org.name, slug: org.slug },
    );

    return org;
  }

  // ── Get my org (first OWNER membership) ──────────────────────────────────────

  async getMyOrg(userId: string) {
    const membership = await this.prisma.orgMember.findFirst({
      where: { userId, role: 'OWNER' },
      include: {
        organization: {
          include: {
            verificationDocs: true,
            merchantAccount: { select: { status: true, gatewayProvider: true, bankName: true, accountName: true } },
            _count: { select: { members: true, raffles: true } },
          },
        },
      },
    });
    if (!membership) throw new NotFoundException('You do not own an organization');
    return membership.organization;
  }

  // ── Get by ID ─────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        verificationDocs: true,
        merchantAccount: { select: { status: true, gatewayProvider: true } },
        _count: { select: { members: true, raffles: true } },
      },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async findBySlug(slug: string) {
    const org = await this.prisma.organization.findUnique({ where: { slug } });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  // ── Update profile ────────────────────────────────────────────────────────────

  async update(orgId: string, dto: UpdateOrganizationDto, userId: string, ctx: AuditContext) {
    await this.assertOwnerOrAdmin(orgId, userId);
    const before = await this.findOne(orgId);

    if (dto.slug && dto.slug !== before.slug) {
      const taken = await this.prisma.organization.findUnique({ where: { slug: dto.slug } });
      if (taken) throw new ConflictException('Slug already taken');
    }

    const updated = await this.prisma.organization.update({
      where: { id: orgId },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.slug && { slug: dto.slug }),
        ...(dto.contactEmail && { contactEmail: dto.contactEmail }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.country && { country: dto.country }),
        ...(dto.websiteUrl !== undefined && { websiteUrl: dto.websiteUrl }),
        ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
        ...(dto.primaryColor !== undefined && { primaryColor: dto.primaryColor }),
        ...(dto.accentColor !== undefined && { accentColor: dto.accentColor }),
        ...(dto.businessRegNumber !== undefined && { businessRegNumber: dto.businessRegNumber }),
      },
    });

    await this.audit.log(ctx, 'ORG_UPDATED', 'Organization', orgId, before, updated);
    return updated;
  }

  // ── Submit verification docs ──────────────────────────────────────────────────

  async submitVerification(orgId: string, dto: SubmitVerificationDto, userId: string) {
    await this.assertOwnerOrAdmin(orgId, userId);
    const org = await this.findOne(orgId);

    if (org.verificationStatus === 'APPROVED') {
      throw new BadRequestException('Organization is already verified');
    }

    const existing = await this.prisma.orgVerification.findUnique({ where: { organizationId: orgId } });

    const docs = existing
      ? await this.prisma.orgVerification.update({
          where: { organizationId: orgId },
          data: {
            businessRegDocUrl: dto.businessRegDocUrl,
            govIdDocUrl: dto.govIdDocUrl,
            proofOfAddressUrl: dto.proofOfAddressUrl,
            additionalDocUrls: dto.additionalDocUrls ?? [],
            notes: dto.notes ?? '',
            status: 'PENDING',
            reviewedByUserId: null,
            reviewedAt: null,
            reviewNote: null,
          },
        })
      : await this.prisma.orgVerification.create({
          data: {
            organizationId: orgId,
            businessRegDocUrl: dto.businessRegDocUrl,
            govIdDocUrl: dto.govIdDocUrl,
            proofOfAddressUrl: dto.proofOfAddressUrl,
            additionalDocUrls: dto.additionalDocUrls ?? [],
            notes: dto.notes ?? '',
            status: 'PENDING',
          },
        });

    await this.prisma.organization.update({
      where: { id: orgId },
      data: { verificationStatus: 'PENDING' },
    });

    await this.audit.log(
      { adminId: userId },
      'VERIFICATION_SUBMITTED',
      'Organization',
      orgId,
      null,
      { verificationId: docs.id },
    );

    return docs;
  }

  // ── Get verification status ───────────────────────────────────────────────────

  async getVerification(orgId: string) {
    const docs = await this.prisma.orgVerification.findUnique({ where: { organizationId: orgId } });
    if (!docs) return { status: 'NOT_SUBMITTED', docs: null };
    return { status: docs.status, docs };
  }

  // ── Admin: review verification ────────────────────────────────────────────────

  async reviewVerification(orgId: string, dto: ReviewVerificationDto, ctx: AuditContext) {
    const docs = await this.prisma.orgVerification.findUnique({ where: { organizationId: orgId } });
    if (!docs) throw new NotFoundException('No verification submission found');
    if (docs.status !== 'PENDING') throw new BadRequestException('Verification is not in PENDING state');

    const approved = dto.decision === 'APPROVED';

    await this.prisma.$transaction(async (tx) => {
      await tx.orgVerification.update({
        where: { organizationId: orgId },
        data: {
          status: dto.decision,
          reviewedByUserId: ctx.adminId,
          reviewedAt: new Date(),
          reviewNote: dto.reviewNote ?? null,
        },
      });
      await tx.organization.update({
        where: { id: orgId },
        data: {
          verificationStatus: dto.decision,
          status: approved ? 'ACTIVE' : 'PENDING',
        },
      });
    });

    await this.audit.log(
      ctx,
      approved ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
      'Organization',
      orgId,
      { verificationStatus: 'PENDING' },
      { verificationStatus: dto.decision, reviewNote: dto.reviewNote },
    );

    return { message: `Verification ${dto.decision.toLowerCase()}` };
  }

  // ── Admin: list all orgs ──────────────────────────────────────────────────────

  listAll(status?: string) {
    return this.prisma.organization.findMany({
      where: status ? { status: status as never } : undefined,
      include: {
        _count: { select: { members: true, raffles: true } },
        verificationDocs: { select: { status: true, submittedAt: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  // ── Admin: suspend / activate ─────────────────────────────────────────────────

  async suspend(orgId: string, ctx: AuditContext) {
    const org = await this.findOne(orgId);
    if (org.status === 'SUSPENDED') throw new BadRequestException('Already suspended');
    await this.prisma.organization.update({ where: { id: orgId }, data: { status: 'SUSPENDED' } });
    await this.audit.log(ctx, 'ORG_SUSPENDED', 'Organization', orgId, { status: org.status }, { status: 'SUSPENDED' });
    return { message: 'Organization suspended' };
  }

  async activate(orgId: string, ctx: AuditContext) {
    const org = await this.findOne(orgId);
    if (org.verificationStatus !== 'APPROVED') {
      throw new BadRequestException('Cannot activate — organization is not verified');
    }
    await this.prisma.organization.update({ where: { id: orgId }, data: { status: 'ACTIVE' } });
    await this.audit.log(ctx, 'ORG_ACTIVATED', 'Organization', orgId, { status: org.status }, { status: 'ACTIVE' });
    return { message: 'Organization activated' };
  }

  // ── Members ───────────────────────────────────────────────────────────────────

  getMembers(orgId: string) {
    return this.prisma.orgMember.findMany({
      where: { organizationId: orgId },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true, createdAt: true } } },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async addMember(orgId: string, targetUserId: string, role: string, ctx: AuditContext) {
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId: orgId, userId: targetUserId } },
    });
    if (existing) throw new ConflictException('User is already a member');

    const member = await this.prisma.orgMember.create({
      data: { organizationId: orgId, userId: targetUserId, role: role as never, invitedByUserId: ctx.adminId },
    });

    await this.audit.log(ctx, 'ORG_MEMBER_ADDED', 'Organization', orgId, null, { userId: targetUserId, role });
    return member;
  }

  async removeMember(orgId: string, targetUserId: string, ctx: AuditContext) {
    const member = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId: orgId, userId: targetUserId } },
    });
    if (!member) throw new NotFoundException('Member not found');
    if (member.role === 'OWNER') throw new ForbiddenException('Cannot remove the organization owner');

    await this.prisma.orgMember.delete({
      where: { organizationId_userId: { organizationId: orgId, userId: targetUserId } },
    });

    await this.audit.log(ctx, 'ORG_MEMBER_REMOVED', 'Organization', orgId, { role: member.role }, { userId: targetUserId });
    return { message: 'Member removed' };
  }

  // ── Internal helpers ──────────────────────────────────────────────────────────

  async assertOwnerOrAdmin(orgId: string, userId: string) {
    const membership = await this.prisma.orgMember.findUnique({
      where: { organizationId_userId: { organizationId: orgId, userId } },
    });
    // Platform admins bypass this check — they won't have a membership row
    // but their role is checked at the guard level before reaching here
    if (!membership) {
      // Check if user is a platform admin via their global role
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
      const adminRoles = ['ADMIN', 'SUPER_ADMIN', 'COMPLIANCE_ADMIN', 'FINANCE_ADMIN'];
      if (!user || !adminRoles.includes(user.role)) {
        throw new ForbiddenException('You do not have access to this organization');
      }
    }
  }
}
