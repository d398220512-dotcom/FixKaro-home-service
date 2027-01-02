"""Checks service details, bookings with several services, and ratings on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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
C2 = C + "catalog_services/records?perPage=500&expand=category"
s, rows = call("GET", C2); rows = rows.get("items", []); named = {(x["expand"]["category"]["name"], x["name"]): x for x in rows if x.get("expand")}
check("visitors see service details", s == 200 and len(rows) > 80 and sum(bool(x["section"] and x["minutes"] and x["includes"]) for x in rows) > 80, (s, len(rows)))
CAT = "Electrician"; mine = [x for (c, n), x in named.items() if c == CAT]; check("new services were added", (CAT, "Fan Uninstallation") in named and len({x["section"] for x in mine}) >= 4, sorted(n for c, n in named if c == CAT))
check("new price only for new services", named[(CAT, "Fan Uninstallation")]["price"] == 99); two = [x for x in mine if x["section"]][:2]; A, B = two; pa, pb = A["price"] * 100, B["price"] * 100
when = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400))
def book(t=None, **d): return call("POST", API + "bookings/create", {"categoryId": CAT, "scheduledAt": when, "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080", **d}, t or cust)
it = lambda x, q=1: {"serviceId": x["name"], "qty": q, "pricePaise": 1, "price": 1}
s, b = book(items=[it(A, 2), it(B)]); total = 2 * pa + pb; check("several services in one booking, server sets the price", s == 200 and b["amountPaise"] == total, b); bid = b.get("id", "x")
look = lambda i: next(x for x in call("GET", API + "bookings/mine", token=cust)[1] if x["id"] == i)
m = look(bid); want = [{"name": A["name"], "qty": 2, "pricePaise": pa}, {"name": B["name"], "qty": 1, "pricePaise": pb}]; check("customer sees every service", m["items"] == want and m["serviceId"] == f"{A['name']} x2, {B['name']}", m)
s, old = book(serviceId=A["name"]); o = look(old.get("id", "x")); check("older pages still book one service", s == 200 and o["serviceId"] == A["name"] and o["amountPaise"] == pa and len(o["items"]) == 1, o)
bad = [[], [it(A, 0)], [it(A, 11)], [it(A, 1.5)], [it(A), it(A)], [{"serviceId": "Nothing", "qty": 1}], [it(A)] * 16, ["x"]]; got = [book(items=x)[0] for x in bad]; check("wrong carts refused", got == [400] * 8, got)
many = [it(x) for x in mine if x["price"]][:15]; s, big = book(items=many); check("long booking gets a short title", s == 200 and len(look(big["id"])["serviceId"]) <= 120 and len(look(big["id"])["items"]) == len(many), big)
call("POST", API + "owner/bookings/" + bid, {"action": "assign", "mechanicId": pid}, owner); act = lambda a, **d: call("POST", API + "partner/jobs/" + bid, {"action": a, **d}, part)
job = lambda: next(x for x in call("GET", API + "partner/jobs", token=part)[1] if x["id"] == bid); own = lambda: next(x for x in call("GET", API + "owner/bookings", token=owner)[1] if x["id"] == bid)
check("partner and owner see every service", job()["items"] == want and own()["items"] == want, job()); rate = lambda t=None, **d: call("POST", API + f"bookings/{bid}/rating", d, cust if t is None else t)
check("no rating before the work is done", rate(score=5)[0] == 400); act("accept"); act("travel"); act("arrive"); act("start", pin=look(bid)["visitPin"]); s, r = act("complete", payment="cash"); check("job finished and paid", s == 200 and look(bid)["paymentStatus"] == "paid", r)
money = call("GET", API + "partner/money", token=part)[1]; check("commission counts the whole booking", money["entries"][0]["amountPaise"] == total and money["balancePaise"] == -round(total * .2), money)
before = call("GET", API + "ratings")[1]; _, cust2, _ = user("customer", ""); check("only that customer can rate", rate(cust2, score=5)[0] == 404 and rate(part, score=5)[0] == 403 and rate("", score=5)[0] == 401); check("bad scores refused", [rate(score=x)[0] for x in (0, 6, 4.5, "x")] == [400] * 4)
s, r = rate(score=4, comment="Achha kaam"); check("customer rates", s == 200 and look(bid)["rating"] == 4, r); s, r = rate(score=5, comment="Bahut achha"); check("rating can be corrected", own()["rating"] == 5 and own()["review"] == "Bahut achha" and job()["rating"] == 5, own())
s, r = call("GET", API + "ratings"); k = f"{CAT}|{A['name']}"; n0 = before["services"].get(k, {"count": 0})["count"]; check("public average, without names or comments", s == 200 and r["services"][k]["count"] == n0 + 1 and 1 <= r["services"][k]["average"] <= 5 and CAT in r["categories"] and "achha" not in json.dumps(r), r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
