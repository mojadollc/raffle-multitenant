import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService, AuditContext } from '../admin/audit.service';

export interface SubmitPermitDto {
  raffleId: string;
  permitNumber: string;
  issuingAuthority: string;
  issuedAt: string;
  expiresAt: string;
  documentUrl: string;
  notes?: string;
}

export interface ReviewPermitDto {
  decision: 'APPROVED' | 'REJECTED';
  reviewNote?: string;
}

/**
 * PermitService — raffle permit documentation.
 *
 * Philippine law requires a permit from the Philippine Charity Sweepstakes Office
 * (PCSO) or local government unit (LGU) before conducting a raffle.
 *
 * Gate: a raffle cannot be set to ACTIVE until its permit is APPROVED.
 */
@Injectable()
export class PermitService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ── Submit permit for a raffle ────────────────────────────────────────────────

  async submit(dto: SubmitPermitDto, userId: string) {
    const raffle = await this.prisma.raffle.findUnique({ where: { id: dto.raffleId } });
    if (!raffle) throw new NotFoundException('Raffle not found');

    const existing = await this.prisma.rafflePermit.findFirst({
      where: { raffleId: dto.raffleId, status: { in: ['PENDING', 'APPROVED'] } },
    });
    if (existing) throw new BadRequestException('A permit is already submitted or approved for this raffle');

    const permit = await this.prisma.rafflePermit.create({
      data: {
        raffleId: dto.raffleId,
        organizationId: raffle.organizationId ?? '',
        permitNumber: dto.permitNumber,
        issuingAuthority: dto.issuingAuthority,
        issuedAt: new Date(dto.issuedAt),
        expiresAt: new Date(dto.expiresAt),
        documentUrl: dto.documentUrl,
        notes: dto.notes ?? '',
        status: 'PENDING',
        submittedByUserId: userId,
      },
    });

    await this.audit.log(
      { adminId: userId }, 'RAFFLE_SUBMITTED_FOR_APPROVAL', 'RafflePermit', permit.id,
      null, { raffleId: dto.raffleId, permitNumber: dto.permitNumber },
    );

    return permit;
  }

  // ── Get permit for a raffle ───────────────────────────────────────────────────

  async getForRaffle(raffleId: string) {
    return this.prisma.rafflePermit.findFirst({
      where: { raffleId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Verify permit is valid before activating raffle ───────────────────────────

  async assertPermitValid(raffleId: string): Promise<void> {
    const permit = await this.getForRaffle(raffleId);
    if (!permit || permit.status !== 'APPROVED') {
      throw new ForbiddenException(
        'A valid approved permit is required before this raffle can be activated',
      );
    }
    if (permit.expiresAt < new Date()) {
      throw new ForbiddenException('Raffle permit has expired — please submit a renewed permit');
    }
  }

  // ── Admin: review permit ──────────────────────────────────────────────────────

  async review(permitId: string, dto: ReviewPermitDto, ctx: AuditContext) {
    const permit = await this.prisma.rafflePermit.findUnique({ where: { id: permitId } });
    if (!permit) throw new NotFoundException('Permit not found');
    if (permit.status !== 'PENDING') {
      throw new BadRequestException(`Permit is already ${permit.status}`);
    }

    await this.prisma.rafflePermit.update({
      where: { id: permitId },
      data: {
        status: dto.decision,
        reviewedByUserId: ctx.adminId,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote ?? null,
      },
    });

    await this.audit.log(
      ctx,
      dto.decision === 'APPROVED' ? 'RAFFLE_APPROVED' : 'RAFFLE_REJECTED',
      'RafflePermit', permitId,
      { status: 'PENDING' }, { status: dto.decision },
    );

    return { message: `Permit ${dto.decision.toLowerCase()}` };
  }

  // ── Admin: list pending permits ───────────────────────────────────────────────

  listPending() {
    return this.prisma.rafflePermit.findMany({
      where: { status: 'PENDING' },
      include: {
        raffle: { select: { id: true, title: true, drawDate: true } },
        organization: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
