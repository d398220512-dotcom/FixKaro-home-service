"""Checks the AC and geyser lists and the three removed categories on a throwaway PocketBase copy, with a fake local mail server. Usage: smoke_test.py URL SUPERUSER PASSWORD CONFIG_PATH"""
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
GONE = ["Cook at Home", "Laundry & Ironing", "Kitchen Appliance Repair"]; AC = "AC Repair & Service"
SECTIONS = {"AC General Servicing": 6, "AC Installation & Removal": 6, "AC Gas & Cooling Services": 6, "AC Repair Services": 10, "AC Other Services": 6}
def get(c, t=""):  # the server gives at most 1000 rows in one answer
    rows = {}
    for page in range(1, 20):
        part = call("GET", C + c + f"/records?perPage=500&page={page}", token=t)[1].get("items", []); new = [x for x in part if x["id"] not in rows]
        rows.update((x["id"], x) for x in new)
        if not new or len(part) < 500: break
    return list(rows.values())
cats, servs = get("catalog_categories"), get("catalog_services"); names = [c["name"] for c in cats]; ac = next((c["id"] for c in cats if c["name"] == AC), "x")
mine = [s for s in servs if s["category"] == ac]; count = {}
for x in mine: count[x["section"]] = count.get(x["section"], 0) + 1
check("34 AC services in 5 sections", count == SECTIONS, count); check("each has price, time and details", all(x["price"] > 0 and x["minutes"] > 0 and x["includes"] for x in mine)); check("no service twice", len({x["name"] for x in mine}) == len(mine))
GEY = "Geyser Repair & Service"; gid = next((c["id"] for c in cats if c["name"] == GEY), "x"); gey = [x for x in servs if x["category"] == gid]; gc = {}
for x in gey: gc[x["section"]] = gc.get(x["section"], 0) + 1
check("32 geyser services in 5 sections", gc == {"Geyser Installation Services": 6, "Geyser Repair Services": 8, "Geyser Leakage & Water Services": 6, "Geyser Cleaning & Maintenance": 6, "Geyser Other Services": 6}, gc); check("each geyser service is complete", all(x["price"] > 0 and x["minutes"] > 0 and x["includes"] for x in gey)); check("one geyser category", len([n for n in names if "Geyser" in n]) == 1, names)
LISTS = {"RO & Water Purifier Repair": {"Installation & Shifting": 3, "Servicing & Cleaning": 7, "Filter & Membrane Replacement": 13, "Machine Not Working": 6, "Water Flow & Pressure": 5, "Water Quality & TDS": 8, "Leakage, Overflow & Wastage": 5, "Storage Tank": 4, "Pump & Noise": 4, "Valves & Switches": 8, "Pipes & Tap": 6, "Electrical & PCB": 9, "Repair by Purifier Type": 3, "Service by RO Size": 9, "Office, Shop & Big Plants": 9, "Full Check-up": 1}, "Refrigerator Repair": {"Cooling & Gas": 6, "Thermostat & Temperature": 5, "Ice & Defrost": 5, "Fan, Door & Water": 7, "Electrical & PCB": 8, "Coil & Drain": 4, "Installation & Full Service": 5}, "Washing Machine Repair": {"Common Problems": 12, "Repair by Machine Type": 4, "Motor, Drum & Belt": 12, "Pump, Valve & Pipe": 6, "PCB, Panel & Electrical": 8, "Sensor & Heater": 5, "Door & Detergent Box": 4, "Cleaning & Servicing": 7, "Installation & Uninstallation": 2}, "Electrician": {"Wiring & Faults": 10, "MCB, Board & Earthing": 11, "Switch, Socket & Plug": 10, "Fan": 9, "Light": 17, "Doorbell & Smart Home": 6, "Inverter, UPS & Generator": 10, "Appliance & Motor Wiring": 5, "Inspection & Maintenance": 2}, "Plumbing": {"Taps & Mixer": 11, "Shower & Health Faucet": 8, "Basin & Sink": 8, "Blockage & Drain": 7, "Toilet & Flush": 9, "Pipes & Leakage": 15, "Water Tank": 6, "Motor & Pump": 9, "Water Pressure & Geyser": 5, "Valves & Traps": 11, "Full Plumbing & Sewer Repair": 11}, "Carpenter": {"Door": 14, "Door Lock & Hardware": 8, "Window": 9, "Cupboard & Wardrobe": 10, "Kitchen Cabinet": 9, "Shelf & TV Unit": 8, "Bed & Sofa": 8, "Table & Chair": 8, "Drawer": 4, "Furniture Assembly & Care": 12, "Partition, Floor & Ceiling": 8, "Glass & Maintenance": 2}, "Painting": {"Rooms & Full Home": 11, "Outside, Stairs & Parking": 9, "Door, Window & Metal": 16, "Texture, Design & Wallpaper": 7, "Putty, Primer & Wall Repair": 13, "Waterproofing & Damp": 8, "Ceiling": 9, "By Paint Type": 10, "Wood Polish & Furniture": 4, "Floor Coating": 4, "Office, Shop & Building": 9}, "Home Cleaning": {"Full Home": 13, "Bathroom & Toilet": 8, "Kitchen": 9, "Rooms, Balcony & Terrace": 6, "Floor & Tile": 7, "Sofa, Bed & Carpet": 11, "Window & Door": 7, "Fan, Light & Wall": 11, "Furniture & Storage": 7, "Appliances": 5, "Water Tank": 4, "Office, Shop & Building": 12, "After Work & Sanitization": 6, "Daily Home Care": 6}, "Home Decor": {"Rooms & Full Home": 14, "Wall Panels & Wallpaper": 9, "Frames, Mirrors & Wall Art": 9, "Ceiling Decoration": 6, "Lights": 7, "Curtains, Blinds & Windows": 7, "Entrance & Doors": 4, "Furniture, Sofa & TV": 9, "Kitchen & Bathroom": 7, "Plants & Garden": 7, "Pooja Room": 3, "Partitions & Shelves": 9, "Style & Theme": 12, "Festival & Function": 10, "Planning & Advice": 5}, "Glass Installation & Repair": {"Window & Door Glass": 12, "Types of Glass": 15, "Partition, Shower & Bathroom": 7, "Glass Doors & Fittings": 10, "Railing, Balcony & Roof": 7, "Table, Shelf & Cabinet": 7, "Mirrors": 6, "Cutting, Drilling & Frame": 6, "Sealing & Repair": 7, "Glass Cleaning": 5, "Glass Films": 4, "Glass Tiles & Kitchen": 7, "Shop & Office": 7}, "CCTV & Smart Home": {"Camera Installation": 14, "Camera Fitting & Shifting": 4, "Home, Office & Shop CCTV": 8, "DVR, NVR & Hard Disk": 9, "Power, Cable & Wiring": 10, "Phone, Internet & Settings": 10, "CCTV Repair": 10, "Cleaning & Maintenance": 6, "Door Phone, Intercom & Doorbell": 6}, "Solar Services": {"New Solar System": 8, "Panel Replacement & Shifting": 4, "Cleaning & Servicing": 5, "Testing & Inspection": 12, "Connector & Junction Box": 4, "Structure & Alignment": 3, "Earthing & Surge Protection": 11, "Inverter": 4, "Battery & Charge Controller": 8, "Net Meter & Monitoring": 4, "Fault Repair": 5, "ACDB & DCDB Box": 3, "Solar Pump, Lights & Water Heater": 7, "Yearly Maintenance": 2}, "Lift & Elevator Services": {"New Lift": 2, "Lift Repair Visit": 8, "Breakdown & Stuck Lift": 2, "Lift Maintenance": 7, "Yearly Contract (AMC)": 2, "Maintenance by Lift Type": 10, "Motor & Gearbox": 4, "Controller & PCB": 7, "Electrical": 6, "Lift Doors": 9, "Cabin, Lights & Buttons": 9, "Sensors & Switches": 4, "Alarm, Intercom & Backup": 6, "Brake, Rope & Rails": 13, "Hydraulic Lift": 4, "Inspection & Testing": 5, "Pit & Machine Room Cleaning": 2}, "TV Repair & Installation": {"TV Installation": 9, "Stand, Bracket & Cable": 5, "Repair by TV Type": 12, "Picture Problems": 9, "Screen, Panel & Backlight": 5, "Boards & PCB": 10, "Sound & Speaker": 7, "Ports, Buttons & Remote": 9, "Wi-Fi, Bluetooth & Network": 3, "Software": 6, "Power Problems": 3, "Set-Top Box, DTH & Channels": 7, "Apps & Streaming": 9, "Cleaning, Check-up & Maintenance": 6}, "Air Cooler Repair": {"Full Service & Pads": 3, "Fan Repair & Problems": 11, "Fan Repair by Cooler Type": 8, "Fan & Blade": 7, "Motor & Bearing": 6, "Electrical": 9, "Mounting, Grill & Belt": 5, "Cleaning & Servicing": 6}}
_, owner, _ = user("owner"); allc, alls = get("catalog_categories", owner), get("catalog_services", owner); LIFT = "Lift & Elevator Services"
for cn, want in LISTS.items():
    i = next((c["id"] for c in allc if c["name"] == cn), "x"); own = [x for x in (alls if cn == LIFT else servs) if x["category"] == i and not x["hidden"]]; n = {}
    for x in own: n[x["section"]] = n.get(x["section"], 0) + 1
    check(f"{cn}: {sum(want.values())} services in {len(want)} sections", n == want, n); check(cn + ": each is complete, none twice", len({x["name"] for x in own}) == len(own) and all(x["price"] > 0 and x["minutes"] > 0 and x["includes"] for x in own))
check("three categories are off the site", not [n for n in GONE if n in names], names); check("other categories stay", "Plumbing" in names and "Electrician" in names, names)
check("lift category is hidden until the Owner shows it", LIFT in [c["name"] for c in allc] and LIFT not in names, names); check("more than 1000 services on the site", len(servs) > 1000, len(servs)); check("nothing was deleted", all(n in [c["name"] for c in allc] for n in GONE) and len(alls) > len(servs), len(alls))
cid, cust, _ = user("customer", ""); call("POST", C + "customer_profiles/records", {"user": cid, "fullName": "Smoke Customer", "phone": "+919876543210"}, cust)
def book(cat, items): return call("POST", "/api/fixkaro/bookings/create", {"categoryId": cat, "items": [{"serviceId": n, "qty": 1} for n in items], "scheduledAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() + 86400)), "address": "12 Test Street", "city": "Hyderabad", "state": "Telangana", "pincode": "500080"}, cust)
price = {x["name"]: x["price"] for x in mine}; two = ["Split AC General Service", "AC Stabilizer Installation"]
s, r = book(AC, two); check("new AC services can be booked", s == 200 and r.get("amountPaise") == sum(price.get(n, 0) for n in two) * 100, r); s, r = book(GEY, ["Heating Element Replacement", "Geyser Descaling"]); gp = {x["name"]: x["price"] for x in gey}; check("geyser services can be booked", s == 200 and r.get("amountPaise") == (gp["Heating Element Replacement"] + gp["Geyser Descaling"]) * 100, r)
def customer():
    i, t, _ = user("customer", ""); call("POST", C + "customer_profiles/records", {"user": i, "fullName": "Smoke Customer", "phone": "+919876543210"}, t); return t
for k, cn in enumerate(x for x in LISTS if x != LIFT):
    if k % 4 == 0: cust = customer()  # one customer can only have 10 open requests
    i = next((c["id"] for c in cats if c["name"] == cn), "x"); pick = [x for x in servs if x["category"] == i][-2:]
    s, r = book(cn, [x["name"] for x in pick]); check(cn + ": can be booked", s == 200 and r.get("amountPaise") == sum(x["price"] for x in pick) * 100, r)
s, r = book("Cook at Home", ["Breakfast Cook"]); check("a removed service cannot be booked", s >= 400, r)
print("ALL TESTS PASSED" if not failed else f"{failed} TEST(S) FAILED"); sys.exit(bool(failed))
