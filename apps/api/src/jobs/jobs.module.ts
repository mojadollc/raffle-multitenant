import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaModule } from '../common/prisma.module';
import { RedisModule } from '../common/redis.module';
import { QueueModule } from '../queue/queue.module';
import { MetricsModule } from '../metrics/metrics.module';
import { AlertsModule } from '../alerts/alerts.module';
import { WebhookStoreModule } from '../webhook-store/webhook-store.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformFeeModule } from '../platform-fee/platform-fee.module';
import { LedgerModule } from '../ledger/ledger.module';
import { QUEUES, JOBS } from '../queue/queue.constants';

import { PaymentWebhookProcessor } from './payment-webhook.processor';
import { SettlementProcessor } from './settlement.processor';
import { RefundProcessor } from './refund.processor';
import { ReconciliationProcessor } from './reconciliation.processor';
import { OrgBalanceProcessor } from './org-balance.processor';
import { PlatformFeeCalcProcessor } from './platform-fee-calc.processor';
import { ExpiredReservationProcessor } from './expired-reservation.processor';
import { DailyReportProcessor } from './daily-report.processor';

@Module({
  imports: [
    PrismaModule, RedisModule, QueueModule, MetricsModule, AlertsModule,
    WebhookStoreModule, NotificationModule, PlatformFeeModule, LedgerModule,
  ],
  providers: [
    PaymentWebhookProcessor,
    SettlementProcessor,
    RefundProcessor,
    ReconciliationProcessor,
    OrgBalanceProcessor,
    PlatformFeeCalcProcessor,
    ExpiredReservationProcessor,
    DailyReportProcessor,
  ],
  exports: [QueueModule],
})
export class JobsModule implements OnModuleInit {
  private readonly logger = new Logger(JobsModule.name);

  constructor(
    @InjectQueue(QUEUES.MAINTENANCE)  private maintenanceQueue: Queue,
    @InjectQueue(QUEUES.RECONCILE)    private reconcileQueue: Queue,
  ) {}

  async onModuleInit() {
    // Recurring jobs — use upsert pattern so restarts don't create duplicates
    await this.maintenanceQueue.upsertJobScheduler(
      JOBS.EXPIRED_RESERVATIONS,
      { every: 60_000 },           // every 1 minute
      { name: JOBS.EXPIRED_RESERVATIONS, data: {} },
    );

    await this.reconcileQueue.upsertJobScheduler(
      JOBS.DAILY_REPORT,
      { pattern: '0 1 * * *' },    // 01:00 UTC daily
      { name: JOBS.DAILY_REPORT, data: {} },
    );

    await this.reconcileQueue.upsertJobScheduler(
      JOBS.GATEWAY_RECONCILE,
      { pattern: '0 */6 * * *' },  // every 6 hours
      {
        name: JOBS.GATEWAY_RECONCILE,
        data: {
          provider: 'all',
          fromDate: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
          toDate:   new Date().toISOString(),
        },
      },
    );

    this.logger.log('Recurring job schedulers registered');
  }
}
