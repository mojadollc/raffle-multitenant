import {
  Injectable, CanActivate, ExecutionContext,
  ForbiddenException, NotFoundException, SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { AuthUser } from './jwt.strategy';
import type { AppRole } from './roles.guard';
import { PLATFORM_ADMIN_ROLES } from './roles.guard';

export type OrgMemberRole = 'OWNER' | 'ADMIN' | 'STAFF' | 'FINANCE' | 'VIEWER';

/** Ordered from least to most privileged */
const ORG_ROLE_RANK: Record<OrgMemberRole, number> = {
  VIEWER: 0,
  STAFF: 1,
  FINANCE: 2,
  ADMIN: 3,
  OWNER: 4,
};

export const ORG_MIN_ROLE_KEY = 'orgMinRole';

/**
 * Decorator to set the minimum org-level role required.
 * Usage: @OrgMinRole('ADMIN')
 */
export const OrgMinRole = (role: OrgMemberRole) =>
  SetMetadata(ORG_MIN_ROLE_KEY, role);

/**
 * OrgMemberGuard
 *
 * Requires:
 * 1. Valid JWT (via AuthGuard)
 * 2. Route param :orgId must exist
 * 3. Authenticated user must be a member of that org
 *    OR have a platform admin role (ADMIN, FINANCE_ADMIN, COMPLIANCE_ADMIN, SUPER_ADMIN)
 *
 * Optionally enforces a minimum org-level role via @OrgMinRole() decorator.
 * Platform admins bypass the org membership check entirely.
 */
@Injectable()
export class OrgMemberGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(private reflector: Reflector) { super(); }

  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);

    const request = ctx.switchToHttp().getRequest<{
      user: AuthUser;
      params: Record<string, string>;
    }>();

    const user = request.user;
    const orgId = request.params['orgId'];

    if (!orgId) throw new NotFoundException('Organization ID not found in route');

    // Platform admins bypass org membership check
    if (PLATFORM_ADMIN_ROLES.includes(user.role as AppRole)) return true;

    const membership = user.orgMemberships?.find(
      (m) => m.organizationId === orgId,
    );

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    // Check minimum org role if specified
    const minRole = this.reflector.getAllAndOverride<OrgMemberRole>(
      ORG_MIN_ROLE_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );

    if (minRole) {
      const userRank = ORG_ROLE_RANK[membership.role as OrgMemberRole] ?? -1;
      const requiredRank = ORG_ROLE_RANK[minRole];
      if (userRank < requiredRank) {
        throw new ForbiddenException(
          `Requires org role ${minRole} or higher`,
        );
      }
    }

    return true;
  }
}
