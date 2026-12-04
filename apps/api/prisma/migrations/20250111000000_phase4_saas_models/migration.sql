-- Phase 4: SaaS Multi-Tenant Models
-- All changes are additive and backward-compatible.

-- ─── New enums ────────────────────────────────────────────────────────────────

CREATE TYPE "FeeType" AS ENUM ('PERCENTAGE', 'FIXED');

CREATE TYPE "LedgerStatus" AS ENUM ('PENDING', 'POSTED', 'REVERSED');

CREATE TYPE "OrganizationStatus" AS ENUM (
  'REGISTERED', 'PENDING_VERIFICATION', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'
);

CREATE TYPE "ReconciliationStatus" AS ENUM (
  'MATCHED', 'MISMATCH', 'MISSING_LEDGER', 'ORPHANED', 'DUPLICATE_FEE'
);

CREATE TYPE "ComplianceReviewType" AS ENUM (
  'ORGANIZATION_VERIFICATION', 'RAFFLE_APPROVAL', 'MERCHANT_REVIEW', 'SETTLEMENT_REVIEW'
);

CREATE TYPE "ComplianceReviewStatus" AS ENUM (
  'PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'ESCALATED'
);

-- ─── Expand SettlementStatus enum ─────────────────────────────────────────────
ALTER TYPE "SettlementStatus" ADD VALUE IF NOT EXISTS 'REQUESTED';
ALTER TYPE "SettlementStatus" ADD VALUE IF NOT EXISTS 'PROCESSING';
ALTER TYPE "SettlementStatus" ADD VALUE IF NOT EXISTS 'FAILED';

-- ─── Alter platform_fee_configs ───────────────────────────────────────────────
ALTER TABLE "platform_fee_configs"
  ADD COLUMN IF NOT EXISTS "feeType"     "FeeType"      NOT NULL DEFAULT 'PERCENTAGE',
  ADD COLUMN IF NOT EXISTS "percentage"  DECIMAL(7,4)   NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "fixedAmount" DECIMAL(18,2)  NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "platform_fee_configs_isActive_idx" ON "platform_fee_configs"("isActive");

-- ─── Alter ledger_entries ─────────────────────────────────────────────────────
-- Add new double-entry fields; amountCents kept for backward compat
ALTER TABLE "ledger_entries"
  ADD COLUMN IF NOT EXISTS "transactionId" TEXT,
  ADD COLUMN IF NOT EXISTS "accountCode"   TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "debit"         DECIMAL(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "credit"        DECIMAL(18,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "ledger_entries_transactionId_idx" ON "ledger_entries"("transactionId");

-- ─── Alter orders ─────────────────────────────────────────────────────────────
ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "feeConfigId" TEXT;

-- ─── Alter organizations ──────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS "organizations_contactEmail_idx" ON "organizations"("contactEmail");

-- ─── ledger_transactions ──────────────────────────────────────────────────────
CREATE TABLE "ledger_transactions" (
  "id"          TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "reference"   TEXT NOT NULL,
  "type"        TEXT NOT NULL,
  "status"      "LedgerStatus" NOT NULL DEFAULT 'PENDING',
  "description" TEXT NOT NULL DEFAULT '',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ledger_transactions_reference_key" ON "ledger_transactions"("reference");
CREATE INDEX "ledger_transactions_status_idx" ON "ledger_transactions"("status");
CREATE INDEX "ledger_transactions_createdAt_idx" ON "ledger_transactions"("createdAt");

-- Add FK from ledger_entries to ledger_transactions
ALTER TABLE "ledger_entries"
  ADD CONSTRAINT "ledger_entries_transactionId_fkey"
  FOREIGN KEY ("transactionId") REFERENCES "ledger_transactions"("id");

-- ─── wallet_accounts ──────────────────────────────────────────────────────────
CREATE TABLE "wallet_accounts" (
  "id"             TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId" TEXT NOT NULL,
  "currency"       TEXT NOT NULL DEFAULT 'PHP',
  "pendingCents"   INTEGER NOT NULL DEFAULT 0,
  "availableCents" INTEGER NOT NULL DEFAULT 0,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_accounts_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "wallet_accounts_organizationId_key" ON "wallet_accounts"("organizationId");

-- ─── platform_fee_transactions ────────────────────────────────────────────────
CREATE TABLE "platform_fee_transactions" (
  "id"             TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orderId"        TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "eligibleAmount" DECIMAL(18,2) NOT NULL,
  "feeRate"        DECIMAL(7,4)  NOT NULL,
  "feeAmount"      DECIMAL(18,2) NOT NULL,
  "currency"       TEXT NOT NULL DEFAULT 'PHP',
  "status"         TEXT NOT NULL DEFAULT 'POSTED',
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "platform_fee_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_fee_transactions_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "orders"("id"),
  CONSTRAINT "platform_fee_transactions_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id")
);
CREATE UNIQUE INDEX "platform_fee_transactions_orderId_key" ON "platform_fee_transactions"("orderId");
CREATE INDEX "platform_fee_transactions_organizationId_idx" ON "platform_fee_transactions"("organizationId");
CREATE INDEX "platform_fee_transactions_status_idx" ON "platform_fee_transactions"("status");

-- ─── organization_documents ───────────────────────────────────────────────────
CREATE TABLE "organization_documents" (
  "id"               TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"   TEXT NOT NULL,
  "type"             TEXT NOT NULL,
  "label"            TEXT NOT NULL DEFAULT '',
  "fileUrl"          TEXT NOT NULL,
  "uploadedByUserId" TEXT NOT NULL,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "organization_documents_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE INDEX "organization_documents_organizationId_idx" ON "organization_documents"("organizationId");
CREATE INDEX "organization_documents_type_idx" ON "organization_documents"("type");

-- ─── payment_reconciliations ──────────────────────────────────────────────────
CREATE TABLE "payment_reconciliations" (
  "id"               TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orderId"          TEXT NOT NULL,
  "status"           "ReconciliationStatus" NOT NULL,
  "providerAmount"   INTEGER NOT NULL,
  "ledgerAmount"     INTEGER NOT NULL,
  "discrepancyCents" INTEGER NOT NULL DEFAULT 0,
  "notes"            TEXT NOT NULL DEFAULT '',
  "resolvedAt"       TIMESTAMP(3),
  "resolvedByUserId" TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_reconciliations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_reconciliations_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "orders"("id")
);
CREATE UNIQUE INDEX "payment_reconciliations_orderId_key" ON "payment_reconciliations"("orderId");
CREATE INDEX "payment_reconciliations_status_idx" ON "payment_reconciliations"("status");
CREATE INDEX "payment_reconciliations_createdAt_idx" ON "payment_reconciliations"("createdAt");

-- ─── compliance_reviews ───────────────────────────────────────────────────────
CREATE TABLE "compliance_reviews" (
  "id"               TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "type"             "ComplianceReviewType" NOT NULL,
  "status"           "ComplianceReviewStatus" NOT NULL DEFAULT 'PENDING',
  "organizationId"   TEXT,
  "targetType"       TEXT NOT NULL,
  "targetId"         TEXT NOT NULL,
  "assignedToUserId" TEXT,
  "reviewedByUserId" TEXT,
  "notes"            TEXT NOT NULL DEFAULT '',
  "reviewNote"       TEXT NOT NULL DEFAULT '',
  "reviewedAt"       TIMESTAMP(3),
  "dueAt"            TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "compliance_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "compliance_reviews_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id")
);
CREATE INDEX "compliance_reviews_organizationId_idx" ON "compliance_reviews"("organizationId");
CREATE INDEX "compliance_reviews_status_idx" ON "compliance_reviews"("status");
CREATE INDEX "compliance_reviews_type_idx" ON "compliance_reviews"("type");
CREATE INDEX "compliance_reviews_targetType_targetId_idx" ON "compliance_reviews"("targetType", "targetId");

-- ─── settlement_items: add FK to ledger_entries ───────────────────────────────
ALTER TABLE "settlement_items"
  ADD CONSTRAINT "settlement_items_ledgerEntryId_fkey"
  FOREIGN KEY ("ledgerEntryId") REFERENCES "ledger_entries"("id");

CREATE INDEX IF NOT EXISTS "settlement_items_ledgerEntryId_idx" ON "settlement_items"("ledgerEntryId");

-- ─── orders: add FK to platform_fee_configs ───────────────────────────────────
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_feeConfigId_fkey"
  FOREIGN KEY ("feeConfigId") REFERENCES "platform_fee_configs"("id");
