#!/usr/bin/env bash
set -euo pipefail

# Consistent full backup of pb_data, including uploaded files.
# The PocketBase service is stopped during the copy; run with sudo/root.
PB_DATA_DIR="${PB_DATA_DIR:-./pb_data}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
SERVICE_NAME="${SERVICE_NAME:-pocketbase}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
ARCHIVE="$BACKUP_DIR/fixkaro-pocketbase-$STAMP.tar.gz"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
if [[ ! -d "$PB_DATA_DIR" ]]; then
  echo "PocketBase data directory not found: $PB_DATA_DIR" >&2
  exit 1
fi
if ! command -v systemctl >/dev/null 2>&1; then
  echo "systemctl not found. Stop PocketBase manually and archive pb_data while stopped." >&2
  exit 1
fi

was_active=0
if systemctl is-active --quiet "$SERVICE_NAME"; then
  was_active=1
  systemctl stop "$SERVICE_NAME"
fi
restart_service() {
  if [[ "$was_active" -eq 1 ]]; then systemctl start "$SERVICE_NAME"; fi
}
trap restart_service EXIT

tar -czf "$ARCHIVE" -C "$(dirname "$PB_DATA_DIR")" "$(basename "$PB_DATA_DIR")"
sha256sum "$ARCHIVE" > "$ARCHIVE.sha256"
chmod 600 "$ARCHIVE" "$ARCHIVE.sha256"

# Keep 14 local archives; off-site encrypted replication is configured separately.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'fixkaro-pocketbase-*.tar.gz' -printf '%T@ %p\n' |
  sort -nr | awk 'NR>14 { $1=""; sub(/^ /,""); print }' |
  while IFS= read -r expired; do rm -f -- "$expired" "$expired.sha256"; done

echo "Backup created: $ARCHIVE"
