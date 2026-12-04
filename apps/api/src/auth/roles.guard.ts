import {
  Injectable, CanActivate, ExecutionContext,
  ForbiddenException, SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

// ── Role constants ────────────────────────────────────────────────────────────

export const ALL_ROLES = [
  'USER',
  'ORGANIZER',
  'ORGANIZER_STAFF',
  'ADMIN',
  'FINANCE_ADMIN',
  'COMPLIANCE_ADMIN',
  'SUPER_ADMIN',
] as const;

export type AppRole = (typeof ALL_ROLES)[number];

/** Roles that have platform-wide admin access */
export const PLATFORM_ADMIN_ROLES: AppRole[] = [
  'ADMIN',
  'FINANCE_ADMIN',
  'COMPLIANCE_ADMIN',
  'SUPER_ADMIN',
];

/** Roles that can manage organizer operations */
export const ORGANIZER_ROLES: AppRole[] = ['ORGANIZER', 'ORGANIZER_STAFF'];

// ── Metadata decorators ───────────────────────────────────────────────────────

export const ROLES_KEY = 'roles';
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);

// ── Guards ────────────────────────────────────────────────────────────────────

/**
 * JwtAuthGuard — requires a valid JWT. No role check.
 * Use this when you only need authentication, not authorization.
 */
@Injectable()
export class JwtRequiredGuard extends AuthGuard('jwt') {}

/**
 * AdminGuard — backward-compatible. Allows ADMIN and SUPER_ADMIN.
 * Existing controllers using @UseGuards(AdminGuard) continue to work.
 */
@Injectable()
export class AdminGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (!user || !(['ADMIN', 'SUPER_ADMIN'] as AppRole[]).includes(user.role)) {
      throw new ForbiddenException('Admin access required');
    }
    return true;
  }
}

/**
 * SuperAdminGuard — SUPER_ADMIN only.
 */
@Injectable()
export class SuperAdminGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (user?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Super admin access required');
    }
    return true;
  }
}

/**
 * FinanceAdminGuard — FINANCE_ADMIN and SUPER_ADMIN.
 */
@Injectable()
export class FinanceAdminGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (!user || !(['FINANCE_ADMIN', 'SUPER_ADMIN'] as AppRole[]).includes(user.role)) {
      throw new ForbiddenException('Finance admin access required');
    }
    return true;
  }
}

/**
 * ComplianceAdminGuard — COMPLIANCE_ADMIN and SUPER_ADMIN.
 */
@Injectable()
export class ComplianceAdminGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (!user || !(['COMPLIANCE_ADMIN', 'SUPER_ADMIN'] as AppRole[]).includes(user.role)) {
      throw new ForbiddenException('Compliance admin access required');
    }
    return true;
  }
}

/**
 * PlatformAdminGuard — any platform-level admin role.
 * Allows: ADMIN, FINANCE_ADMIN, COMPLIANCE_ADMIN, SUPER_ADMIN.
 */
@Injectable()
export class PlatformAdminGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (!user || !PLATFORM_ADMIN_ROLES.includes(user.role)) {
      throw new ForbiddenException('Platform admin access required');
    }
    return true;
  }
}

/**
 * OrgGuard — allows ORGANIZER and ORGANIZER_STAFF (plus platform admins).
 * Does NOT check org-level membership — use OrgMemberGuard for that.
 */
@Injectable()
export class OrgGuard extends AuthGuard('jwt') implements CanActivate {
  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    const allowed: AppRole[] = [...ORGANIZER_ROLES, ...PLATFORM_ADMIN_ROLES];
    if (!user || !allowed.includes(user.role)) {
      throw new ForbiddenException('Organizer access required');
    }
    return true;
  }
}

/**
 * RolesGuard — generic guard driven by @Roles() decorator.
 * Requires a valid JWT AND the user's role must be in the @Roles() list.
 */
@Injectable()
export class RolesGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(private reflector: Reflector) { super(); }

  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    await super.canActivate(ctx);
    const required = this.reflector.getAllAndOverride<AppRole[]>(ROLES_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest().user as { role: AppRole } | undefined;
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException('Insufficient role');
    }
    return true;
  }
}
