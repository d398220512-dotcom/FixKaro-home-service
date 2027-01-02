"""Checks the homepage record on a throwaway PocketBase copy. Usage: smoke_test.py URL SUPERUSER PASSWORD"""
import json, secrets, sys, urllib.error, urllib.request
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
C = "/api/collections/"
s, r = call("POST", C + "_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); admin = r.get("token", "")
def user(role):
    mail, pw = f"smoke-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", C + "users/records", {"email": mail, "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": role}, admin)
    s2, a = call("POST", C + "users/auth-with-password", {"identity": mail, "password": pw}); check(role + " test account", s == s2 == 200, (u, a)); return a.get("token", "")
cust, owner = user("customer"), user("owner")
s, r = call("GET", C + "site_home/records"); rows = r.get("items", []); check("homepage record is public", s == 200 and len(rows) == 1 and rows[0]["whatsapp"] == "+919570159633", r)
P = C + "site_home/records"; one = P + "/" + rows[0]["id"]
check("customer and visitor cannot edit", all(call("PATCH", one, {"titleTop": "x"}, t)[0] in (400, 401, 403, 404) for t in (cust, "")))
s, r = call("PATCH", one, {"titleTop": "Smoke title"}, owner); check("owner edits", s == 200 and r["titleTop"] == "Smoke title", r)
check("no second record", call("POST", P, {"titleTop": "x"}, owner)[0] in (400, 403))
s, r = call("GET", C + "catalog_categories/records?perPage=200&sort=sortOrder", token=owner); names = [x["name"] for x in r["items"]]; check("category order", s == 200 and names[:3] == ["Home Cleaning", "AC Repair & Service", "Refrigerator Repair"], names)
s, r = call("GET", "/api/fixkaro/prices/active"); check("prices still work", s == 200 and len(r) > 50, r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
