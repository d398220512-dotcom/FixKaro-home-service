"""Checks catalog, photos, banners and booking prices on a throwaway PocketBase copy. Usage: smoke_test.py URL SUPERUSER PASSWORD"""
import json, secrets, struct, sys, time, urllib.error, urllib.parse, urllib.request, zlib
BASE, SU, SUPW = sys.argv[1:4]
assert BASE.startswith("http://127.0.0.1:"), "only ever run against a local test copy"
def call(method, path, body=None, token="", png=None):
    h = {"Authorization": token}; data = None
    if png is not None:
        b = secrets.token_hex(12); h["Content-Type"] = "multipart/form-data; boundary=" + b
        data = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in (body or {}).items())
        data += f'--{b}\r\nContent-Disposition: form-data; name="photo"; filename="p.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + png + f"\r\n--{b}--\r\n".encode()
    elif body is not None: h["Content-Type"] = "application/json"; data = json.dumps(body).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(BASE + path, method=method, data=data, headers=h), timeout=15) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else "  -> " + str(detail)[:400])); failed += not ok
def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
PNG = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 64, 48, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress((b"\0" + b"\xf0\x78\x24" * 64) * 48)) + chunk(b"IEND", b"")
C = "/api/collections/"
s, r = call("POST", C + "_superusers/auth-with-password", {"identity": SU, "password": SUPW}); check("test admin login", s == 200, r); admin = r.get("token", "")
def user(role):
    mail, pw = f"smoke-{secrets.token_hex(5)}@example.com", secrets.token_urlsafe(12)
    s, u = call("POST", C + "users/records", {"email": mail, "password": pw, "passwordConfirm": pw, "name": "Smoke", "role": role}, admin)
    s2, a = call("POST", C + "users/auth-with-password", {"identity": mail, "password": pw}); check(role + " test account", s == s2 == 200, (u, a)); return u.get("id"), a.get("token", "")
uid, cust = user("customer"); _, owner = user("owner")
call("POST", C + "customer_profiles/records", {"user": uid, "fullName": "Smoke", "phone": "+919876543210"}, cust)
s, cats = call("GET", C + "catalog_categories/records?perPage=200&sort=sortOrder"); s2, svcs = call("GET", C + "catalog_services/records?perPage=500&sort=sortOrder")
s3, old = call("GET", C + "price_records/records?perPage=500&filter=" + urllib.parse.quote("status='approved'"), token=admin)
name = {c["id"]: c["name"] for c in cats.get("items", [])}
new = {(name.get(x["category"]), x["name"]): x["price"] * 100 for x in svcs.get("items", [])}
check("all services copied with current prices", s == s2 == s3 == 200 and len(new) >= 70 and new == {(x["categoryId"], x["serviceId"]): x["amountPaise"] for x in old["items"]}, (len(new), s, s2, s3))
s, active = call("GET", "/api/fixkaro/prices/active"); check("website price list matches", s == 200 and {(x["categoryId"], x["serviceId"]): x["amountPaise"] for x in active} == new, active)
cat = cats["items"][0]; svc = next(x for x in svcs["items"] if x["category"] == cat["id"]); P = C + "catalog_services/records"
fresh = {"category": cat["id"], "name": "Smoke Service", "price": 777}
check("customer and visitor cannot edit", all(call("POST", P, fresh, t)[0] in (400, 401, 403) and call("PATCH", f"{P}/{svc['id']}", {"price": 1}, t)[0] in (401, 403, 404) for t in (cust, "")))
s, n = call("POST", P, fresh, owner, PNG); check("owner adds service with photo", s == 200 and n.get("photo"), n)
with_photo = f"/api/files/catalog_services/{n.get('id')}/{n.get('photo')}?thumb=600x400"
try: ok = urllib.request.urlopen(BASE + with_photo, timeout=15).headers["Content-Type"].startswith("image/")
except Exception as e: ok = e
check("photo opens for everyone", ok is True, ok)
when = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400))
book = lambda: call("POST", "/api/fixkaro/bookings/create", {"categoryId": cat["name"], "serviceId": "Smoke Service", "scheduledAt": when, "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust)
s, b = book(); check("new service can be booked", s == 200 and b.get("amountPaise") == 77700, b)
s, r = call("PATCH", f"{P}/{n['id']}", {"price": 888}, owner); s2, b = book(); check("price change used in booking", s == s2 == 200 and b.get("amountPaise") == 88800, (r, b))
s, r = call("PATCH", f"{P}/{n['id']}", {"hidden": True}, owner); s2, b = book(); check("switched-off service cannot be booked", s == 200 and s2 == 400, b)
check("switched-off service is not public", call("GET", f"{P}/{n['id']}")[0] == 404)
s, r = call("POST", P, {**fresh, "name": "Free", "price": 0}, owner); check("zero price refused", s == 400, r)
s, mine = call("GET", "/api/fixkaro/bookings/mine", token=cust); check("old bookings keep their price", s == 200 and sorted(x["amountPaise"] for x in mine) == [77700, 88800] and "mechanicName" in mine[0], mine)
s, bn = call("POST", C + "catalog_banners/records", {"title": "Smoke Offer", "service": svc["id"]}, owner, PNG); check("owner adds banner", s == 200, bn)
check("customer cannot add banner", call("POST", C + "catalog_banners/records", {"title": "x"}, cust, PNG)[0] in (400, 403))
s, r = call("GET", C + "catalog_banners/records"); check("banner is public", any(x["title"] == "Smoke Offer" for x in r.get("items", [])), r)
check("owner deletes banner", call("DELETE", C + "catalog_banners/records/" + bn.get("id", "x"), token=owner)[0] == 204)
s, r = call("PATCH", C + "catalog_categories/records/" + cat["id"], {}, owner, PNG); check("category photo", s == 200 and r.get("photo"), r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
