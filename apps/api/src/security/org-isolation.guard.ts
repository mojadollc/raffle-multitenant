import {
  Injectable, CanActivate, ExecutionContext,
  ForbiddenException, NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../common/prisma.service';
import { PLATFORM_ADMIN_ROLES } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import type { AppRole } from '../auth/roles.guard';

/**
 * OrgDataIsolationGuard
 *
 * Enforces organization-level data isolation:
 *   1. Extracts orgId from route param :orgId OR resolves it from the
 *      authenticated user's org membership.
 *   2. Verifies the requesting user belongs to that org OR is a platform admin.
 *   3. Verifies the org is ACTIVE (suspended orgs cannot access financial data).
 *
 * This guard is the enforcement point for the principle:
 *   "An organizer can never see another organizer's data."
 */
@Injectable()
export class OrgDataIsolationGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(private prisma: PrismaService) { super(); }

  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);

    const req  = ctx.switchToHttp().getRequest<{ user: AuthUser; params: Record<string, string> }>();
    const user = req.user;

    // Platform admins bypass isolation — they can see all orgs
    if (PLATFORM_ADMIN_ROLES.includes(user.role as AppRole)) return true;

    const orgId = req.params['orgId'] ?? this.resolveOrgFromMembership(user);
    if (!orgId) throw new ForbiddenException('No organization context');

    // Verify membership
    const membership = user.orgMemberships?.find((m) => m.organizationId === orgId);
    if (!membership) {
      throw new ForbiddenException('Access denied: you are not a member of this organization');
    }

    // Verify org is not suspended
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { status: true },
    });
    if (!org) throw new NotFoundException('Organization not found');
    if (org.status === 'SUSPENDED' || org.status === 'CANCELLED') {
      throw new ForbiddenException(`Organization is ${org.status.toLowerCase()} — access denied`);
    }

    return true;
  }

  private resolveOrgFromMembership(user: AuthUser): string | null {
    return user.orgMemberships?.[0]?.organizationId ?? null;
  }
}
