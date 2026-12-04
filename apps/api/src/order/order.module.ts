import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OrderService } from './order.service';
import { OrderController } from './order.controller';
import { PrismaModule } from '../common/prisma.module';
import { RedisModule } from '../common/redis.module';
import { NotificationModule } from '../notification/notification.module';
import { AdminModule } from '../admin/admin.module';
import { PaymentModule } from '../payment/payment.module';
import { EmailService } from '../common/email.service';
import { PlatformFeeModule } from '../platform-fee/platform-fee.module';
import { LedgerModule } from '../ledger/ledger.module';

@Module({
  imports: [
    ScheduleModule.forRoot(), ConfigModule, PrismaModule, RedisModule,
    NotificationModule, AdminModule, PaymentModule, PlatformFeeModule, LedgerModule,
  ],
  controllers: [OrderController],
  providers: [OrderService, EmailService],
  exports: [OrderService],
})
export class OrderModule {}
