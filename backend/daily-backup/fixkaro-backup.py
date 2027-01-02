#!/usr/bin/env python3
"""FixKaro daily backup: a checked copy of the database, hooks and migrations per day (last 14 kept) and one shared copy of uploaded photos."""
import gzip, os, re, shutil, sqlite3, sys, time
SRC = os.environ.get("FIXKARO_SRC", "/opt/fixkaro-pocketbase")
OUT = os.environ.get("FIXKARO_OUT", "/root/fixkaro-backups/daily")
KEEP = 14
DAY = re.compile(r"\d{4}-\d{2}-\d{2}")

def main():
    os.umask(0o077)
    os.makedirs(OUT, exist_ok=True)
    if shutil.disk_usage(OUT).free < 2 * 1024**3 and not os.environ.get("FIXKARO_OUT"):
        sys.exit("FAILED: disk par 2 GB se kam jagah hai")
    day = time.strftime("%Y-%m-%d"); tmp = os.path.join(OUT, ".new"); final = os.path.join(OUT, day)
    shutil.rmtree(tmp, ignore_errors=True); os.mkdir(tmp)
    for name in ("data.db", "auxiliary.db"):
        src = os.path.join(SRC, "pb_data", name)
        if not os.path.exists(src):
            if name == "data.db": sys.exit("FAILED: data.db nahi mila")
            continue
        raw = os.path.join(tmp, name)
        a = sqlite3.connect(f"file:{src}?mode=ro", uri=True, timeout=30); b = sqlite3.connect(raw)
        a.backup(b); a.close()
        ok = b.execute("PRAGMA integrity_check").fetchone()[0]; b.close()
        if ok != "ok": sys.exit(f"FAILED: {name} ki copy sahi nahi: {ok}")
        with open(raw, "rb") as r, gzip.open(raw + ".gz", "wb", 6) as w: shutil.copyfileobj(r, w)
        os.remove(raw)
    for d in ("pb_hooks", "pb_migrations"):
        if os.path.isdir(os.path.join(SRC, d)): shutil.copytree(os.path.join(SRC, d), os.path.join(tmp, d))
    # Uploaded files never change under the same name, so only new ones are copied.
    root = os.path.join(SRC, "pb_data", "storage"); added = 0
    for base, _, files in os.walk(root):
        to = os.path.join(OUT, "storage", os.path.relpath(base, root)); os.makedirs(to, exist_ok=True)
        for f in files:
            s, t = os.path.join(base, f), os.path.join(to, f)
            try:
                if os.path.exists(t) and os.path.getsize(t) == os.path.getsize(s): continue
                shutil.copy2(s, t + ".part"); os.replace(t + ".part", t); added += 1
            except FileNotFoundError: pass  # removed on the site while copying
    shutil.rmtree(final, ignore_errors=True); os.rename(tmp, final)
    days = sorted(d for d in os.listdir(OUT) if DAY.fullmatch(d))
    for old in days[:-KEEP]: shutil.rmtree(os.path.join(OUT, old))
    print(f"OK {day}: database saved and checked, {added} new photos, {len(days[-KEEP:])} days kept")

main()
