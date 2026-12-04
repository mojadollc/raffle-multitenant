/**
 * Chart of Accounts — BYS Platform
 *
 * These six accounts are kept strictly separate so that platform revenue
 * is never confused with money belonging to organizers or gateways.
 *
 * Account structure:
 *   PLATFORM_REVENUE        — fees earned by BYS (1% platform fee)
 *   ORGANIZER_PAYABLE       — net proceeds owed to organizers
 *   GATEWAY_CLEARING        — gross funds held at the payment gateway
 *   GATEWAY_EXPENSE         — gateway processing costs (deducted from organizer)
 *   REFUND_LIABILITY        — refunds owed back to customers
 *   SETTLEMENT_RESERVE      — organizer funds locked pending settlement payout
 */

export const ACCOUNTS = {
  /** BYS platform fee revenue — 1% of eligible ticket price */
  PLATFORM_REVENUE:   'PLATFORM_REVENUE',

  /** Net proceeds owed to the organizer after all deductions */
  ORGANIZER_PAYABLE:  'ORGANIZER_PAYABLE',

  /** Gross ticket price held at the payment gateway before settlement */
  GATEWAY_CLEARING:   'GATEWAY_CLEARING',

  /** Gateway processing cost charged to the organizer (e.g. HitPay 3.4% + ₱15) */
  GATEWAY_EXPENSE:    'GATEWAY_EXPENSE',

  /** Refund liability — amount owed back to the customer */
  REFUND_LIABILITY:   'REFUND_LIABILITY',

  /** Settlement reserve — organizer funds locked for an in-progress payout */
  SETTLEMENT_RESERVE: 'SETTLEMENT_RESERVE',
} as const;

export type AccountCode = typeof ACCOUNTS[keyof typeof ACCOUNTS];

/**
 * Ticket types that are exempt from platform fees.
 * Fee is always 0 for these — no ledger fee entries are written.
 */
export type ExemptTicketType = 'FREE_PROMO' | 'ADMIN_TEST';

export const EXEMPT_TICKET_TYPES = new Set<ExemptTicketType>(['FREE_PROMO', 'ADMIN_TEST']);

/**
 * Gateway refund policy per provider.
 *
 * Rules (based on actual provider policies):
 *   hitpay    — gateway fee is NOT refunded (HitPay keeps the processing fee)
 *   stripe    — gateway fee IS refunded on full refund; NOT on partial
 *   paymongo  — gateway fee is NOT refunded
 *   mock      — gateway fee IS fully refunded (test environment)
 *
 * Returns the fraction of the gateway fee that is reversed (0.0 – 1.0).
 */
export function gatewayRefundFraction(
  provider: string,
  refundAmountCents: number,
  originalAmountCents: number,
): number {
  const isFullRefund = refundAmountCents >= originalAmountCents;

  switch (provider.toLowerCase()) {
    case 'hitpay':
    case 'paymongo':
      return 0; // gateway never refunds its fee

    case 'stripe':
      return isFullRefund ? 1 : 0; // stripe refunds fee only on full refund

    case 'mock':
    default:
      return 1; // test environment: always fully reverse
  }
}
