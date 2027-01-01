#!/usr/bin/env bash
# FixKaro booking v1 installer. Run as root on the PocketBase server.
#   bash install.sh check     only looks, changes nothing
#   bash install.sh install   tests on a copy of the database, then backs up and installs
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIG=1798830000_fixkaro_booking_v1.js
HOOK=fixkaro_booking_v1.pb.js
TEST_PORT=18090
MODE="${1:-check}"
stop() { echo; echo "STOPPED: $*"; echo "Live site par kuch nahi badla gaya."; exit 1; }
[ "$MODE" = check ] || [ "$MODE" = install ] || stop "use 'check' or 'install'"
[ "$(id -u)" = 0 ] || stop "root user se chalayein"
for t in python3 curl pgrep systemctl; do command -v $t >/dev/null || stop "$t is missing"; done

mapfile -t PIDS < <(for p in $(pgrep -f 'pocketbase' || true); do tr '\0' '\n' < "/proc/$p/cmdline" 2>/dev/null | grep -qx serve && echo "$p"; done)
[ "${#PIDS[@]}" = 1 ] || stop "expected one running PocketBase, found ${#PIDS[@]}"
PID=${PIDS[0]}
EXE=$(readlink -f "/proc/$PID/exe"); CWD=$(readlink -f "/proc/$PID/cwd")
[ -x "$EXE" ] || stop "PocketBase binary not reachable from here (maybe it runs in Docker)"
UNIT=$(grep -oE '[^/]+\.service' "/proc/$PID/cgroup" | tail -1 || true)
mapfile -t ARGS < <(tr '\0' '\n' < "/proc/$PID/cmdline")
flag() { # --name=value or --name value
  local i; for i in "${!ARGS[@]}"; do
    case "${ARGS[$i]}" in "--$1="*) echo "${ARGS[$i]#*=}"; return;; "--$1") echo "${ARGS[$((i+1))]:-}"; return;; esac
  done; }
abs() { case "$1" in /*) echo "$1";; *) echo "$CWD/$1";; esac; }
D=$(flag dir); DATA=$([ -n "$D" ] && abs "$D" || echo "$(dirname "$EXE")/pb_data")
H=$(flag hooksDir); HOOKS=$([ -n "$H" ] && abs "$H" || echo "$DATA/../pb_hooks")
M=$(flag migrationsDir); MIGS=$([ -n "$M" ] && abs "$M" || echo "$DATA/../pb_migrations")
[ -f "$DATA/data.db" ] || stop "database not found at $DATA"
DATA=$(readlink -f "$DATA"); HOOKS=$(readlink -m "$HOOKS"); MIGS=$(readlink -m "$MIGS")

echo "PocketBase : $("$EXE" --version 2>/dev/null || echo unknown)"
echo "Binary     : $EXE"
echo "Service    : ${UNIT:-NOT FOUND}"
echo "Data       : $DATA ($(du -sh "$DATA" | cut -f1)), free disk $(df -h --output=avail "$DATA" | tail -1 | tr -d ' ')"
echo "Hooks      : $HOOKS -> $(ls "$HOOKS" 2>/dev/null | tr '\n' ' ')"
echo "Migrations : $MIGS -> $(ls "$MIGS" 2>/dev/null | wc -l) files"
RULES=0
python3 - "$DATA/data.db" <<'P' || RULES=$?
import json, sqlite3, sys
db = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
names = {r[0] for r in db.execute("select name from _collections")}
print("Collections:", ", ".join(sorted(n for n in names if not n.startswith("_"))))
create, update = db.execute("select createRule, updateRule from _collections where name='users'").fetchone()
print("users create rule:", json.dumps(create)); print("users update rule:", json.dumps(update))
clash = names & {"customer_addresses", "price_records", "bookings"}
if clash: print("Already there:", ", ".join(sorted(clash))); sys.exit(4)
# Anyone who can set their own role could make themselves Owner.
if (create is not None and "role" not in create) or (update is not None and "role" not in update): sys.exit(3)
P
[ "$RULES" != 4 ] || stop "booking tables already exist"
[ "$RULES" = 0 ] || [ "$RULES" = 3 ] || stop "could not read the database"
[ "$RULES" = 0 ] || echo "WARNING    : users rules do not protect the 'role' field; a user may be able to make themselves Owner. Fix this before installing."
if [ "$MODE" = check ]; then echo; echo "CHECK DONE. Kuch badla nahi gaya. Yeh poora output Claude ko bhej dein."; exit 0; fi

[ "$RULES" = 0 ] || stop "users rules must protect 'role' first"
[ -n "$UNIT" ] || stop "PocketBase is not a systemd service"
case "$UNIT" in user@*|ssh*|cron*) stop "PocketBase is not run by its own service ($UNIT)";; esac
[ ! -e "$HOOKS/$HOOK" ] && [ ! -e "$MIGS/$MIG" ] || stop "booking v1 files are already installed"
HTTP_ADDR=$(flag http); HTTP_ADDR=${HTTP_ADDR:-127.0.0.1:8090}
case "$HTTP_ADDR" in 0.0.0.0:*) HTTP_ADDR="127.0.0.1:${HTTP_ADDR##*:}";; :*) HTTP_ADDR="127.0.0.1$HTTP_ADDR";; esac

copy_db() { # consistent copy while PocketBase keeps running
  python3 - "$DATA" "$1" <<'P'
import os, sqlite3, sys
for n in ("data.db", "auxiliary.db"):
    s = os.path.join(sys.argv[1], n)
    if os.path.exists(s):
        a, b = sqlite3.connect(f"file:{s}?mode=ro", uri=True), sqlite3.connect(os.path.join(sys.argv[2], n)); a.backup(b); b.close(); a.close()
P
}

echo; echo "1/3 Testing on a copy of the database..."
umask 077
T=$(mktemp -d /root/fixkaro-test.XXXXXX); TPID=""
cleanup() { [ -z "$TPID" ] || kill "$TPID" 2>/dev/null || true; rm -rf "/root/fixkaro-test.${T##*.}"; }
trap cleanup EXIT
mkdir -p "$T/pb_data" "$T/pb_hooks" "$T/pb_migrations"
copy_db "$T/pb_data"
[ ! -d "$MIGS" ] || cp -a "$MIGS/." "$T/pb_migrations/"
cp "$HERE/pb_migrations/$MIG" "$T/pb_migrations/"; cp "$HERE/pb_hooks/$HOOK" "$T/pb_hooks/"
[ ! -d "$HOOKS" ] || cp -a "$HOOKS/." "$T/pb_hooks/"
PBT=("--dir=$T/pb_data" "--hooksDir=$T/pb_hooks" "--migrationsDir=$T/pb_migrations")
SU="smoke@example.com"; PW=$(python3 -c 'import secrets;print(secrets.token_hex(18))')
"$EXE" migrate up "${PBT[@]}" > "$T/log" 2>&1 || { tail -20 "$T/log"; stop "migration failed on the test copy"; }
"$EXE" superuser upsert "$SU" "$PW" "${PBT[@]}" >> "$T/log" 2>&1 || { tail -20 "$T/log"; stop "could not prepare the test copy"; }
"$EXE" serve "--http=127.0.0.1:$TEST_PORT" "${PBT[@]}" >> "$T/log" 2>&1 & TPID=$!
for _ in $(seq 20); do curl -fs "http://127.0.0.1:$TEST_PORT/api/health" >/dev/null && break; sleep 1; done
kill -0 "$TPID" 2>/dev/null || { tail -20 "$T/log"; stop "test copy did not start"; }
python3 "$HERE/smoke_test.py" "http://127.0.0.1:$TEST_PORT" "$SU" "$PW" || { tail -20 "$T/log"; stop "tests failed on the copy"; }
kill "$TPID"; wait "$TPID" 2>/dev/null || true; TPID=""

echo; echo "2/3 Backing up..."
B="/root/fixkaro-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$B"
copy_db "$B"
[ ! -d "$HOOKS" ] || cp -a "$HOOKS" "$B/pb_hooks"
[ ! -d "$MIGS" ] || cp -a "$MIGS" "$B/pb_migrations"
echo "Backup: $B"

echo; echo "3/3 Installing..."
OWN=$(stat -c '%u:%g' "$DATA")
healthy() { for _ in $(seq 20); do sleep 1; curl -fs "http://$HTTP_ADDR/api/fixkaro/prices/active" 2>/dev/null | grep -q 'AC Gas Refill' && return 0; done; return 1; }
rollback() {
  echo "Problem: removing the new files and restarting the old setup."
  rm -f "${HOOKS:?}/${HOOK:?}" "${MIGS:?}/${MIG:?}"
  systemctl restart "$UNIT" || true; sleep 3
  systemctl is-active "$UNIT" || true; echo "Backup is in $B"; exit 1
}
umask 022
mkdir -p "$MIGS" "$HOOKS"
install -m 644 -o "${OWN%:*}" -g "${OWN#*:}" "$HERE/pb_migrations/$MIG" "$MIGS/$MIG" || rollback
install -m 644 -o "${OWN%:*}" -g "${OWN#*:}" "$HERE/pb_hooks/$HOOK" "$HOOKS/$HOOK" || rollback
systemctl restart "$UNIT" || rollback
healthy || rollback
echo; echo "INSTALLED. Booking backend chalu hai. Backup: $B"
