// Replaces the file of the same name from backend/service-details: a booking can carry the map location of the home.
// Since backend/service-details: one booking can hold several services of a category, and can be rated.
// Since backend/visit-pin: the customer also sees the arrival PIN.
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
  const categoryId = str(body.categoryId, 100);
  // items: [{ serviceId, qty }]. Pages opened before this change send one serviceId.
  const wanted = [], list = body.items;
  if (list && typeof list === "object") for (let i = 0; i < Math.min(30, Number(list.length) || 0); i++) wanted.push({ name: str((list[i] || {}).serviceId, 120), qty: Number((list[i] || {}).qty) });
  else wanted.push({ name: str(body.serviceId, 120), qty: 1 });
  const line1 = str(body.address, 500), city = str(body.city, 100), state = str(body.state, 100), pincode = str(body.pincode, 10);
  // "lat,lng" from the customer's phone. Optional: a wrong or missing one never stops a booking.
  const at = str(body.geo, 40).match(/^(\d{1,2}(?:\.\d{1,7})?),(\d{2,3}(?:\.\d{1,7})?)$/);
  const geo = at && Number(at[1]) >= 6 && Number(at[1]) <= 38 && Number(at[2]) >= 68 && Number(at[2]) <= 98 ? at[0] : "";
  const when = Date.parse(str(body.scheduledAt, 40));
  if (!categoryId || !wanted.length || wanted.some((x) => !x.name)) throw new BadRequestError("Service chunein.");
  if (wanted.length > 15 || wanted.some((x, i) => !Number.isInteger(x.qty) || x.qty < 1 || x.qty > 10 || wanted.findIndex((y) => y.name === x.name) !== i)) throw new BadRequestError("Ek booking mein 15 services aur har service 10 baar tak le sakte hain.");
  if (!Number.isFinite(when) || when <= Date.now()) throw new BadRequestError("Aane wale samay ki date aur time chunein.");
  if (!line1 || !city || !state) throw new BadRequestError("Poora address, city aur state bharein.");
  if (!/^[1-9][0-9]{5}$/.test(pincode)) throw new BadRequestError("Sahi 6-digit PIN code bharein.");

  const profiles = e.app.findRecordsByFilter("customer_profiles", "user = {:u}", "", 1, 0, { u: e.auth.id });
  const name = profiles.length ? profiles[0].getString("fullName") : "";
  const phone = profiles.length ? profiles[0].getString("phone") : "";
  if (!name || !phone) throw new BadRequestError("Pehle Profile mein apna naam aur mobile number save karein.");

  const items = wanted.map((x) => {
    const found = e.app.findRecordsByFilter("catalog_services", "category.name = {:c} && name = {:s} && hidden = false && category.hidden = false", "", 1, 0, { c: categoryId, s: x.name });
    if (!found.length) throw new BadRequestError(x.name + " abhi uplabdh nahi hai. Ise hatakar dobara try karein.");
    return { name: x.name, qty: x.qty, pricePaise: found[0].getInt("price") * 100 };
  });
  const amount = items.reduce((sum, x) => sum + x.pricePaise * x.qty, 0);
  // A short title for lists and emails; the full list is in items.
  const label = (x) => x.name + (x.qty > 1 ? " x" + x.qty : "");
  let serviceId = items.map(label).join(", ");
  if (serviceId.length > 110) serviceId = label(items[0]).slice(0, 90) + (items.length > 1 ? " + " + (items.length - 1) + " aur" : "");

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
      contactName: name, contactPhone: phone, addressText: line1 + ", " + city + ", " + state + " - " + pincode, customerIssue: str(body.customerIssue, 3000), items: JSON.stringify(items), geo: geo,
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
    addressText: b.getString("addressText"), geo: b.getString("geo"), mechanicId: b.getString("mechanic") || null, paymentStatus: b.getString("paymentStatus"),
    mechanicName: b.getString("mechanicName"), mechanicPhone: b.getString("mechanicPhone"), cancellationReason: b.getString("cancellationReason"),
    items: b.getString("items") ? JSON.parse(b.getString("items")) : [], rating: b.getInt("rating"), review: b.getString("review"),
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

// The customer rates a finished booking. It can be corrected later.
routerAdd("POST", "/api/fixkaro/bookings/{id}/rating", (e) => {
  if (e.auth.getString("role") !== "customer") throw new ForbiddenError("Customer account se login karein.");
  const body = e.requestInfo().body || {}, score = Number(body.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new BadRequestError("1 se 5 star chunein.");
  e.app.runInTransaction((tx) => {
    let b;
    try { b = tx.findRecordById("bookings", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Booking nahi mili."); }
    if (b.getString("customer") !== e.auth.id) throw new NotFoundError("Booking nahi mili.");
    if (b.getString("status") !== "completed") throw new BadRequestError("Kaam poora hone ke baad hi rating de sakte hain.");
    b.set("rating", score); b.set("review", String(body.comment || "").trim().slice(0, 500));
    tx.save(b);
  });
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// Real averages only, from finished bookings. No names and no review text.
routerAdd("GET", "/api/fixkaro/ratings", (e) => {
  const services = {}, categories = {};
  const add = (to, key, score) => { const x = to[key] || (to[key] = { sum: 0, count: 0 }); x.sum += score; x.count++; };
  for (const b of e.app.findRecordsByFilter("bookings", "rating > 0 && status = 'completed'", "-created", 20000, 0)) {
    const category = b.getString("categoryId"), items = b.getString("items") ? JSON.parse(b.getString("items")) : [{ name: b.getString("serviceId") }];
    add(categories, category, b.getInt("rating"));
    for (const x of items) add(services, category + "|" + x.name, b.getInt("rating"));
  }
  const out = (from) => { const r = {}; for (const k in from) r[k] = { average: Math.round(from[k].sum / from[k].count * 10) / 10, count: from[k].count }; return r; };
  return e.json(200, { services: out(services), categories: out(categories) });
});
