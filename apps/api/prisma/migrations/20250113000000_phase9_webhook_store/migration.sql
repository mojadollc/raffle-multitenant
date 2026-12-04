-- Phase 9: Infrastructure & DevOps
-- Adds PostgreSQL-backed webhook event store for audit trail and replay protection.

CREATE TABLE "webhook_events" (
  "id"          TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "providerRef" TEXT        NOT NULL,
  "provider"    TEXT        NOT NULL,
  "event"       TEXT        NOT NULL,
  "payload"     JSONB       NOT NULL DEFAULT '{}',
  "status"      TEXT        NOT NULL DEFAULT 'RECEIVED',
  "error"       TEXT,
  "processedAt" TIMESTAMP(3),
  "failedAt"    TIMESTAMP(3),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- providerRef is the idempotency key — must be globally unique
CREATE UNIQUE INDEX "webhook_events_providerRef_key" ON "webhook_events"("providerRef");
CREATE INDEX "webhook_events_status_idx"    ON "webhook_events"("status");
CREATE INDEX "webhook_events_provider_idx"  ON "webhook_events"("provider");
CREATE INDEX "webhook_events_createdAt_idx" ON "webhook_events"("createdAt");
