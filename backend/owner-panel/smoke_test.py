"""Checks the Owner routes on a throwaway PocketBase copy. Usage: smoke_test.py URL SUPERUSER PASSWORD"""
import json, secrets, sys, time, urllib.error, urllib.request
BASE, SU, SUPW = sys.argv[1:4]
assert BASE.startswith("http://127.0.0.1:"), "only ever run against a local test copy"
def call(method, path, body=None, token=""):
    req = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json", "Authorization": token})
    try:
        with urllib.request.urlopen(req, timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:400])); failed += not ok
s, r = call("POST", "/api/collections/_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); admin = r.get("token", "")
def user(role):
    mail, pw = f"smoke-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", "/api/collections/users/records", {"email": mail, "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": role}, admin)
    s2, a = call("POST", "/api/collections/users/auth-with-password", {"identity": mail, "password": pw}); check(role + " test account", s == s2 == 200, (u, a)); return u.get("id"), a.get("token", "")
uid, cust = user("customer"); _, owner = user("owner"); _, mech = user("mechanic")
s, r = call("POST", "/api/collections/customer_profiles/records", {"user": uid, "fullName": "Smoke", "phone": "+919876543210"}, cust)
when = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400))
def book():
    s, r = call("POST", "/api/fixkaro/bookings/create", {"categoryId": "AC Repair & Service", "serviceId": "AC Gas Refill", "scheduledAt": when, "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust)
    check("test booking", s == 200, r); return r.get("id")
O = "/api/fixkaro/owner/"; a, b = book(), book()
check("login needed", call("GET", O + "bookings")[0] == 401)
check("customer and mechanic refused", all(call(m, O + p, d, t)[0] == 403 for t in (cust, mech) for m, p, d in (("GET", "bookings", None), ("GET", "mechanics", None), ("POST", "bookings/" + a, {"action": "cancel", "reason": "x"}))))
s, r = call("GET", O + "bookings", token=owner); check("owner sees bookings", s == 200 and {a, b} <= {x["id"] for x in r} and r[0]["contactPhone"] == "+919876543210", r)
s, r = call("GET", O + "mechanics", token=owner); check("owner sees approved mechanics", s == 200 and isinstance(r, list), r)
act = lambda i, **d: call("POST", O + "bookings/" + i, d, owner)
s, r = act(a, action="complete"); check("cannot complete without mechanic", s == 400, r)
s, r = act(a, action="assign", mechanicName="Ravi", mechanicPhone="123"); check("bad mechanic number refused", s == 400, r)
s, r = act(a, action="assign", mechanicName="Ravi", mechanicPhone="98765 43211"); check("mechanic assigned", s == 200 and r["status"] == "assigned", r)
s, r = act(a, action="complete"); check("booking completed", s == 200 and r["status"] == "completed", r)
s, r = act(a, action="cancel", reason="x"); check("closed booking is locked", s == 400, r)
s, r = act(b, action="cancel"); check("cancel needs a reason", s == 400, r)
s, r = act(b, action="cancel", reason="Customer ne mana kiya"); check("booking cancelled", s == 200 and r["status"] == "cancelled", r)
s, r = act("nosuchbooking00", action="cancel", reason="x"); check("unknown booking", s == 404, r)
s, r = call("GET", O + "bookings", token=owner); x = next((x for x in r if x["id"] == a), {}); check("mechanic saved on booking", (x.get("mechanicName"), x.get("mechanicPhone")) == ("Ravi", "+919876543211"), x)
s, r = call("GET", "/api/fixkaro/bookings/mine", token=cust); check("customer sees new status", s == 200 and {x["status"] for x in r} == {"completed", "cancelled"}, r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
