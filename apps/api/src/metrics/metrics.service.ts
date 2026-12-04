import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  Registry, Counter, Histogram, Gauge,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  readonly registry = new Registry();

  // ── Counters ──────────────────────────────────────────────────────────────────

  readonly paymentsReceived = new Counter({
    name: 'bys_payments_received_total',
    help: 'Total payment webhooks received',
    labelNames: ['provider', 'status'],
    registers: [this.registry],
  });

  readonly duplicateWebhooks = new Counter({
    name: 'bys_duplicate_webhooks_total',
    help: 'Duplicate webhook events detected',
    labelNames: ['provider'],
    registers: [this.registry],
  });

  readonly feeCalculations = new Counter({
    name: 'bys_fee_calculations_total',
    help: 'Platform fee calculations performed',
    labelNames: ['status', 'ticket_type'],
    registers: [this.registry],
  });

  readonly feeCalculationFailures = new Counter({
    name: 'bys_fee_calculation_failures_total',
    help: 'Platform fee calculation failures',
    labelNames: ['reason'],
    registers: [this.registry],
  });

  readonly refundsProcessed = new Counter({
    name: 'bys_refunds_processed_total',
    help: 'Refunds processed',
    labelNames: ['type', 'status'],
    registers: [this.registry],
  });

  readonly settlementsProcessed = new Counter({
    name: 'bys_settlements_processed_total',
    help: 'Settlement payouts processed',
    labelNames: ['status'],
    registers: [this.registry],
  });

  readonly reconciliationMismatches = new Counter({
    name: 'bys_reconciliation_mismatches_total',
    help: 'Gateway reconciliation mismatches detected',
    labelNames: ['provider'],
    registers: [this.registry],
  });

  readonly ledgerImbalances = new Counter({
    name: 'bys_ledger_imbalances_total',
    help: 'Unbalanced ledger transactions detected',
    registers: [this.registry],
  });

  readonly alertsFired = new Counter({
    name: 'bys_alerts_fired_total',
    help: 'Financial alerts fired',
    labelNames: ['type', 'severity'],
    registers: [this.registry],
  });

  readonly jobsProcessed = new Counter({
    name: 'bys_jobs_processed_total',
    help: 'Background jobs processed',
    labelNames: ['queue', 'job', 'status'],
    registers: [this.registry],
  });

  // ── Histograms ────────────────────────────────────────────────────────────────

  readonly paymentProcessingDuration = new Histogram({
    name: 'bys_payment_processing_duration_seconds',
    help: 'Time to process a payment webhook end-to-end',
    labelNames: ['provider'],
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [this.registry],
  });

  readonly jobDuration = new Histogram({
    name: 'bys_job_duration_seconds',
    help: 'Background job execution duration',
    labelNames: ['queue', 'job'],
    buckets: [0.1, 0.5, 1, 5, 10, 30, 60],
    registers: [this.registry],
  });

  // ── Gauges ────────────────────────────────────────────────────────────────────

  readonly pendingOrders = new Gauge({
    name: 'bys_pending_orders',
    help: 'Orders currently in PENDING status',
    registers: [this.registry],
  });

  readonly pendingSettlements = new Gauge({
    name: 'bys_pending_settlements',
    help: 'Settlement requests awaiting approval',
    registers: [this.registry],
  });

  readonly platformRevenueCents = new Gauge({
    name: 'bys_platform_revenue_cents',
    help: 'Total net platform revenue in centavos',
    registers: [this.registry],
  });

  readonly queueDepth = new Gauge({
    name: 'bys_queue_depth',
    help: 'Number of waiting jobs per queue',
    labelNames: ['queue'],
    registers: [this.registry],
  });

  onModuleInit() {
    collectDefaultMetrics({ register: this.registry, prefix: 'bys_node_' });
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}
