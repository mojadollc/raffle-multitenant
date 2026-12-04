import { Injectable, Logger } from '@nestjs/common';
import { MetricsService } from '../metrics/metrics.service';

export type AlertSeverity = 'warning' | 'critical';

export interface Alert {
  type: string;
  severity: AlertSeverity;
  message: string;
  context: Record<string, unknown>;
  firedAt: string;
}

/**
 * AlertsService — structured financial alert dispatcher.
 *
 * Each alert:
 *   1. Logs at the appropriate level (warn / error)
 *   2. Increments the bys_alerts_fired_total Prometheus counter
 *   3. Can be extended to push to PagerDuty / Slack / Sentry
 *
 * Alert types (from Phase 9 spec):
 *   PAYMENT_UNCONFIRMED       — payment received but order not confirmed
 *   DUPLICATE_WEBHOOK         — duplicate webhook detected
 *   FEE_CALCULATION_FAILURE   — platform fee calculation threw
 *   LEDGER_IMBALANCE          — debit ≠ credit in a ledger transaction
 *   RECONCILIATION_MISMATCH   — gateway amount ≠ ledger amount
 *   SETTLEMENT_FAILURE        — settlement payout failed
 *   SUSPICIOUS_ORGANIZER      — unusual organizer activity pattern
 */
@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(private metrics: MetricsService) {}

  fire(type: string, severity: AlertSeverity, message: string, context: Record<string, unknown> = {}) {
    const alert: Alert = { type, severity, message, context, firedAt: new Date().toISOString() };

    if (severity === 'critical') {
      this.logger.error(`[ALERT:${type}] ${message}`, context);
    } else {
      this.logger.warn(`[ALERT:${type}] ${message}`, context);
    }

    this.metrics.alertsFired.inc({ type, severity });
    return alert;
  }

  // ── Named alert methods ───────────────────────────────────────────────────────

  paymentUnconfirmed(orderId: string, providerRef: string, ageMinutes: number) {
    return this.fire(
      'PAYMENT_UNCONFIRMED', 'warning',
      `Payment received but order not confirmed after ${ageMinutes}m`,
      { orderId, providerRef, ageMinutes },
    );
  }

  duplicateWebhook(providerRef: string, provider: string) {
    this.metrics.duplicateWebhooks.inc({ provider });
    return this.fire(
      'DUPLICATE_WEBHOOK', 'warning',
      `Duplicate webhook ignored: ${providerRef}`,
      { providerRef, provider },
    );
  }

  feeCalculationFailure(orderId: string, error: string) {
    this.metrics.feeCalculationFailures.inc({ reason: 'exception' });
    return this.fire(
      'FEE_CALCULATION_FAILURE', 'critical',
      `Platform fee calculation failed for order ${orderId}`,
      { orderId, error },
    );
  }

  ledgerImbalance(transactionRef: string, debitCents: number, creditCents: number) {
    this.metrics.ledgerImbalances.inc();
    return this.fire(
      'LEDGER_IMBALANCE', 'critical',
      `Unbalanced ledger transaction: debit=${debitCents} credit=${creditCents} ref=${transactionRef}`,
      { transactionRef, debitCents, creditCents, discrepancyCents: debitCents - creditCents },
    );
  }

  reconciliationMismatch(orderId: string, provider: string, providerCents: number, ledgerCents: number) {
    this.metrics.reconciliationMismatches.inc({ provider });
    return this.fire(
      'RECONCILIATION_MISMATCH', 'critical',
      `Gateway reconciliation mismatch for order ${orderId}: provider=${providerCents} ledger=${ledgerCents}`,
      { orderId, provider, providerCents, ledgerCents, discrepancyCents: providerCents - ledgerCents },
    );
  }

  settlementFailure(settlementId: string, organizationId: string, error: string) {
    return this.fire(
      'SETTLEMENT_FAILURE', 'critical',
      `Settlement payout failed: ${settlementId}`,
      { settlementId, organizationId, error },
    );
  }

  suspiciousOrganizerActivity(organizationId: string, reason: string, context: Record<string, unknown> = {}) {
    return this.fire(
      'SUSPICIOUS_ORGANIZER', 'warning',
      `Suspicious organizer activity: ${reason}`,
      { organizationId, reason, ...context },
    );
  }
}
