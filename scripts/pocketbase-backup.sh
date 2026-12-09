#!/usr/bin/env bash
set -euo pipefail

# Run on the PocketBase host. Uses PocketBase's built-in backup command.
# Keep backups outside pb_data and off-host; never commit backup archives.
PB_BIN="${PB_BIN:-./pocketbase}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

"$PB_BIN" backup --dir "$BACKUP_DIR"

# Retain the newest 14 local archives. Configure encrypted off-site replication separately.
find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.zip' -printf '%T@ %p\n' |
  sort -nr | awk 'NR>14 { $1=""; sub(/^ /,""); print }' |
  while IFS= read -r old; do rm -f -- "$old"; done

echo "PocketBase backup completed. Copy the archive to encrypted off-site storage."
