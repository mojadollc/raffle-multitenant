import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import type { AppRole } from './roles.guard';

export interface JwtPayload {
  sub: string;
  email: string;
  role: AppRole;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  isEmailVerified: boolean;
  /** Org memberships — populated from DB on every request */
  orgMemberships: Array<{
    organizationId: string;
    role: string;
  }>;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'bys-dev-secret-change-in-prod'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isEmailVerified: true,
        orgMemberships: {
          select: { organizationId: true, role: true },
        },
      },
    });
    if (!user) throw new UnauthorizedException();
    return user as AuthUser;
  }
}
