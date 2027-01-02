"""Checks the map location on bookings and who sees it on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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
when = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400))
def book(**d): return call("POST", API + "bookings/create", {"categoryId": item["categoryId"], "items": [{"serviceId": item["serviceId"], "qty": 1}], "scheduledAt": when, "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080", **d}, cust)
def mine(i): return next(x for x in call("GET", API + "bookings/mine", token=cust)[1] if x["id"] == i)
G = "17.406512,78.477213"; s, b = book(geo=G); bid = b.get("id", "x"); check("booking saves the location", s == 200 and mine(bid)["geo"] == G, b)
s, o = book(); check("older pages still book, without a location", s == 200 and mine(o["id"])["geo"] == "", o)
bad = ["x", "51.5,0.12", "17.4", "17.4,78.4;DROP", "95.1,78.4", "javascript:1,2", {"a": 1}, 5]; got = []
for g in bad: s, r = book(geo=g); got.append((s, mine(r["id"])["geo"] if s == 200 else "?")); call("POST", API + f"bookings/{r.get('id', 'x')}/cancel", {"reason": "test"}, cust)
check("a wrong location is dropped, the booking is kept", got == [(200, "")] * len(bad), got)
own = lambda: next(x for x in call("GET", API + "owner/bookings", token=owner)[1] if x["id"] == bid); check("owner sees the location", own()["geo"] == G)
s, r = call("POST", API + "owner/bookings/" + bid, {"action": "assign", "mechanicId": pid}, owner); check("owner assigns", s == 200, r)
act = lambda a, **d: call("POST", API + "partner/jobs/" + bid, {"action": a, **d}, part); job = lambda: next(x for x in call("GET", API + "partner/jobs", token=part)[1] if x["id"] == bid)
check("partner does not see it before accepting", job()["geo"] == "" and job()["addressText"] == ""); act("accept"); check("partner sees it after accepting", job()["geo"] == G, job())
s, raw = call("GET", C + f"bookings/records/{bid}", token=part); check("not readable around the routes", "geo" not in json.dumps(raw), raw)
act("travel"); act("arrive"); pin = mine(bid)["visitPin"]; check("arrival PIN still works", len(pin) == 4 and act("start", pin=pin)[0] == 200); s, r = act("complete", payment="cash"); check("job finished, location gone for the partner", s == 200 and job()["geo"] == "", r)
s, r = call("POST", API + f"bookings/{bid}/rating", {"score": 5}, cust); check("rating still works", s == 200 and own()["rating"] == 5, r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
