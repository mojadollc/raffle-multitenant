import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { MockPaymentProvider } from './mock-payment.provider';
import { HitPayProvider } from './hitpay.provider';
import { MarketplacePaymentProvider } from './marketplace.provider';
import { PAYMENT_PROVIDER } from './payment-provider.interface';
import { ReconciliationService } from './reconciliation/reconciliation.service';
import { PaymentController } from './payment.controller';
import { PrismaModule } from '../common/prisma.module';
import { RedisModule } from '../common/redis.module';
import { AuthModule } from '../auth/auth.module';

/**
 * PaymentModule — provider adapter architecture.
 *
 * Provider selection via PAYMENT_PROVIDER env var:
 *   mock        → MockPaymentProvider (default, dev/test)
 *   hitpay      → HitPayProvider (production PH)
 *   marketplace → MarketplacePaymentProvider (STUB — not implemented)
 *
 * The PAYMENT_PROVIDER token is exported so OrderModule can inject it.
 */
@Module({
  imports: [ConfigModule, PrismaModule, RedisModule, AuthModule, ScheduleModule.forRoot()],
  controllers: [PaymentController],
  providers: [
    MockPaymentProvider,
    HitPayProvider,
    MarketplacePaymentProvider,
    ReconciliationService,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (
        config: ConfigService,
        mock: MockPaymentProvider,
        hitpay: HitPayProvider,
        marketplace: MarketplacePaymentProvider,
      ) => {
        const provider = config.get<string>('PAYMENT_PROVIDER', 'mock');
        switch (provider) {
          case 'hitpay':      return hitpay;
          case 'marketplace': return marketplace;
          default:            return mock;
        }
      },
      inject: [ConfigService, MockPaymentProvider, HitPayProvider, MarketplacePaymentProvider],
    },
  ],
  exports: [PAYMENT_PROVIDER, ReconciliationService, MockPaymentProvider, HitPayProvider, MarketplacePaymentProvider],
})
export class PaymentModule {}
