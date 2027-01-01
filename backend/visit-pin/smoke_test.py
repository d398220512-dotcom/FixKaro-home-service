"""Checks arrival PIN, cancelling and who sees what on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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
call("POST", API + "owner/money/settings", {"commissionPercent": 20, "upiId": "fixkaro@okaxis", "upiName": "FixKaro", "dueLimitPaise": 0}, owner)
def book():
    s, b = call("POST", API + "bookings/create", {"categoryId": item["categoryId"], "serviceId": item["serviceId"], "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust)
    check("booking made", s == 200, b); return b.get("id", "x")
give = lambda b: call("POST", API + "owner/bookings/" + b, {"action": "assign", "mechanicId": pid}, owner)
act = lambda b, a, **d: call("POST", API + "partner/jobs/" + b, {"action": a, **d}, part)
mine = lambda b: next(x for x in call("GET", API + "bookings/mine", token=cust)[1] if x["id"] == b)
job = lambda b: next(x for x in call("GET", API + "partner/jobs", token=part)[1] if x["id"] == b)
own = lambda b: next(x for x in call("GET", API + "owner/bookings", token=owner)[1] if x["id"] == b)
cancel = lambda b, t=None, reason="Ab zaroorat nahi": call("POST", API + f"bookings/{b}/cancel", {"reason": reason}, cust if t is None else t)
c2id, cust2, _ = user("customer", "")
# Arrival PIN
b = book(); give(b); m = mine(b); check("customer sees partner name and number", m["mechanicName"] == tag and m["mechanicPhone"] == "+919876543211", m)
act(b, "accept"); act(b, "travel"); check("no PIN before arrival", mine(b)["visitPin"] == "" and own(b)["visitPin"] == "", mine(b)); check("work cannot start before arrival", act(b, "start", pin="1234")[0] == 400)
s, r = act(b, "arrive"); pin = mine(b)["visitPin"]; check("arrival makes a 4 digit PIN for the customer", s == 200 and len(pin) == 4 and pin.isdigit() and own(b)["visitPin"] == pin, (r, mine(b)))
raw = call("GET", C + f"bookings/records/{b}", token=part); check("partner never receives the PIN", "visitPin" not in json.dumps([job(b), r]) and raw[0] != 200, (job(b), raw)); raw = call("GET", C + f"bookings/records/{b}", token=cust); check("PIN field is hidden in direct requests", "visitPin" not in json.dumps(raw[1]), raw)
check("PIN is required", act(b, "start")[0] == 400); bad = f"{(int(pin) + 1) % 10000:04d}"; s, r = act(b, "start", pin=bad); check("wrong PIN refused", s == 400 and "galat" in r["message"] and mine(b)["status"] == "arrived", r)
for _ in range(4): s, r = act(b, "start", pin=bad)
check("five wrong PINs lock it", s == 400 and "10 minute" in r["message"], r); new = mine(b)["visitPin"]; s, r = act(b, "start", pin=new); check("locked even with the right PIN", s == 400 and mine(b)["status"] == "arrived", r)
s, r = call("PATCH", C + f"bookings/records/{b}", {"pinLockedUntil": ""}, admin); check("lock time over (test)", s == 200, r)
s, r = act(b, "start", pin=new); check("right PIN starts the work", s == 200 and r["status"] == "work_started" and mine(b)["visitPin"] == "", r); check("no cancel once work started", cancel(b)[0] == 400)
s, r = act(b, "complete", payment="upi"); check("job finished with online payment", s == 200 and mine(b)["paymentStatus"] == "pending", r); check("finished job cannot be cancelled", cancel(b)[0] == 400)
# Cancelling
b1 = book(); check("reason is required", cancel(b1, reason=" ")[0] == 400); check("nobody else can cancel", cancel(b1, cust2)[0] == 404 and cancel(b1, part)[0] == 403 and cancel(b1, "")[0] == 401 and mine(b1)["status"] == "requested")
s, r = cancel(b1); m = mine(b1); check("customer cancels a new booking", s == 200 and m["status"] == "cancelled" and m["cancellationReason"] == "Ab zaroorat nahi" and own(b1)["cancelledBy"] == "customer", (r, m)); check("cancelled only once", cancel(b1)[0] == 400); check("owner cannot assign a cancelled booking", give(b1)[0] == 400)
b2 = book(); give(b2); act(b2, "accept"); act(b2, "travel"); s, r = cancel(b2); check("customer cancels while the partner is on the way", s == 200, r); check("partner sees it cancelled, without the address", job(b2)["status"] == "cancelled" and job(b2)["contactPhone"] == "" and job(b2)["addressText"] == "", job(b2)); check("cancelled job cannot continue", act(b2, "arrive")[0] == 400)
b3 = book(); give(b3); act(b3, "accept"); act(b3, "travel"); act(b3, "arrive"); check("no cancel after arrival", cancel(b3)[0] == 400 and mine(b3)["status"] == "arrived"); s, r = give(b3); check("another partner means no old PIN", s == 200 and mine(b3)["visitPin"] == "", r)
s, r = call("POST", API + "owner/bookings/" + b3, {"action": "cancel", "reason": "Test"}, owner); check("owner can still cancel", s == 200 and own(b3)["cancelledBy"] == "owner", r)
with open(CONFIG, "w") as fh: json.dump({"to": "owner@example.com"}, fh)
code = {x: own(x)["bookingCode"] for x in (b1, b2, b3)}
def run(): call("POST", "/api/crons/fixkaro_cancel_emails", token=admin); time.sleep(4)
mail = lambda to, x: sum("cancel" in str(m["subject"]) and code[x] in str(m["subject"]) and to in str(m["to"]) for m in mails)
run(); got = [mail("owner@example.com", x) for x in (b1, b2, b3)] + [mail(pmail, x) for x in (b1, b2, b3)]; check("cancel emails go to the right people", got == [1, 1, 0, 0, 1, 1], got); run(); check("no repeated cancel emails", got == [mail("owner@example.com", x) for x in (b1, b2, b3)] + [mail(pmail, x) for x in (b1, b2, b3)])
call("POST", "/api/crons/fixkaro_booking_alert", token=admin); time.sleep(5); check("new booking email keeps the status", mine(b1)["status"] == "cancelled")
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
