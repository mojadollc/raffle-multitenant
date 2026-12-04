-- Phase 8: Financial Calculations and Business Rules
-- Additive migration — no existing data is modified.

-- ─── New enums ────────────────────────────────────────────────────────────────

CREATE TYPE "RefundType" AS ENUM ('FULL', 'PARTIAL');

CREATE TYPE "TicketType" AS ENUM ('PAID', 'FREE_PROMO', 'ADMIN_TEST');

-- ─── Alter refunds table ──────────────────────────────────────────────────────
-- Add refund type and fee reversal snapshot fields.
-- These are immutable once written — they record exactly what was reversed.

ALTER TABLE "refunds"
  ADD COLUMN IF NOT EXISTS "refundType"           "RefundType"  NOT NULL DEFAULT 'FULL',
  ADD COLUMN IF NOT EXISTS "originalFeeCents"     INTEGER       NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "feeReversalCents"     INTEGER       NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "gatewayReversalCents" INTEGER       NOT NULL DEFAULT 0;

-- ─── Alter orders table ───────────────────────────────────────────────────────
-- ticketType determines whether platform fee applies.
-- PAID = normal purchase (fee applies)
-- FREE_PROMO = promotional free ticket (no fee)
-- ADMIN_TEST = admin-created test ticket (no fee)

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "ticketType" "TicketType" NOT NULL DEFAULT 'PAID';

CREATE INDEX IF NOT EXISTS "orders_ticketType_idx" ON "orders"("ticketType");
