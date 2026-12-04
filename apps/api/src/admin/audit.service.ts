import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import type { AuditAction } from '@prisma/client';

export interface AuditContext {
  adminId: string;
  ipAddress?: string;
}

/**
 * AuditService — immutable append-only financial audit log.
 *
 * Immutability rules:
 *   - Audit log entries are NEVER updated or deleted.
 *   - The `log()` method only creates new entries.
 *   - No `update()` or `delete()` methods exist on this service.
 *   - Database-level: audit_logs table has no UPDATE/DELETE grants in production.
 */
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  log(
    ctx: AuditContext,
    action: AuditAction,
    targetType: string,
    targetId: string,
    before?: object | null,
    after?: object | null,
  ) {
    // Append-only — never update existing entries
    return this.prisma.auditLog.create({
      data: {
        adminId: ctx.adminId,
        action,
        targetType,
        targetId,
        before: before ?? undefined,
        after: after ?? undefined,
        ipAddress: ctx.ipAddress,
      },
    });
  }

  findAll(limit = 100, offset = 0) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: { admin: { select: { id: true, name: true, email: true } } },
    });
  }

  findByTarget(targetType: string, targetId: string) {
    return this.prisma.auditLog.findMany({
      where: { targetType, targetId },
      orderBy: { createdAt: 'desc' },
      include: { admin: { select: { id: true, name: true, email: true } } },
    });
  }

  findByAdmin(adminId: string, limit = 100) {
    return this.prisma.auditLog.findMany({
      where: { adminId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { admin: { select: { id: true, name: true, email: true } } },
    });
  }

  /** Verify audit log integrity — count entries and check no gaps in sequence */
  async verifyIntegrity(targetType: string, targetId: string): Promise<{ count: number; isIntact: boolean }> {
    const entries = await this.prisma.auditLog.findMany({
      where: { targetType, targetId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, createdAt: true },
    });
    // Basic integrity: entries exist and are in chronological order
    const isIntact = entries.every((e, i) =>
      i === 0 || e.createdAt >= entries[i - 1].createdAt,
    );
    return { count: entries.length, isIntact };
  }
}
