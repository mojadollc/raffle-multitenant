import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../admin/audit.service';

/**
 * DataRetentionService — customer privacy and data retention controls.
 *
 * Retention rules (configurable per org, defaults apply):
 *   - Personal data (name, email, phone): 7 years after last activity (regulatory)
 *   - Payment data: 7 years (BSP / BIR requirement)
 *   - Audit logs: permanent (immutable, never deleted)
 *   - Webhook events: 90 days
 *   - Slot reservations (expired): 30 days
 *   - Notifications: 90 days
 *
 * Right to erasure: anonymizes PII while preserving financial records.
 * Financial records (orders, ledger, settlements) are NEVER deleted.
 */
@Injectable()
export class DataRetentionService {
  private readonly logger = new Logger(DataRetentionService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ── Right to erasure (GDPR / Data Privacy Act) ────────────────────────────────
  // Anonymizes PII. Financial records are retained for regulatory compliance.

  async anonymizeUser(userId: string, requestedByAdminId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const anonymizedEmail = `deleted-${userId.slice(0, 8)}@anonymized.bys`;
    const anonymizedName  = `Deleted User ${userId.slice(0, 8)}`;

    await this.prisma.$transaction([
      // Anonymize PII — preserve ID for FK integrity
      this.prisma.user.update({
        where: { id: userId },
        data: {
          email:    anonymizedEmail,
          name:     anonymizedName,
          phone:    null,
          avatarUrl: null,
          passwordHash: 'ANONYMIZED',
          twoFactorSecret: null,
        },
      }),
      // Revoke all sessions
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      // Delete notifications (not financial records)
      this.prisma.notification.deleteMany({ where: { userId } }),
    ]);

    await this.audit.log(
      { adminId: requestedByAdminId },
      'USER_BANNED', // closest existing action — extend AuditAction enum for GDPR_ERASURE
      'User', userId,
      { email: user.email, name: user.name },
      { email: anonymizedEmail, name: anonymizedName, reason: 'GDPR erasure request' },
    );

    this.logger.log(`User ${userId} anonymized per erasure request`);
  }

  // ── Purge expired webhook events ──────────────────────────────────────────────

  async purgeExpiredWebhooks(retentionDays = 90): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 86400 * 1000);
    const result = await this.prisma.webhookEvent.deleteMany({
      where: { createdAt: { lt: cutoff }, status: 'PROCESSED' },
    });
    if (result.count > 0) {
      this.logger.log(`Purged ${result.count} processed webhook events older than ${retentionDays} days`);
    }
    return result.count;
  }

  // ── Purge expired slot reservations ──────────────────────────────────────────

  async purgeExpiredReservations(retentionDays = 30): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 86400 * 1000);
    const result = await this.prisma.slotReservation.deleteMany({
      where: { state: 'EXPIRED', releasedAt: { lt: cutoff } },
    });
    if (result.count > 0) {
      this.logger.log(`Purged ${result.count} expired reservations older than ${retentionDays} days`);
    }
    return result.count;
  }

  // ── Purge old notifications ───────────────────────────────────────────────────

  async purgeOldNotifications(retentionDays = 90): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 86400 * 1000);
    const result = await this.prisma.notification.deleteMany({
      where: { isRead: true, createdAt: { lt: cutoff } },
    });
    if (result.count > 0) {
      this.logger.log(`Purged ${result.count} read notifications older than ${retentionDays} days`);
    }
    return result.count;
  }

  // ── Get retention policy for an org ──────────────────────────────────────────

  async getPolicy(organizationId: string) {
    return this.prisma.dataRetentionPolicy.findUnique({ where: { organizationId } });
  }

  // ── Set retention policy ──────────────────────────────────────────────────────

  async setPolicy(
    organizationId: string,
    retentionDays: number,
    adminId: string,
  ) {
    const policy = await this.prisma.dataRetentionPolicy.upsert({
      where: { organizationId },
      create: { organizationId, retentionDays, setByUserId: adminId },
      update: { retentionDays, setByUserId: adminId, updatedAt: new Date() },
    });
    await this.audit.log(
      { adminId },
      'ORG_UPDATED', 'DataRetentionPolicy', organizationId,
      null, { retentionDays },
    );
    return policy;
  }
}
