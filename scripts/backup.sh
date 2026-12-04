#!/usr/bin/env bash
# backup.sh — PostgreSQL backup with integrity verification
# Schedule via cron: 0 2 * * * /opt/bys/scripts/backup.sh >> /var/log/bys-backup.log 2>&1
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="bys_backup_${TIMESTAMP}.sql.gz"
CHECKSUM_FILE="bys_backup_${TIMESTAMP}.sha256"
S3_BUCKET="${S3_BACKUP_BUCKET:-s3://bys-backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
COMPOSE_FILE="/opt/bys/docker-compose.prod.yml"
TMP_DIR="/tmp/bys-backup-$$"

log() { echo "[$(date -u +%FT%TZ)] $*"; }

mkdir -p "$TMP_DIR"
trap 'rm -rf "$TMP_DIR"' EXIT

log "Starting backup: ${BACKUP_FILE}"

# ── 1. Dump and compress ──────────────────────────────────────────────────────
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "${POSTGRES_USER}" --format=custom "${POSTGRES_DB}" \
  | gzip > "${TMP_DIR}/${BACKUP_FILE}"

# ── 2. Verify dump is non-empty and readable ──────────────────────────────────
DUMP_SIZE=$(stat -c%s "${TMP_DIR}/${BACKUP_FILE}" 2>/dev/null || stat -f%z "${TMP_DIR}/${BACKUP_FILE}")
if [[ "$DUMP_SIZE" -lt 1024 ]]; then
  log "ERROR: Backup file is suspiciously small (${DUMP_SIZE} bytes) — aborting upload"
  exit 1
fi

# Verify the dump can be listed (catches corrupt gzip)
if ! gunzip -t "${TMP_DIR}/${BACKUP_FILE}" 2>/dev/null; then
  log "ERROR: Backup file failed integrity check — aborting upload"
  exit 1
fi

# ── 3. Generate SHA-256 checksum ──────────────────────────────────────────────
sha256sum "${TMP_DIR}/${BACKUP_FILE}" > "${TMP_DIR}/${CHECKSUM_FILE}"
log "Checksum: $(cat "${TMP_DIR}/${CHECKSUM_FILE}")"

# ── 4. Upload to S3/R2 ────────────────────────────────────────────────────────
aws s3 cp "${TMP_DIR}/${BACKUP_FILE}" "${S3_BUCKET}/postgres/${BACKUP_FILE}" \
  --storage-class STANDARD_IA \
  --sse AES256

aws s3 cp "${TMP_DIR}/${CHECKSUM_FILE}" "${S3_BUCKET}/postgres/${CHECKSUM_FILE}"

log "Uploaded: ${BACKUP_FILE} (${DUMP_SIZE} bytes)"

# ── 5. Prune old backups beyond retention window ──────────────────────────────
aws s3 ls "${S3_BUCKET}/postgres/" \
  | awk '{print $4}' \
  | grep '\.sql\.gz$' \
  | while read -r key; do
      file_date=$(echo "$key" | grep -oP '\d{8}' | head -1)
      if [[ -n "$file_date" ]]; then
        cutoff=$(date -d "-${RETENTION_DAYS} days" +%Y%m%d 2>/dev/null || date -v-"${RETENTION_DAYS}"d +%Y%m%d)
        if [[ "$file_date" < "$cutoff" ]]; then
          aws s3 rm "${S3_BUCKET}/postgres/${key}"
          aws s3 rm "${S3_BUCKET}/postgres/${key%.sql.gz}.sha256" 2>/dev/null || true
          log "Pruned: ${key}"
        fi
      fi
    done

# ── 6. Record backup completion in PostgreSQL ─────────────────────────────────
# This lets the daily report job verify backups are running
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "${POSTGRES_USER}" "${POSTGRES_DB}" \
  -c "INSERT INTO backup_log (filename, size_bytes, completed_at) VALUES ('${BACKUP_FILE}', ${DUMP_SIZE}, NOW()) ON CONFLICT DO NOTHING;" \
  2>/dev/null || log "WARN: Could not record backup in backup_log (table may not exist yet)"

log "Backup complete: ${BACKUP_FILE}"
