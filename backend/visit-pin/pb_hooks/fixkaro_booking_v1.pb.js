// Replaces the file of the same name from backend/catalog: the customer also sees the arrival PIN.
// FixKaro booking routes. Since backend/catalog:
// prices now come from catalog_services, the one place the Owner edits. Needs 1798860000_fixkaro_catalog.js.
// PocketBase runs each handler in its own isolated context, so every handler below is self-contained:
// do not move shared helpers to the top of this file, handlers cannot see them.

// Current approved prices, readable by everyone.
routerAdd("GET", "/api/fixkaro/prices/active", (e) => {
  const names = {};
  for (const c of e.app.findRecordsByFilter("catalog_categories", "hidden = false", "", 500, 0)) names[c.id] = c.getString("name");
  const rows = e.app.findRecordsByFilter("catalog_services", "hidden = false && category.hidden = false", "sortOrder", 2000, 0);
  return e.json(200, rows.map((r) => ({
    id: r.id, categoryId: names[r.getString("category")], serviceId: r.getString("name"), amountPaise: r.getInt("price") * 100,
    source: "catalog", status: "approved", mechanic: "", effectiveAt: r.getString("created").replace(" ", "T"),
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

  const found = e.app.findRecordsByFilter("catalog_services", "category.name = {:c} && name = {:s} && hidden = false && category.hidden = false", "", 1, 0, { c: categoryId, s: serviceId });
  if (!found.length) throw new BadRequestError("Yeh service abhi uplabdh nahi hai.");
  const amount = found[0].getInt("price") * 100;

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
    mechanicName: b.getString("mechanicName"), mechanicPhone: b.getString("mechanicPhone"), cancellationReason: b.getString("cancellationReason"),
    // Shown only while the partner is at the door, so nobody can ask for it earlier.
    visitPin: b.getString("status") === "arrived" ? b.getString("visitPin") : "",
  })));
}, $apis.requireAuth("users"));

// Owner changes a price (kept for older pages; the panel edits catalog_services directly). Existing bookings keep their price.
routerAdd("POST", "/api/fixkaro/prices/owner-change", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner price badal sakta hai.");
  const body = e.requestInfo().body || {};
  const categoryId = String(body.categoryId || "").trim(), serviceId = String(body.serviceId || "").trim(), amount = Number(body.amountPaise);
  if (!categoryId || !serviceId || !Number.isInteger(amount) || amount < 100 || amount % 100 || amount > 100000000) throw new BadRequestError("Service aur sahi price bharein.");
  const found = e.app.findRecordsByFilter("catalog_services", "category.name = {:c} && name = {:s}", "", 1, 0, { c: categoryId, s: serviceId });
  if (!found.length) throw new BadRequestError("Yeh service list mein nahi hai.");
  found[0].set("price", amount / 100);
  e.app.save(found[0]);
  return e.json(200, { id: found[0].id, status: "approved" });
}, $apis.requireAuth("users"));
