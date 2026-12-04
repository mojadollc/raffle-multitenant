import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { MetricsService } from '../metrics/metrics.service';
import { QUEUES, JOBS } from '../queue/queue.constants';

@Processor(QUEUES.MAINTENANCE)
export class ExpiredReservationProcessor extends WorkerHost {
  private readonly logger = new Logger(ExpiredReservationProcessor.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private metrics: MetricsService,
  ) { super(); }

  async process(job: Job) {
    if (job.name !== JOBS.EXPIRED_RESERVATIONS) return;

    const now = new Date();
    const expired = await this.prisma.slotReservation.findMany({
      where: { state: 'RESERVED', expiresAt: { lt: now } },
      select: { id: true, raffleId: true, slotNumber: true, userId: true },
      take: 500,
    });

    if (!expired.length) return { released: 0 };

    // Batch update in PostgreSQL — authoritative
    await this.prisma.slotReservation.updateMany({
      where: { id: { in: expired.map((r) => r.id) } },
      data: { state: 'EXPIRED', releasedAt: now },
    });

    // Release from Redis grid — best-effort (Redis is NOT authoritative)
    for (const res of expired) {
      try {
        await this.redis.releaseSlot(res.raffleId, res.slotNumber, res.userId);
        await this.redis.publishGridUpdate(res.raffleId, { event: 'RELEASED', slotNumber: res.slotNumber });
      } catch {
        // Redis failure is non-fatal — PostgreSQL state is already correct
      }
    }

    this.logger.log(`Released ${expired.length} expired reservations`);
    return { released: expired.length };
  }
}
