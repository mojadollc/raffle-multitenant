/**
 * PaymentProvider — adapter interface.
 *
 * All real provider integrations (HitPay, Stripe, etc.) MUST implement this
 * interface. No real provider may be activated without written approval from
 * the provider and applicable legal/regulatory authorisation for chance-based
 * commerce in the target jurisdiction.
 *
 * Phase 5 ships ONLY the MockPaymentProvider (simulated transactions).
 */
export interface ChargeResult {
  providerRef: string;
  status: 'SUCCEEDED' | 'FAILED';
  failureReason?: string;
}

export interface RefundResult {
  providerRef: string;
  status: 'SUCCEEDED' | 'FAILED';
  failureReason?: string;
}

export interface WebhookVerifyResult {
  valid: boolean;
  orderId: string;
  status: 'SUCCEEDED' | 'FAILED';
  providerRef: string;
  amountCents: number;
}

export interface PaymentProvider {
  /** Initiate a charge. Returns immediately with a result (mock) or async ref (real). */
  charge(orderId: string, amountCents: number, currency: string, idempotencyKey: string, email?: string, customerName?: string): Promise<ChargeResult>;

  /** Issue a refund against a prior charge. */
  refund(providerRef: string, amountCents: number, reason: string): Promise<RefundResult>;

  /** Verify and parse an inbound webhook payload. */
  verifyWebhook(rawBody: string, signature: string): WebhookVerifyResult;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

/**
 * PaymentBreakdown — economic allocation per order.
 * Stored on the Order record and returned by GET /payments/:id/breakdown.
 * Uses integer centavos — never floating-point.
 */
export interface PaymentBreakdown {
  ticketSubtotalCents: number;
  platformFeeRateBps: number;
  platformFeeCents: number;
  gatewayFeeCents: number;
  refundedCents: number;
  organizerNetCents: number;
  grandTotalCents: number;
  currency: 'PHP';
}
