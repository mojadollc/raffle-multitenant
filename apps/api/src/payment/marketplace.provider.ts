import { Injectable, Logger, NotImplementedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentProvider, ChargeResult, RefundResult, WebhookVerifyResult } from './payment-provider.interface';

/**
 * MarketplacePaymentProvider — STUB ONLY.
 *
 * ⚠️  NOT IMPLEMENTED. This adapter is a placeholder for a future
 *     marketplace/split-payment integration (e.g. Stripe Connect,
 *     PayMongo sub-merchants, or a custom settlement arrangement).
 *
 * This provider MUST NOT be activated until:
 *   1. The payment provider has approved the organizer sub-account model.
 *   2. Legal and regulatory authorisation for the target jurisdiction is confirmed.
 *   3. The commercial settlement agreement is signed.
 *
 * Activation gate: MARKETPLACE_PAYMENTS_ENABLED=true in .env
 * Even when enabled, all methods throw NotImplementedException until
 * a real implementation is provided.
 */
@Injectable()
export class MarketplacePaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(MarketplacePaymentProvider.name);
  private readonly enabled: boolean;

  constructor(private config: ConfigService) {
    this.enabled = this.config.get<string>('MARKETPLACE_PAYMENTS_ENABLED', 'false') === 'true';
    if (this.enabled) {
      this.logger.warn(
        'MarketplacePaymentProvider is enabled but NOT IMPLEMENTED. ' +
        'All payment operations will throw NotImplementedException.',
      );
    }
  }

  async charge(): Promise<ChargeResult> {
    throw new NotImplementedException(
      'Marketplace payment provider is not yet implemented. ' +
      'Awaiting provider approval and legal authorisation.',
    );
  }

  async refund(): Promise<RefundResult> {
    throw new NotImplementedException('Marketplace refund not implemented.');
  }

  verifyWebhook(): WebhookVerifyResult {
    return { valid: false, orderId: '', status: 'FAILED', providerRef: '', amountCents: 0 };
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}
