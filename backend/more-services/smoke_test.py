"""Checks the added services on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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
NEW = {"Pest Control": 6, "Salon for Women": 8, "Salon for Men": 6, "Kitchen Appliance Repair": 7, "Geyser Repair": 6, "TV Repair & Installation": 6, "CCTV & Smart Home": 6, "Laptop & Computer Repair": 6, "Mobile Phone Repair": 5, "Inverter & Battery": 5, "Packers & Movers": 6, "Car & Bike Wash": 5, "Gardening": 6, "Laundry & Ironing": 6, "Cook at Home": 5, "Party Decoration": 6, "Pet Grooming": 5, "Home Decor": 5}
AGAIN = ["RO & Water Purifier Repair", "Other Home Repairs & Maintenance"]
get = lambda c: call("GET", C + c + "/records?perPage=1000")[1].get("items", [])
cats, servs = get("catalog_categories"), get("catalog_services"); ids = {c["name"]: c["id"] for c in cats}
count = lambda n: len([s for s in servs if s["category"] == ids.get(n)])
check("new categories are public", all(n in ids for n in NEW), [n for n in NEW if n not in ids]); check("each has its services", all(count(n) >= k for n, k in NEW.items()), {n: count(n) for n in NEW})
check("RO and other repairs shown", all(n in ids for n in AGAIN), list(ids)); check("old services are still there", all(count(n) > 0 for n in ("AC Repair & Service", "Electrician", "Plumbing")), {n: count(n) for n in ids}); check("every price is usable", all(s["price"] >= 1 for s in servs))
cid, cust, _ = user("customer", ""); call("POST", C + "customer_profiles/records", {"user": cid, "fullName": "Smoke Customer", "phone": "+919876543210"}, cust)
one = next((s for s in servs if s["category"] == ids.get("Pest Control")), {})
s, b = call("POST", "/api/fixkaro/bookings/create", {"categoryId": "Pest Control", "serviceId": one.get("name"), "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust); check("a new service can be booked at its price", s == 200 and b.get("amountPaise") == one.get("price", 0) * 100, b)
pid, part, _ = user("mechanic", ""); s, p = call("POST", C + "partners/records", {"user": pid, "fullName": "Smoke", "phone": "+919876543211", "city": "Hyderabad", "skills": ", ".join(ids), "experienceYears": 4, "documentType": "pan", "consent": "true", "status": "pending"}, part, PDF); check("a partner can choose every kind of work", s == 200, p)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
