-- Phase 1: Multi-tenancy Architecture Upgrade
-- All changes are additive and backward-compatible.
-- Existing rows in users, raffles, orders are unaffected.

-- ─── Expand UserRole enum ─────────────────────────────────────────────────────
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ORGANIZER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ORGANIZER_STAFF';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FINANCE_ADMIN';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'COMPLIANCE_ADMIN';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';

-- ─── Expand AuditAction enum ──────────────────────────────────────────────────
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_CREATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_SUSPENDED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_ACTIVATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_MEMBER_ADDED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_MEMBER_REMOVED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORG_MEMBER_ROLE_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'MERCHANT_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'MERCHANT_APPROVED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'MERCHANT_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VERIFICATION_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VERIFICATION_APPROVED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VERIFICATION_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'RAFFLE_SUBMITTED_FOR_APPROVAL';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'RAFFLE_APPROVED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'RAFFLE_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTLEMENT_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTLEMENT_APPROVED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTLEMENT_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SETTLEMENT_PAID';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'FEE_CONFIG_UPDATED';

-- ─── New enums ────────────────────────────────────────────────────────────────
CREATE TYPE "OrgStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED');
CREATE TYPE "OrgMemberRole" AS ENUM ('OWNER', 'ADMIN', 'STAFF', 'FINANCE', 'VIEWER');
CREATE TYPE "VerificationStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "MerchantStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "LedgerEntryType" AS ENUM (
  'TICKET_SALE_GROSS',
  'GATEWAY_FEE_DEBIT',
  'PLATFORM_FEE_DEBIT',
  'ORGANIZER_CREDIT',
  'REFUND_DEBIT',
  'PLATFORM_FEE_REVERSAL',
  'GATEWAY_FEE_REVERSAL',
  'SETTLEMENT_DEBIT'
);
CREATE TYPE "SettlementStatus" AS ENUM (
  'PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED'
);
CREATE TYPE "RaffleApprovalStatus" AS ENUM (
  'NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED'
);

-- ─── organizations ────────────────────────────────────────────────────────────
CREATE TABLE "organizations" (
  "id"                  TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "name"                TEXT NOT NULL,
  "slug"                TEXT NOT NULL,
  "description"         TEXT NOT NULL DEFAULT '',
  "logoUrl"             TEXT,
  "websiteUrl"          TEXT,
  "contactEmail"        TEXT NOT NULL,
  "contactPhone"        TEXT,
  "businessRegNumber"   TEXT,
  "address"             TEXT NOT NULL DEFAULT '',
  "country"             TEXT NOT NULL DEFAULT 'PH',
  "status"              "OrgStatus" NOT NULL DEFAULT 'PENDING',
  "verificationStatus"  "VerificationStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  "merchantStatus"      "MerchantStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  "primaryColor"        TEXT NOT NULL DEFAULT '#6366f1',
  "accentColor"         TEXT NOT NULL DEFAULT '#8b5cf6',
  "customDomain"        TEXT,
  "platformFeeRateBps"  INTEGER,
  "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE UNIQUE INDEX "organizations_customDomain_key" ON "organizations"("customDomain");
CREATE INDEX "organizations_status_idx" ON "organizations"("status");
CREATE INDEX "organizations_slug_idx" ON "organizations"("slug");

-- ─── org_members ──────────────────────────────────────────────────────────────
CREATE TABLE "org_members" (
  "id"              TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"  TEXT NOT NULL,
  "userId"          TEXT NOT NULL,
  "role"            "OrgMemberRole" NOT NULL DEFAULT 'STAFF',
  "invitedByUserId" TEXT,
  "joinedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "org_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "org_members_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE,
  CONSTRAINT "org_members_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "org_members_organizationId_userId_key" ON "org_members"("organizationId", "userId");
CREATE INDEX "org_members_userId_idx" ON "org_members"("userId");

-- ─── merchant_accounts ────────────────────────────────────────────────────────
CREATE TABLE "merchant_accounts" (
  "id"                TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"    TEXT NOT NULL,
  "bankName"          TEXT NOT NULL,
  "accountName"       TEXT NOT NULL,
  "accountNumber"     TEXT NOT NULL,
  "bankBranch"        TEXT NOT NULL DEFAULT '',
  "swiftCode"         TEXT NOT NULL DEFAULT '',
  "gatewayProvider"   TEXT NOT NULL DEFAULT 'hitpay',
  "gatewayAccountId"  TEXT NOT NULL DEFAULT '',
  "status"            "MerchantStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedByUserId"  TEXT,
  "reviewedAt"        TIMESTAMP(3),
  "reviewNote"        TEXT,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "merchant_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "merchant_accounts_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "merchant_accounts_organizationId_key" ON "merchant_accounts"("organizationId");

-- ─── org_verifications ────────────────────────────────────────────────────────
CREATE TABLE "org_verifications" (
  "id"                  TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"      TEXT NOT NULL,
  "businessRegDocUrl"   TEXT NOT NULL DEFAULT '',
  "govIdDocUrl"         TEXT NOT NULL DEFAULT '',
  "proofOfAddressUrl"   TEXT NOT NULL DEFAULT '',
  "additionalDocUrls"   TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "notes"               TEXT NOT NULL DEFAULT '',
  "status"              "VerificationStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedByUserId"    TEXT,
  "reviewedAt"          TIMESTAMP(3),
  "reviewNote"          TEXT,
  "submittedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "org_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "org_verifications_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "org_verifications_organizationId_key" ON "org_verifications"("organizationId");

-- ─── platform_fee_configs ─────────────────────────────────────────────────────
CREATE TABLE "platform_fee_configs" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "rateBps"       INTEGER NOT NULL,
  "minFeeCents"   INTEGER NOT NULL DEFAULT 0,
  "maxFeeCents"   INTEGER,
  "description"   TEXT NOT NULL DEFAULT '',
  "isActive"      BOOLEAN NOT NULL DEFAULT true,
  "setByUserId"   TEXT NOT NULL,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "platform_fee_configs_pkey" PRIMARY KEY ("id")
);

-- Seed the default 1% platform fee (100 basis points)
INSERT INTO "platform_fee_configs" ("rateBps", "description", "setByUserId")
VALUES (100, 'Default Payroo platform fee — 1% of eligible ticket sales', 'system');

-- ─── ledger_entries ───────────────────────────────────────────────────────────
CREATE TABLE "ledger_entries" (
  "id"              TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"  TEXT,
  "orderId"         TEXT,
  "settlementId"    TEXT,
  "type"            "LedgerEntryType" NOT NULL,
  "amountCents"     INTEGER NOT NULL,
  "currency"        TEXT NOT NULL DEFAULT 'PHP',
  "description"     TEXT NOT NULL DEFAULT '',
  "referenceId"     TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ledger_entries_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id")
);
CREATE INDEX "ledger_entries_organizationId_idx" ON "ledger_entries"("organizationId");
CREATE INDEX "ledger_entries_orderId_idx" ON "ledger_entries"("orderId");
CREATE INDEX "ledger_entries_type_idx" ON "ledger_entries"("type");
CREATE INDEX "ledger_entries_createdAt_idx" ON "ledger_entries"("createdAt");

-- ─── settlements ──────────────────────────────────────────────────────────────
CREATE TABLE "settlements" (
  "id"                  TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"      TEXT NOT NULL,
  "requestedByUserId"   TEXT NOT NULL,
  "amountCents"         INTEGER NOT NULL,
  "currency"            TEXT NOT NULL DEFAULT 'PHP',
  "status"              "SettlementStatus" NOT NULL DEFAULT 'PENDING',
  "bankName"            TEXT NOT NULL,
  "accountName"         TEXT NOT NULL,
  "accountNumber"       TEXT NOT NULL,
  "notes"               TEXT NOT NULL DEFAULT '',
  "reviewedByUserId"    TEXT,
  "reviewedAt"          TIMESTAMP(3),
  "reviewNote"          TEXT,
  "paidAt"              TIMESTAMP(3),
  "providerRef"         TEXT,
  "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "settlements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "settlements_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id")
);
CREATE INDEX "settlements_organizationId_idx" ON "settlements"("organizationId");
CREATE INDEX "settlements_status_idx" ON "settlements"("status");

-- ─── settlement_items ─────────────────────────────────────────────────────────
CREATE TABLE "settlement_items" (
  "id"              TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "settlementId"    TEXT NOT NULL,
  "ledgerEntryId"   TEXT NOT NULL,
  "amountCents"     INTEGER NOT NULL,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "settlement_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "settlement_items_settlementId_fkey" FOREIGN KEY ("settlementId")
    REFERENCES "settlements"("id")
);
CREATE INDEX "settlement_items_settlementId_idx" ON "settlement_items"("settlementId");

-- ─── Alter existing tables (additive, nullable) ───────────────────────────────

-- raffles: add organizationId (nullable — existing rows = platform-owned)
ALTER TABLE "raffles"
  ADD COLUMN IF NOT EXISTS "organizationId"   TEXT,
  ADD COLUMN IF NOT EXISTS "approvalStatus"   "RaffleApprovalStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN IF NOT EXISTS "approvalNote"     TEXT NOT NULL DEFAULT '';

ALTER TABLE "raffles"
  ADD CONSTRAINT "raffles_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "organizations"("id");

CREATE INDEX IF NOT EXISTS "raffles_organizationId_idx" ON "raffles"("organizationId");
CREATE INDEX IF NOT EXISTS "raffles_status_idx" ON "raffles"("status");

-- orders: add organizationId, platformFeeCents, organizerNetCents (nullable/default 0)
ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "organizationId"    TEXT,
  ADD COLUMN IF NOT EXISTS "platformFeeCents"  INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "organizerNetCents" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "organizations"("id");

CREATE INDEX IF NOT EXISTS "orders_organizationId_idx" ON "orders"("organizationId");
