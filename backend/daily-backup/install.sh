#!/usr/bin/env bash
# FixKaro daily backup installer. Run as root on the PocketBase server:  bash install.sh
# Adds one timer that saves the database every night at 3:20 India time. The website and its database are only read, never changed or restarted.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
stop() { echo; echo "STOPPED: $*"; echo "Website par kuch nahi badla gaya."; exit 1; }
[ "$(id -u)" = 0 ] || stop "root user se chalayein"
[ -f /opt/fixkaro-pocketbase/pb_data/data.db ] || stop "PocketBase nahi mila"

echo "1/3 Pehla backup abhi le rahe hain..."
python3 "$HERE/fixkaro-backup.py" || stop "backup nahi bana"

echo "2/3 Roz ka timer laga rahe hain..."
install -m 700 "$HERE/fixkaro-backup.py" /usr/local/sbin/fixkaro-backup
cat > /etc/systemd/system/fixkaro-backup.service <<'U'
[Unit]
Description=FixKaro daily database backup
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/fixkaro-backup
Nice=10
U
cat > /etc/systemd/system/fixkaro-backup.timer <<'U'
[Unit]
Description=FixKaro daily database backup at 3:20 India time
[Timer]
OnCalendar=*-*-* 21:50:00 UTC
Persistent=true
[Install]
WantedBy=timers.target
U
systemctl daemon-reload
systemctl enable --now fixkaro-backup.timer

echo "3/3 Timer ko ek baar chala kar dekh rahe hain..."
systemctl start fixkaro-backup.service || { journalctl -u fixkaro-backup.service -n 10 --no-pager; stop "timer se backup nahi bana"; }
systemctl is-active -q fixkaro-backup.timer || stop "timer chalu nahi hua"
systemctl list-timers fixkaro-backup.timer --no-pager | head -2
du -sh /root/fixkaro-backups/daily
echo; echo "INSTALLED. Ab roz raat 3:20 baje backup apne aap banega."
