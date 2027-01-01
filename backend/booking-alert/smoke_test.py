"""Checks the alert on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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

def call(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json", "Authorization": token})
    try:
        with urllib.request.urlopen(req, timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")

failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:400])); failed += not ok
def smtp(port): return call("PATCH", "/api/settings", {"smtp": {"enabled": True, "host": "127.0.0.1", "port": port, "username": "", "password": "", "tls": False}})
def run(): r = call("POST", "/api/crons/fixkaro_booking_alert"); time.sleep(3); return r
mine = lambda: [m for m in mails if CODE in str(m["subject"])]

token = ""; s, r = call("POST", "/api/collections/_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); token = r.get("token", "")
free = socket.create_server(("127.0.0.1", 0)); dead = free.getsockname()[1]; free.close()
s, r = smtp(dead); check("test mail server set", s == 200, r)
if failed: sys.exit(1)  # never switch the alert on while the real mail server is still configured
CODE = "FK-T" + secrets.token_hex(4).upper(); pw = secrets.token_urlsafe(12)
s, u = call("POST", "/api/collections/users/records", {"email": f"smoke-{secrets.token_hex(5)}@example.com", "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": "customer"})
s2, a = call("POST", "/api/collections/customer_addresses/records", {"customer": u.get("id"), "recipientName": "Smoke", "phone": "+919876543210", "line1": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"})
s3, b = call("POST", "/api/collections/bookings/records", {"bookingCode": CODE, "customer": u.get("id"), "address": a.get("id"), "categoryId": "AC Repair & Service", "serviceId": "AC Gas Refill", "scheduledAt": "2027-02-01 18:25:00.000Z", "status": "requested", "quotedAmountPaise": 180000, "agreedAmountPaise": 180000, "paymentStatus": "unpaid", "contactName": "Smoke", "contactPhone": "+919876543210", "addressText": "12 Test Street", "customerIssue": "<b>leak</b>"})
check("test booking", s == s2 == s3 == 200, (u, a, b))
get = lambda: call("GET", "/api/collections/bookings/records/" + b.get("id", "x"))[1].get("ownerAlertedAt")
with open(CONFIG, "w") as f: json.dump({"to": "owner@example.com"}, f)
s, r = run(); check("alert job runs", s in (200, 204), r); check("mail server down: kept for retry", get() == "", get())
s, r = smtp(PORT); run()
check("alert email sent", len(mine()) == 1, len(mails))
if mine():
    m = mine()[0]; text = m.get_body(("html",)).get_content()
    check("goes to owner only", str(m["to"]).count("@") == 1 and "owner@example.com" in str(m["to"]), m["to"])
    check("details and India time", all(x in text for x in ("+919876543210", "12 Test Street", "Rs 1800", "01/02/2027, 11:55 PM")), text)
    check("customer text is harmless", "&lt;b&gt;leak" in text and "<b>leak" not in text, text)
check("marked as alerted", bool(get()), get()); run(); check("no second email", len(mine()) == 1, len(mine()))
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
