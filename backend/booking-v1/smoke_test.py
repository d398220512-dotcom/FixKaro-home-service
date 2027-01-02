"""Books a service end to end against a throwaway PocketBase copy. Usage: smoke_test.py URL SUPERUSER_EMAIL SUPERUSER_PASSWORD"""
import json, secrets, sys, time, urllib.error, urllib.request
BASE, SU, SUPW = sys.argv[1:4]
assert BASE.startswith("http://127.0.0.1:"), "only ever run against a local test copy"

def call(method, path, body=None, token=None):
    req = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    if token: req.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(req, timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")

failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:300]))
    failed += not ok

s, prices = call("GET", "/api/fixkaro/prices/active")
check("prices load", s == 200 and len(prices) == 77 and any(p["serviceId"] == "AC Gas Refill" and p["amountPaise"] == 180000 for p in prices), (s, str(prices)))
check("booking needs login", call("GET", "/api/fixkaro/bookings/mine")[0] == 401)
s, su = call("POST", "/api/collections/_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, su)
admin = su.get("token")

def user(role):
    email, pw = f"smoke-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", "/api/collections/users/records", {"email": email, "password": pw, "passwordConfirm": pw, "name": "Smoke Test", "role": role, "verified": True}, admin)
    s2, a = call("POST", "/api/collections/users/auth-with-password", {"identity": email, "password": pw})
    check(f"{role} test account", s == 200 and s2 == 200, (u, a))
    return u.get("id"), a.get("token")

uid, cust = user("customer"); _, other = user("customer"); _, owner = user("owner")
when = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400))
req = {"categoryId": "AC Repair & Service", "serviceId": "AC Gas Refill", "scheduledAt": when, "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080", "customerIssue": "test", "amountPaise": 1}
create = "/api/fixkaro/bookings/create"
s, r = call("POST", create, req, cust); check("no phone: asks for profile", s == 400 and "Profile" in r["message"], r)
s, r = call("POST", "/api/collections/customer_profiles/records", {"user": uid, "fullName": "Smoke Test", "phone": "+919876543210"}, cust); check("customer saves own profile", s == 200, r)
s, r = call("POST", create, {**req, "pincode": "12"}, cust); check("bad PIN refused", s == 400, r)
s, r = call("POST", create, {**req, "scheduledAt": "2020-01-01T00:00:00Z"}, cust); check("past date refused", s == 400, r)
s, b = call("POST", create, req, cust); check("booking saved at server price", s == 200 and b.get("amountPaise") == 180000, b)
s, mine = call("GET", "/api/fixkaro/bookings/mine", token=cust); check("booking shows in My Bookings", s == 200 and len(mine) == 1 and mine[0]["addressText"].startswith("12 Test Street"), mine)
s, r = call("GET", "/api/fixkaro/bookings/mine", token=other); check("other customer cannot see it", s == 200 and r == [], r)
s, r = call("GET", "/api/collections/bookings/records", token=other); check("other customer cannot list it", s == 200 and r["items"] == [], r)
change = {"categoryId": req["categoryId"], "serviceId": req["serviceId"], "amountPaise": 200000}
s, r = call("POST", "/api/fixkaro/prices/owner-change", change, cust); check("customer cannot change price", s == 403, r)
s, r = call("POST", "/api/fixkaro/prices/owner-change", change, owner); check("owner changes price", s == 200, r)
s, b2 = call("POST", create, req, cust); check("new booking uses new price", s == 200 and b2.get("amountPaise") == 200000, b2)
s, mine = call("GET", "/api/fixkaro/bookings/mine", token=cust); check("old booking keeps old price", s == 200 and sorted(x["amountPaise"] for x in mine) == [180000, 200000], mine)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
