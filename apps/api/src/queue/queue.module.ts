import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QUEUES } from './queue.constants';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        connection: {
          host:     config.get<string>('QUEUE_REDIS_HOST', config.get<string>('REDIS_HOST', 'localhost')),
          port:     config.get<number>('QUEUE_REDIS_PORT', 6379),
          password: config.get<string>('QUEUE_REDIS_PASSWORD', config.get<string>('REDIS_PASSWORD', '')),
          db:       config.get<number>('QUEUE_REDIS_DB', 1), // DB 1 — separate from slot reservation DB 0
        },
        defaultJobOptions: {
          attempts:    3,
          backoff:     { type: 'exponential', delay: 5000 },
          removeOnComplete: { count: 1000 },
          removeOnFail:     { count: 5000 },
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue(
      { name: QUEUES.FINANCIAL },
      { name: QUEUES.SETTLEMENT },
      { name: QUEUES.RECONCILE },
      { name: QUEUES.MAINTENANCE },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
