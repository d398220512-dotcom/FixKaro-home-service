"""Checks the service partner flow on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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

def call(method, path, body=None, token="", pdf=None):
    h = {"Authorization": token}; data = None
    if pdf is not None:
        b = secrets.token_hex(12); h["Content-Type"] = "multipart/form-data; boundary=" + b
        data = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in body.items())
        data += f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="id.pdf"\r\nContent-Type: application/pdf\r\n\r\n'.encode() + pdf + f"\r\n--{b}--\r\n".encode()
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
cid, cust, _ = user("customer", ""); pid, part, pmail = user("mechanic", ""); oid, other, _ = user("mechanic", ""); _, owner, _ = user("owner")
P = C + "partners/records"; tag = "Ravi " + secrets.token_hex(3)
form = {"user": pid, "fullName": tag, "phone": "+919876543211", "city": "Hyderabad, Telangana", "skills": "Plumbing", "experienceYears": 4, "documentType": "pan", "consent": "true", "status": "pending"}
check("cannot approve self", call("POST", P, {**form, "status": "approved"}, part, PDF)[0] in (400, 403))
check("cannot apply for someone else", call("POST", P, {**form, "user": oid}, part, PDF)[0] in (400, 403)); check("customer cannot apply", call("POST", P, {**form, "user": cid}, cust, PDF)[0] in (400, 403))
check("document is required", call("POST", P, form, part)[0] == 400)
s, p = call("POST", P, form, part, PDF); check("partner applies", s == 200 and p.get("status") == "pending", p)
f = f"/api/files/partners/{p.get('id')}/{p.get('document')}"
def file(tok=None):
    q = ""
    if tok is not None: q = "?token=" + call("POST", "/api/files/token", {}, tok)[1].get("token", "")
    try: return urllib.request.urlopen(BASE + f + q, timeout=15).status
    except urllib.error.HTTPError as e: return e.code
check("ID document is private", file() != 200 and file(cust) != 200 and file(other) != 200, (file(), file(cust), file(other))); check("owner can open ID document", file(owner) == 200, file(owner))
s, r = call("GET", P, token=other); check("partners cannot see each other", s == 200 and r["items"] == [], r)
check("owner routes are closed to partners", call("GET", "/api/fixkaro/owner/partners", token=part)[0] == 403 and call("POST", "/api/fixkaro/owner/partners/" + p["id"], {"action": "approve"}, part)[0] == 403)
check("no jobs before approval", call("GET", "/api/fixkaro/partner/jobs", token=part)[0] == 403)
decide = lambda **d: call("POST", "/api/fixkaro/owner/partners/" + p["id"], d, owner)
check("reject needs a reason", decide(action="reject")[0] == 400); s, r = decide(action="reject", note="Photo saaf nahi"); check("owner rejects", s == 200, r)
check("partner cannot change status", call("PATCH", f"{P}/{p['id']}", {"status": "approved"}, part)[0] in (400, 403, 404))
s, r = call("PATCH", f"{P}/{p['id']}", {"city": "Hyderabad"}, part); check("partner resubmits", s == 200 and r["status"] == "pending" and r["reviewNote"] == "", r)
s, r = decide(action="approve"); check("owner approves", s == 200 and r["status"] == "approved", r); check("approved details are locked", call("PATCH", f"{P}/{p['id']}", {"phone": "1"}, part)[0] in (400, 403, 404))
s, r = call("GET", "/api/fixkaro/owner/mechanics", token=owner); check("approved partner can be assigned", any(x["id"] == pid for x in r), r)
call("POST", C + "customer_profiles/records", {"user": cid, "fullName": "Smoke Customer", "phone": "+919876543210"}, cust)
s, cats = call("GET", "/api/fixkaro/prices/active"); item = cats[0]
s, b = call("POST", "/api/fixkaro/bookings/create", {"categoryId": item["categoryId"], "serviceId": item["serviceId"], "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust); check("test booking", s == 200, b); bid = b.get("id", "x")
assign = lambda: call("POST", "/api/fixkaro/owner/bookings/" + bid, {"action": "assign", "mechanicId": pid}, owner); s, r = assign(); check("owner assigns partner", s == 200, r)
jobs = lambda: call("GET", "/api/fixkaro/partner/jobs", token=part)[1]; act = lambda a, t=part, **d: call("POST", "/api/fixkaro/partner/jobs/" + bid, {"action": a, **d}, t)
j = jobs(); check("address hidden before accept", len(j) == 1 and j[0]["contactPhone"] == "" and j[0]["addressText"] == "" and "500080" in j[0]["area"], j)
s, r = call("GET", C + "bookings/records", token=part); check("address hidden on direct request", s == 200 and not r.get("items"), r)
check("other partner refused", act("accept", other)[0] == 403); check("steps in order", act("complete")[0] == 400); check("decline needs a reason", act("decline")[0] == 400)
s, r = act("decline", reason="Time nahi hai"); check("partner declines", s == 200 and r["status"] == "requested" and jobs() == [], r)
with open(CONFIG, "w") as fh: json.dump({"to": "owner@example.com"}, fh)
def run(): r = call("POST", "/api/crons/fixkaro_partner_emails", token=admin); time.sleep(4); return r
run(); subjects = lambda to: [str(m["subject"]) for m in mails if to in str(m["to"])]
check("owner told about declined job", any(b["bookingCode"] in x and "mana" in x for x in subjects("owner@example.com")), subjects("owner@example.com")); check("partner told about approval", any("approve" in x for x in subjects(pmail)), subjects(pmail))
assign(); run(); check("partner told about new job", any(b["bookingCode"] in x for x in subjects(pmail)), subjects(pmail)); n = len(mails); run(); check("no repeated emails", len(mails) == n, (n, len(mails)))
for a, st in (("accept", "accepted"), ("travel", "on_the_way"), ("start", "work_started")):
    s, r = act(a); check("job step: " + st, s == 200 and r["status"] == st, r)
    if a == "accept": check("address shown after accept", jobs()[0]["contactPhone"] == "+919876543210" and "12 Test Street" in jobs()[0]["addressText"], jobs())
check("cannot suspend with open job", decide(action="suspend", note="x")[0] == 400); s, r = act("complete"); check("job completed", s == 200 and r["status"] == "completed", r); check("address hidden after work", jobs()[0]["contactPhone"] == "", jobs())
s, r = call("GET", "/api/fixkaro/bookings/mine", token=cust); check("customer sees completed job", r[0]["status"] == "completed" and r[0]["mechanicName"] == tag, r)
s, r = decide(action="suspend", note="Test"); check("owner suspends", s == 200, r); check("suspended partner loses access", call("GET", "/api/fixkaro/partner/jobs", token=part)[0] == 403)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
