// FixKaro booking v1 routes. Needs the collections from 1798830000_fixkaro_booking_v1.js.
// PocketBase runs each handler in its own isolated context, so every handler below is self-contained:
// do not move shared helpers to the top of this file, handlers cannot see them.

// Current approved prices, readable by everyone.
routerAdd("GET", "/api/fixkaro/prices/active", (e) => {
  const rows = e.app.findRecordsByFilter("price_records", "status = 'approved' && mechanic = '' && effectiveAt <= @now", "-effectiveAt", 1000, 0);
  return e.json(200, rows.map((r) => ({
    id: r.id, categoryId: r.getString("categoryId"), serviceId: r.getString("serviceId"), amountPaise: r.getInt("amountPaise"),
    source: "catalog", status: "approved", mechanic: "", effectiveAt: r.getString("effectiveAt").replace(" ", "T"),
  })));
});

// Customer creates a booking. Price, customer, name and phone come from the server, never from the browser.
routerAdd("POST", "/api/fixkaro/bookings/create", (e) => {
  if (e.auth.getString("role") !== "customer") throw new ForbiddenError("Booking ke liye Customer account se login karein.");
  const body = e.requestInfo().body || {};
  const str = (v, max) => String(v === undefined || v === null ? "" : v).trim().slice(0, max);
  const categoryId = str(body.categoryId, 100), serviceId = str(body.serviceId, 120);
  const line1 = str(body.address, 500), city = str(body.city, 100), state = str(body.state, 100), pincode = str(body.pincode, 10);
  const when = Date.parse(str(body.scheduledAt, 40));
  if (!categoryId || !serviceId) throw new BadRequestError("Service chunein.");
  if (!Number.isFinite(when) || when <= Date.now()) throw new BadRequestError("Aane wale samay ki date aur time chunein.");
  if (!line1 || !city || !state) throw new BadRequestError("Poora address, city aur state bharein.");
  if (!/^[1-9][0-9]{5}$/.test(pincode)) throw new BadRequestError("Sahi 6-digit PIN code bharein.");

  const profiles = e.app.findRecordsByFilter("customer_profiles", "user = {:u}", "", 1, 0, { u: e.auth.id });
  const name = profiles.length ? profiles[0].getString("fullName") : "";
  const phone = profiles.length ? profiles[0].getString("phone") : "";
  if (!name || !phone) throw new BadRequestError("Pehle Profile mein apna naam aur mobile number save karein.");

  const prices = e.app.findRecordsByFilter("price_records",
    "categoryId = {:c} && serviceId = {:s} && status = 'approved' && mechanic = '' && effectiveAt <= @now", "-effectiveAt", 1, 0, { c: categoryId, s: serviceId });
  if (!prices.length) throw new BadRequestError("Is service ka approved price abhi uplabdh nahi hai.");
  const amount = prices[0].getInt("amountPaise");

  const open = e.app.findRecordsByFilter("bookings", "customer = {:u} && status = 'requested'", "", 10, 0, { u: e.auth.id });
  if (open.length >= 10) throw new BadRequestError("Aapki 10 booking requests pehle se pending hain. FixKaro support se sampark karein.");

  const code = "FK-" + $security.randomStringWithAlphabet(8, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
  let id = "";
  e.app.runInTransaction((tx) => {
    const address = new Record(tx.findCollectionByNameOrId("customer_addresses"), {
      customer: e.auth.id, label: "Booking address", recipientName: name, phone: phone, line1: line1, city: city, state: state, pincode: pincode,
    });
    tx.save(address);
    const booking = new Record(tx.findCollectionByNameOrId("bookings"), {
      bookingCode: code, customer: e.auth.id, address: address.id, categoryId: categoryId, serviceId: serviceId,
      scheduledAt: new Date(when).toISOString(), status: "requested", quotedAmountPaise: amount, agreedAmountPaise: amount, paymentStatus: "unpaid",
      contactName: name, contactPhone: phone, addressText: line1 + ", " + city + ", " + state + " - " + pincode, customerIssue: str(body.customerIssue, 3000),
    });
    tx.save(booking);
    id = booking.id;
  });
  return e.json(200, { id: id, bookingCode: code, status: "requested", amountPaise: amount });
}, $apis.requireAuth("users"));

// Customer sees only their own bookings.
routerAdd("GET", "/api/fixkaro/bookings/mine", (e) => {
  if (e.auth.getString("role") !== "customer") throw new ForbiddenError("Customer account se login karein.");
  const rows = e.app.findRecordsByFilter("bookings", "customer = {:u}", "-created", 100, 0, { u: e.auth.id });
  return e.json(200, rows.map((b) => ({
    id: b.id, bookingCode: b.getString("bookingCode"), categoryId: b.getString("categoryId"), serviceId: b.getString("serviceId"),
    scheduledAt: b.getString("scheduledAt").replace(" ", "T"), status: b.getString("status"), amountPaise: b.getInt("agreedAmountPaise"),
    addressText: b.getString("addressText"), mechanicId: b.getString("mechanic") || null, paymentStatus: b.getString("paymentStatus"),
  })));
}, $apis.requireAuth("users"));

// Owner changes a price. The old price stays in history; existing bookings keep the price they were made at.
routerAdd("POST", "/api/fixkaro/prices/owner-change", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner price badal sakta hai.");
  const body = e.requestInfo().body || {};
  const categoryId = String(body.categoryId || "").trim(), serviceId = String(body.serviceId || "").trim(), amount = Number(body.amountPaise);
  if (body.mechanicId) throw new BadRequestError("Mechanic-specific price abhi uplabdh nahi hai.");
  if (!categoryId || !serviceId || !Number.isInteger(amount) || amount <= 0 || amount > 100000000) throw new BadRequestError("Service aur sahi price bharein.");
  let id = "";
  e.app.runInTransaction((tx) => {
    const old = tx.findRecordsByFilter("price_records", "categoryId = {:c} && serviceId = {:s} && status = 'approved' && mechanic = ''", "", 100, 0, { c: categoryId, s: serviceId });
    if (!old.length) throw new BadRequestError("Yeh service price list mein nahi hai.");
    for (const r of old) { r.set("status", "superseded"); tx.save(r); }
    const record = new Record(tx.findCollectionByNameOrId("price_records"), {
      categoryId: categoryId, serviceId: serviceId, amountPaise: amount, source: "catalog", status: "approved", approvedBy: e.auth.id, effectiveAt: new Date().toISOString(),
    });
    tx.save(record);
    id = record.id;
  });
  return e.json(200, { id: id, status: "approved" });
}, $apis.requireAuth("users"));
