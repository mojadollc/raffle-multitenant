-- Phase 10: Security and Compliance
-- All changes are additive and backward-compatible.

-- ─── TOTP 2FA secrets ─────────────────────────────────────────────────────────
-- Encrypted at rest via AES-256-GCM (EncryptionService).
-- Never store plaintext TOTP secrets.

CREATE TABLE "totp_secrets" (
  "id"              TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"          TEXT        NOT NULL,
  "encryptedSecret" TEXT        NOT NULL,
  "backupCodesHash" TEXT        NOT NULL,
  "isVerified"      BOOLEAN     NOT NULL DEFAULT false,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "totp_secrets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "totp_secrets_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "totp_secrets_userId_key" ON "totp_secrets"("userId");

-- ─── KYC documents ────────────────────────────────────────────────────────────

CREATE TABLE "kyc_documents" (
  "id"               TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId"   TEXT        NOT NULL,
  "uploadedByUserId" TEXT        NOT NULL,
  "docType"          TEXT        NOT NULL,
  "fileUrl"          TEXT        NOT NULL,
  "status"           TEXT        NOT NULL DEFAULT 'PENDING',
  "expiresAt"        TIMESTAMP(3),
  "notes"            TEXT        NOT NULL DEFAULT '',
  "reviewedByUserId" TEXT,
  "reviewedAt"       TIMESTAMP(3),
  "reviewNote"       TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "kyc_documents_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE INDEX "kyc_documents_organizationId_idx" ON "kyc_documents"("organizationId");
CREATE INDEX "kyc_documents_status_idx"         ON "kyc_documents"("status");
CREATE INDEX "kyc_documents_docType_idx"        ON "kyc_documents"("docType");

-- ─── Raffle permits ───────────────────────────────────────────────────────────

CREATE TABLE "raffle_permits" (
  "id"                TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "raffleId"          TEXT        NOT NULL,
  "organizationId"    TEXT        NOT NULL,
  "permitNumber"      TEXT        NOT NULL,
  "issuingAuthority"  TEXT        NOT NULL,
  "issuedAt"          TIMESTAMP(3) NOT NULL,
  "expiresAt"         TIMESTAMP(3) NOT NULL,
  "documentUrl"       TEXT        NOT NULL,
  "notes"             TEXT        NOT NULL DEFAULT '',
  "status"            TEXT        NOT NULL DEFAULT 'PENDING',
  "submittedByUserId" TEXT        NOT NULL,
  "reviewedByUserId"  TEXT,
  "reviewedAt"        TIMESTAMP(3),
  "reviewNote"        TEXT,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "raffle_permits_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "raffle_permits_raffleId_fkey" FOREIGN KEY ("raffleId")
    REFERENCES "raffles"("id"),
  CONSTRAINT "raffle_permits_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id")
);
CREATE INDEX "raffle_permits_raffleId_idx"       ON "raffle_permits"("raffleId");
CREATE INDEX "raffle_permits_organizationId_idx" ON "raffle_permits"("organizationId");
CREATE INDEX "raffle_permits_status_idx"         ON "raffle_permits"("status");

-- ─── Dispute cases ────────────────────────────────────────────────────────────

CREATE TABLE "dispute_cases" (
  "id"               TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "orderId"          TEXT        NOT NULL,
  "userId"           TEXT        NOT NULL,
  "reason"           TEXT        NOT NULL,
  "description"      TEXT        NOT NULL,
  "evidenceUrls"     TEXT[]      NOT NULL DEFAULT '{}',
  "status"           TEXT        NOT NULL DEFAULT 'OPEN',
  "amountCents"      INTEGER     NOT NULL,
  "refundAmountCents" INTEGER,
  "reviewNote"       TEXT,
  "resolvedByUserId" TEXT,
  "resolvedAt"       TIMESTAMP(3),
  "escalatedAt"      TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "dispute_cases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "dispute_cases_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "orders"("id")
);
CREATE INDEX "dispute_cases_orderId_idx" ON "dispute_cases"("orderId");
CREATE INDEX "dispute_cases_userId_idx"  ON "dispute_cases"("userId");
CREATE INDEX "dispute_cases_status_idx"  ON "dispute_cases"("status");

-- ─── Data retention policies ──────────────────────────────────────────────────

CREATE TABLE "data_retention_policies" (
  "id"             TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "organizationId" TEXT        NOT NULL,
  "retentionDays"  INTEGER     NOT NULL DEFAULT 2555,
  "setByUserId"    TEXT        NOT NULL,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "data_retention_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "data_retention_policies_organizationId_fkey" FOREIGN KEY ("organizationId")
    REFERENCES "organizations"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "data_retention_policies_organizationId_key"
  ON "data_retention_policies"("organizationId");

-- ─── Audit log immutability — revoke UPDATE/DELETE in production ──────────────
-- Run this manually as a superuser after migration in production:
--
--   REVOKE UPDATE, DELETE ON TABLE audit_logs FROM bys;
--
-- This ensures the application user can only INSERT to audit_logs,
-- making the audit trail tamper-evident at the database level.
