import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma.module';
import { RedisModule } from './common/redis.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { RaffleModule } from './raffle/raffle.module';
import { TicketModule } from './ticket/ticket.module';
import { UserModule } from './user/user.module';
import { DrawModule } from './draw/draw.module';
import { NotificationModule } from './notification/notification.module';
import { ReferralModule } from './referral/referral.module';
import { SlotModule } from './slot/slot.module';
import { OrderModule } from './order/order.module';
import { AdminModule } from './admin/admin.module';
import { ArenaModule } from './arena/arena.module';
import { PushModule } from './push/push.module';
import { EventModule } from './event/event.module';
// Phase 2 — Multi-tenant marketplace modules
import { OrganizationModule } from './organization/organization.module';
import { MerchantModule } from './merchant/merchant.module';
import { PlatformFeeModule } from './platform-fee/platform-fee.module';
import { LedgerModule } from './ledger/ledger.module';
import { SettlementModule } from './settlement/settlement.module';
// Phase 3 — Payment infrastructure
import { PaymentModule } from './payment/payment.module';
// Phase 9 — Infrastructure & DevOps
import { MetricsModule } from './metrics/metrics.module';
import { AlertsModule } from './alerts/alerts.module';
import { WebhookStoreModule } from './webhook-store/webhook-store.module';
import { JobsModule } from './jobs/jobs.module';
// Phase 10 — Security & Compliance
import { SecurityModule } from './security/security.module';
import { ComplianceModule } from './compliance/compliance.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    UserModule,
    RaffleModule,
    TicketModule,
    DrawModule,
    NotificationModule,
    ReferralModule,
    SlotModule,
    OrderModule,
    AdminModule,
    ArenaModule,
    PushModule,
    EventModule,
    // Phase 2
    OrganizationModule,
    MerchantModule,
    PlatformFeeModule,
    LedgerModule,
    SettlementModule,
    // Phase 3
    PaymentModule,
    // Phase 9
    MetricsModule,
    AlertsModule,
    WebhookStoreModule,
    JobsModule,
    // Phase 10
    SecurityModule,
    ComplianceModule,
  ],
})
export class AppModule {}
