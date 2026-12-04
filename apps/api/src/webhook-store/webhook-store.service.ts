import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

/**
 * WebhookStoreService — PostgreSQL-backed webhook event store.
 *
 * Guarantees:
 *   1. Idempotency  — same providerRef is never processed twice.
 *   2. Audit trail  — every webhook payload is persisted before processing.
 *   3. Replay       — failed webhooks can be replayed from the store.
 *
 * PostgreSQL is authoritative. Redis is NOT used for financial state.
 */
@Injectable()
export class WebhookStoreService {
  private readonly logger = new Logger(WebhookStoreService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Record an incoming webhook before processing.
   * Returns { isDuplicate: true } if this providerRef was already processed.
   */
  async record(
    providerRef: string,
    provider: string,
    event: string,
    payload: object,
  ): Promise<{ id: string; isDuplicate: boolean }> {
    const existing = await this.prisma.webhookEvent.findUnique({
      where: { providerRef },
      select: { id: true, status: true },
    });

    if (existing) {
      this.logger.warn(`Duplicate webhook: providerRef=${providerRef} provider=${provider}`);
      return { id: existing.id, isDuplicate: true };
    }

    const record = await this.prisma.webhookEvent.create({
      data: { providerRef, provider, event, payload, status: 'RECEIVED' },
    });

    return { id: record.id, isDuplicate: false };
  }

  async markProcessed(id: string) {
    return this.prisma.webhookEvent.update({
      where: { id },
      data: { status: 'PROCESSED', processedAt: new Date() },
    });
  }

  async markFailed(id: string, error: string) {
    return this.prisma.webhookEvent.update({
      where: { id },
      data: { status: 'FAILED', error, failedAt: new Date() },
    });
  }

  /** List failed webhooks eligible for replay */
  listFailed(limit = 50) {
    return this.prisma.webhookEvent.findMany({
      where: { status: 'FAILED' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  /** Admin: full audit log */
  listAll(limit = 200, offset = 0) {
    return this.prisma.webhookEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }
}
