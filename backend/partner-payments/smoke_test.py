"""Checks the partner accounts on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
import email, email.policy, json, secrets, socket, sys, threading, time, urllib.error, urllib.request
BASE, SU, SUPW, CONFIG = sys.argv[1:5]
assert BASE.startswith("http://127.0.0.1:"), "only ever run against a local test copy"
mails = []

def session(c):
    f = c.makefile("rb"); say = lambda s: c.sendall(s.encode() + b"\r\n"); say("220 test")
    while line := f.readline():
        cmd = line[:4].upper()
        if cmd == b"DATA":
            say("354 go"); data = b""
            while (l := f.readline()) not in (b".\r\n", b""): data += l
            mails.append(email.message_from_bytes(data, policy=email.policy.default)); say("250 ok")
        elif cmd == b"QUIT": say("221 bye"); break
        else: say("250 ok")
    c.close()
srv = socket.create_server(("127.0.0.1", 0)); PORT = srv.getsockname()[1]
def accept():
    while True: threading.Thread(target=session, args=(srv.accept()[0],), daemon=True).start()
threading.Thread(target=accept, daemon=True).start()

def call(method, path, body=None, token="", pdf=None, name="document", fname="id.pdf", mime="application/pdf"):
    h = {"Authorization": token}; data = None
    if pdf is not None:
        b = secrets.token_hex(12); h["Content-Type"] = "multipart/form-data; boundary=" + b
        data = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in body.items())
        data += f'--{b}\r\nContent-Disposition: form-data; name="{name}"; filename="{fname}"\r\nContent-Type: {mime}\r\n\r\n'.encode() + pdf + f"\r\n--{b}--\r\n".encode()
    elif body is not None: h["Content-Type"] = "application/json"; data = json.dumps(body).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE + path, method=method, data=data, headers=h), timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: return e.code, json.loads(raw)
        except ValueError: return e.code, {}
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:400])); failed += not ok
C = "/api/collections/"; PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
s, r = call("POST", C + "_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); admin = r.get("token", "")
s, r = call("PATCH", "/api/settings", {"smtp": {"enabled": True, "host": "127.0.0.1", "port": PORT, "username": "", "password": "", "tls": False}}, admin); check("test mail server set", s == 200, r)
if failed: sys.exit(1)  # never switch emails on while the real mail server is still configured
def user(role, by=None):
    mail, pw = f"smoke-{role}-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", C + "users/records", {"email": mail, "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": role}, admin if by is None else by)
    s2, a = call("POST", C + "users/auth-with-password", {"identity": mail, "password": pw}); check(role + " test account", s == s2 == 200, (u, a)); return u.get("id"), a.get("token", ""), mail
cid, cust, _ = user("customer", ""); pid, part, pmail = user("mechanic", ""); _, owner, _ = user("owner")
API = "/api/fixkaro/"; tag = "Ravi " + secrets.token_hex(3)
s, p = call("POST", C + "partners/records", {"user": pid, "fullName": tag, "phone": "+919876543211", "city": "Hyderabad", "skills": "Plumbing", "experienceYears": 4, "documentType": "pan", "consent": "true", "status": "pending"}, part, PDF); check("partner applies", s == 200, p)
check("no money page before approval", call("GET", API + "partner/money", token=part)[0] == 403)
s, r = call("POST", API + "owner/partners/" + p.get("id", "x"), {"action": "approve"}, owner); check("owner approves", s == 200, r)
call("POST", C + "customer_profiles/records", {"user": cid, "fullName": "Smoke Customer", "phone": "+919876543210"}, cust)
item = call("GET", API + "prices/active")[1][0]
def finish(**pay):
    s, b = call("POST", API + "bookings/create", {"categoryId": item["categoryId"], "serviceId": item["serviceId"], "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust)
    bid = b.get("id", "x"); call("POST", API + "owner/bookings/" + bid, {"action": "assign", "mechanicId": pid}, owner)
    for a in ("accept", "travel", "start"): call("POST", API + "partner/jobs/" + bid, {"action": a}, part)
    if "bad" in pay: check("unknown payment refused", call("POST", API + "partner/jobs/" + bid, {"action": "complete", "payment": "gold"}, part)[0] == 400); pay = {"payment": "cash"}
    s, r = call("POST", API + "partner/jobs/" + bid, {"action": "complete", **pay}, part); check("job completed " + str(pay), s == 200 and r["status"] == "completed", r); return bid, b.get("amountPaise", 0)
mine = lambda: call("GET", API + "partner/money", token=part)[1]
def books(): r = call("GET", API + "owner/money", token=owner)[1]; return r, next(x for x in r["partners"] if x["user"] == pid)
paid = lambda b: next(x for x in call("GET", API + "bookings/mine", token=cust)[1] if x["id"] == b)["paymentStatus"]
settle = lambda b, m, t=None: call("POST", API + "owner/money/bookings/" + b, {"method": m}, t or owner)
note = lambda kind, amount, key=None, t=None: call("POST", API + "owner/money/entries", {"partner": pid, "kind": kind, "amountPaise": amount, "key": key or secrets.token_hex(8), "note": "Test"}, t or owner)
conf = lambda **d: call("POST", API + "owner/money/settings", {"commissionPercent": 20, "upiId": "fixkaro@okaxis", "upiName": "FixKaro", "dueLimitPaise": 0, **d}, owner)
check("bad commission refused", conf(commissionPercent=95)[0] == 400 and conf(commissionPercent="")[0] == 400); check("bad UPI ID refused", conf(upiId="hello")[0] == 400)
s, r = conf(); check("owner saves settings", s == 200, r); s, r = call("GET", API + "payment-info", token=cust); check("customer sees UPI ID only", r == {"upiId": "fixkaro@okaxis", "upiName": "FixKaro"}, r)
check("money routes are closed", all(call("GET", API + "owner/money", token=t)[0] == 403 for t in (cust, part)) and settle("x", "cash", part)[0] == 403 and note("payout", 100, t=part)[0] == 403 and call("GET", API + "partner/money", token=cust)[0] == 403)
check("ledger is closed to direct requests", all(call("GET", C + c + "/records", token=t)[0] == 403 for c in ("partner_ledger", "money_settings") for t in (cust, part, owner)))
b1, A = finish(bad=1); fee = round(A * .2); m = mine()
check("cash job: partner owes commission", m["balancePaise"] == -fee and m["totalPaise"] == m["todayPaise"] == m["monthPaise"] == A - fee, m); check("cash job is paid", paid(b1) == "paid", paid(b1))
b2, _ = finish(payment="upi"); m = mine(); check("UPI waits for the owner", m["balancePaise"] == -fee and m["checkingPaise"] == A - fee and paid(b2) == "pending", m)
r, _ = books(); check("owner sees payment to check", any(x["id"] == b2 and x["said"] == "upi" for x in r["pending"]), r["pending"])
s, r = settle(b2, "upi"); m = mine(); due = A - 2 * fee; check("UPI confirmed: share added", s == 200 and m["balancePaise"] == due and m["checkingPaise"] == 0 and paid(b2) == "paid", m)
check("cannot pay more than due", note("payout", due + 100)[0] == 400); check("cannot collect when nothing is owed", note("collection", 100)[0] == 400)
k = secrets.token_hex(8); note("payout", due, k); s, r = note("payout", due, k); m = mine(); check("payout recorded once", s == 200 and m["balancePaise"] == 0 and len([x for x in m["entries"] if x["kind"] == "payout"]) == 1, m)
e = next(x for x in m["entries"] if x["kind"] == "payout")
s, r = call("POST", API + f"owner/money/entries/{e['id']}/cancel", {}, owner); m = mine(); check("wrong payout crossed out", s == 200 and m["balancePaise"] == due and any(x["cancelled"] for x in m["entries"]), m)
j = next(x for x in m["entries"] if x["booking"] == b1); check("job entry cannot be crossed out", call("POST", API + f"owner/money/entries/{j['id']}/cancel", {}, owner)[0] == 400)
settle(b2, "cash"); m = mine(); check("owner corrects UPI to cash", m["balancePaise"] == -2 * fee, m); s, r = note("collection", fee); m = mine(); check("commission received", s == 200 and m["balancePaise"] == -fee, (r, m))
conf(commissionPercent=10); settle(b2, "upi"); m = mine(); check("old jobs keep their commission", m["balancePaise"] == -fee + A - fee + fee, m)
b3, _ = finish(); r, me = books(); check("job without an answer waits for the owner", any(x["id"] == b3 and x["said"] == "" for x in r["pending"]) and paid(b3) == "unpaid", r["pending"])
settle(b3, "cash"); n = mine(); check("new commission used for new jobs", m["balancePaise"] - n["balancePaise"] == round(A * .1), n); r, me = books(); check("owner and partner see the same balance", me["balancePaise"] == n["balancePaise"], me)
s, r = call("GET", API + "partner/jobs", token=part); check("job shows partner share", any(x["id"] == b1 and x["sharePaise"] == A - fee and x["paymentMethod"] == "cash" for x in r), r)
b4, _ = finish(payment="upi")
with open(CONFIG, "w") as fh: json.dump({"to": "owner@example.com"}, fh)
def run(): r = call("POST", "/api/crons/fixkaro_money_emails", token=admin); time.sleep(4); return r
mail = lambda to: [str(x["subject"]) for x in mails if to in str(x["to"])]
run(); check("owner told to check UPI", any("UPI" in x for x in mail("owner@example.com")), mail("owner@example.com")); check("partner gets a receipt", any("mile" in x for x in mail(pmail)) and not any("diye" in x for x in mail(pmail)), mail(pmail)); n = len([x for x in mails if "UPI" in str(x["subject"]) or "mile" in str(x["subject"])]); run(); check("no repeated money emails", len([x for x in mails if "UPI" in str(x["subject"]) or "mile" in str(x["subject"])]) == n)
# The partner pays the commission and reports it with a UTR number or a screenshot.
import base64
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
settle(b4, "upi"); m = mine()
if m["balancePaise"] > 0: note("payout", m["balancePaise"])
b5, _ = finish(payment="cash"); b6, _ = finish(payment="cash"); owed = -mine()["balancePaise"]; check("partner owes for cash jobs", owed == 2 * round(A * .1), mine())
def pay(amount, utr="", proof=None, key=None, t=None):
    body = {"amountPaise": amount, "utr": utr, "key": key or secrets.token_hex(8)}
    if proof: return call("POST", API + "partner/money/pay", body, t or part, proof, "proof", "pay.png", "image/png")
    b = secrets.token_hex(12); data = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in body.items()) + f"--{b}--\r\n".encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE + "/" + API[1:] + "partner/money/pay", method="POST", data=data, headers={"Authorization": t or part, "Content-Type": "multipart/form-data; boundary=" + b}), timeout=15) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
half = owed // 2; utr = "0" + "".join(secrets.choice("0123456789") for _ in range(11))
check("payment needs UTR or screenshot", pay(half)[0] == 400); check("bad UTR refused", pay(half, "12345")[0] == 400 and pay(half, "ABCDEFGHIJKL")[0] == 400); check("only partners can report", pay(half, utr, t=cust)[0] == 403 and pay(half, utr, t=owner)[0] == 403); check("cannot report more than owed", pay(owed + 100, utr)[0] == 400)
k = secrets.token_hex(8); s, r = pay(half, utr, key=k); pay(half, utr, key=k); m = mine(); claims = [x for x in m["entries"] if x["utr"] == utr]
check("payment reported once, balance waits", s == 200 and len(claims) == 1 and m["claimedPaise"] == half and m["balancePaise"] == -owed, (r, m)); check("same UTR refused again", pay(100, utr)[0] == 400)
dec = lambda i, t=None, **d: call("POST", API + f"owner/money/entries/{i}/decide", d, t or owner)
cl = claims[0]["id"]; check("only the owner decides", dec(cl, part, received=True)[0] == 403); check("owner sees the UTR number", any(x["id"] == cl and x["utr"] == utr for x in books()[0]["claims"]), books()[0]["claims"])
check("owner checks a reported payment first", note("collection", 100)[0] == 400); run(); check("owner told about the payment", any("bheje" in x for x in mail("owner@example.com")), mail("owner@example.com")); check("no receipt before the check", sum("mile" in x for x in mail(pmail)) == 1, mail(pmail))
check("refusal needs a reason", dec(cl, received=False)[0] == 400); s, r = dec(cl, received=False, note="Paisa nahi aaya"); m = mine(); check("refused payment does not count", s == 200 and m["balancePaise"] == -owed and m["claimedPaise"] == 0, m); check("decided only once", dec(cl, received=True)[0] == 400)
s, r = pay(half, proof=PNG); m = mine(); shot = next(x for x in m["entries"] if x["proof"]); check("screenshot is enough", s == 200 and m["claimedPaise"] == half, (r, m))
def view(t=None):
    q = "" if t is None else "?token=" + call("POST", "/api/files/token", {}, t)[1].get("token", "")
    try: return urllib.request.urlopen(BASE + f"/api/files/partner_ledger/{shot['id']}/{shot['proof']}{q}", timeout=15).status
    except urllib.error.HTTPError as e: return e.code
check("screenshot is private", view() != 200 and view(cust) != 200, (view(), view(cust))); check("owner opens screenshot", view(owner) == 200, view(owner)); check("pictures only", pay(half, proof=PDF)[0] == 400)
s, r = dec(shot["id"], received=True); m = mine(); check("received payment clears the dues", s == 200 and m["balancePaise"] == half - owed, m); run(); check("partner told about both decisions", any("manzoor nahi" in x for x in mail(pmail)) and sum("mile" in x for x in mail(pmail)) == 2, mail(pmail))
s, b = call("POST", API + "bookings/create", {"categoryId": item["categoryId"], "serviceId": item["serviceId"], "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust); call("POST", API + "owner/bookings/" + b["id"], {"action": "assign", "mechanicId": pid}, owner)
take = lambda: call("POST", API + "partner/jobs/" + b["id"], {"action": "accept"}, part)
conf(commissionPercent=10, dueLimitPaise=100); s, r = take(); check("over the limit: job not accepted", s == 400 and mine()["blocked"] is True, r); rest = -mine()["balancePaise"]; pay(rest, "UTIB" + utr); dec(next(x for x in mine()["entries"] if x["utr"] == "UTIB" + utr)["id"], received=True); s, r = take(); check("paid up: job accepted", s == 200 and mine()["balancePaise"] == 0, r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
