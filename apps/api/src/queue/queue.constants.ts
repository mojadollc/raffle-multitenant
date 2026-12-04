/** All BullMQ queue names — import from here, never hardcode strings */
export const QUEUES = {
  FINANCIAL:   'financial',
  SETTLEMENT:  'settlement',
  RECONCILE:   'reconciliation',
  MAINTENANCE: 'maintenance',
} as const;

/** Job names within each queue */
export const JOBS = {
  // financial queue
  PAYMENT_WEBHOOK:        'payment-webhook-processing',
  PLATFORM_FEE_CALC:      'platform-fee-calculation',
  ORGANIZER_BALANCE:      'organizer-balance-update',
  REFUND_PROCESSING:      'refund-processing',

  // settlement queue
  SETTLEMENT_PROCESSING:  'settlement-processing',

  // reconciliation queue
  GATEWAY_RECONCILE:      'gateway-reconciliation',
  DAILY_REPORT:           'daily-financial-report',

  // maintenance queue
  EXPIRED_RESERVATIONS:   'expired-reservation-cleanup',
} as const;

export type QueueName = typeof QUEUES[keyof typeof QUEUES];
export type JobName   = typeof JOBS[keyof typeof JOBS];
