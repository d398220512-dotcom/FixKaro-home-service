#!/usr/bin/env bash
# FixKaro booking email alert installer. Run as root on the PocketBase server:  bash install.sh owner@example.com
# Tests on a copy of the database, backs up, then installs. Keeps going if the terminal closes; output is also in $LOG.
set -euo pipefail
trap '' HUP
LOG=/root/fixkaro-booking-alert.log
exec > >(tee "$LOG") 2>&1
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
P=/opt/fixkaro-pocketbase; EXE=$P/pocketbase; DATA=$P/pb_data; HOOKS=$P/pb_hooks; MIGS=$P/pb_migrations; UNIT=fixkaro-pocketbase.service
MIG=1798840000_fixkaro_booking_alert.js; HOOK=fixkaro_booking_alert.pb.js; CONF=$P/fixkaro_alert.json; PORT=18091
stop() { echo; echo "STOPPED: $*"; echo "Live site par kuch nahi badla gaya."; sleep 1; exit 1; }
TO="${1:-}"
[[ "$TO" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || stop "alert ka email likhein: bash install.sh owner@example.com"
[ "$(id -u)" = 0 ] || stop "root user se chalayein"
[ -x "$EXE" ] && [ -f "$DATA/data.db" ] && systemctl is-active -q "$UNIT" || stop "PocketBase not found or not running in $P"
if [ -e "$HOOKS/$HOOK" ]; then echo "ALREADY INSTALLED. Booking alert pehle se laga hai."; sleep 1; exit 0; fi
[ -e "$HOOKS/fixkaro_booking_v1.pb.js" ] || stop "booking v1 is not installed"

copy_db() {
  python3 - "$DATA" "$1" <<'PY'
import os, sqlite3, sys
for n in ("data.db", "auxiliary.db"):
    s = os.path.join(sys.argv[1], n)
    if os.path.exists(s):
        a, b = sqlite3.connect(f"file:{s}?mode=ro", uri=True), sqlite3.connect(os.path.join(sys.argv[2], n)); a.backup(b); b.close(); a.close()
PY
}

echo "1/3 Testing on a copy of the database..."
umask 077
T=$(mktemp -d /root/fixkaro-test.XXXXXX); TPID=""
cleanup() { [ -z "$TPID" ] || kill "$TPID" 2>/dev/null || true; rm -rf "/root/fixkaro-test.${T##*.}"; }
trap cleanup EXIT
mkdir "$T/pb_data"; copy_db "$T/pb_data"; cp -a "$HOOKS" "$T/pb_hooks"; cp -a "$MIGS" "$T/pb_migrations"
cp "$HERE/pb_hooks/$HOOK" "$T/pb_hooks/"; cp "$HERE/pb_migrations/$MIG" "$T/pb_migrations/"
PBT=("--dir=$T/pb_data" "--hooksDir=$T/pb_hooks" "--migrationsDir=$T/pb_migrations")
SU=smoke@example.com; PW=$(python3 -c 'import secrets;print(secrets.token_hex(18))')
"$EXE" migrate up "${PBT[@]}" > "$T/log" 2>&1 || { tail -20 "$T/log"; stop "migration failed on the test copy"; }
"$EXE" superuser upsert "$SU" "$PW" "${PBT[@]}" >> "$T/log" 2>&1 || { tail -20 "$T/log"; stop "could not prepare the test copy"; }
"$EXE" serve "--http=127.0.0.1:$PORT" "${PBT[@]}" >> "$T/log" 2>&1 & TPID=$!
for _ in $(seq 20); do curl -fs "http://127.0.0.1:$PORT/api/health" >/dev/null && break; sleep 1; done
kill -0 "$TPID" 2>/dev/null || { tail -20 "$T/log"; stop "test copy did not start"; }
python3 "$HERE/smoke_test.py" "http://127.0.0.1:$PORT" "$SU" "$PW" "$T/fixkaro_alert.json" || { tail -20 "$T/log"; stop "tests failed on the copy"; }
kill "$TPID"; wait "$TPID" 2>/dev/null || true; TPID=""

echo; echo "2/3 Backing up..."
B="/root/fixkaro-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$B"
copy_db "$B"; cp -a "$HOOKS" "$B/pb_hooks"; cp -a "$MIGS" "$B/pb_migrations"; echo "Backup: $B"

echo; echo "3/3 Installing..."
OWN=$(stat -c %u "$DATA"); GRP=$(stat -c %g "$DATA")
healthy() { for _ in $(seq 20); do sleep 1; curl -fsS https://api.fixkaro.store/api/fixkaro/prices/active 2>/dev/null | grep -q 'AC Gas Refill' && return 0; done; return 1; }
rollback() {
  echo "Problem: removing the new files and restarting the old setup."
  rm -f /opt/fixkaro-pocketbase/pb_hooks/fixkaro_booking_alert.pb.js /opt/fixkaro-pocketbase/pb_migrations/1798840000_fixkaro_booking_alert.js
  systemctl restart "$UNIT" || true; sleep 3; systemctl is-active "$UNIT" || true; echo "Backup is in $B"; sleep 1; exit 1
}
printf '{"to":"%s"}\n' "$TO" > "$T/conf"
install -m 600 -o "$OWN" -g "$GRP" "$T/conf" "$CONF" || rollback
install -m 644 -o "$OWN" -g "$GRP" "$HERE/pb_migrations/$MIG" "$MIGS/$MIG" || rollback
install -m 644 -o "$OWN" -g "$GRP" "$HERE/pb_hooks/$HOOK" "$HOOKS/$HOOK" || rollback
systemctl restart "$UNIT" || rollback
healthy || rollback
echo; echo "INSTALLED. Nayi booking ka email $TO par aayega."; sleep 1
