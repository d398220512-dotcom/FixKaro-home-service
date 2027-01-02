// Replaces the file of the same name from backend/service-details: the map location.
// Since backend/service-details: list of services and the rating.
// Since backend/visit-pin: arrival PIN, and who cancelled.
// Owner panel routes. Every route checks the role on the server. Handlers are self-contained: PocketBase isolates them.
routerAdd("GET", "/api/fixkaro/owner/bookings", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const rows = e.app.findRecordsByFilter("bookings", "id != ''", "-created", 300, 0);
  const iso = (v) => v.replace(" ", "T");
  return e.json(200, rows.map((b) => ({
    id: b.id, bookingCode: b.getString("bookingCode"), categoryId: b.getString("categoryId"), serviceId: b.getString("serviceId"),
    scheduledAt: iso(b.getString("scheduledAt")), created: iso(b.getString("created")), status: b.getString("status"), amountPaise: b.getInt("agreedAmountPaise"),
    contactName: b.getString("contactName"), contactPhone: b.getString("contactPhone"), addressText: b.getString("addressText"), geo: b.getString("geo"), customerIssue: b.getString("customerIssue"),
    mechanicName: b.getString("mechanicName"), mechanicPhone: b.getString("mechanicPhone"), cancellationReason: b.getString("cancellationReason"), declineNote: b.getString("declineNote"),
    items: b.getString("items") ? JSON.parse(b.getString("items")) : [], rating: b.getInt("rating"), review: b.getString("review"),
    cancelledBy: b.getString("cancelledBy"), visitPin: b.getString("status") === "arrived" ? b.getString("visitPin") : "",
  })));
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/fixkaro/owner/mechanics", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const rows = e.app.findRecordsByFilter("partners", "status = 'approved'", "fullName", 300, 0);
  return e.json(200, rows.map((p) => ({ id: p.getString("user"), name: p.getString("fullName"), phone: p.getString("phone"), skills: p.getString("skills"), city: p.getString("city") })));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/fixkaro/owner/bookings/{id}", (e) => {
  if (e.auth.getString("role") !== "owner") throw new ForbiddenError("Sirf Owner ke liye.");
  const body = e.requestInfo().body || {};
  const str = (v, max) => String(v === undefined || v === null ? "" : v).trim().slice(0, max);
  let b;
  e.app.runInTransaction((tx) => {
  try { b = tx.findRecordById("bookings", e.request.pathValue("id")); } catch (_) { throw new NotFoundError("Booking nahi mili."); }
  if (["completed", "cancelled"].indexOf(b.getString("status")) >= 0) throw new BadRequestError("Yeh booking band ho chuki hai, ab badli nahi ja sakti.");
  const action = str(body.action, 20), now = new Date().toISOString();

  if (action === "assign") {
    let name = str(body.mechanicName, 120), phone = str(body.mechanicPhone, 30).replace(/[\s().-]/g, "");
    const mechanicId = str(body.mechanicId, 40);
    if (mechanicId) {
      const p = tx.findRecordsByFilter("partners", "user = {:u} && status = 'approved'", "", 1, 0, { u: mechanicId });
      if (!p.length) throw new BadRequestError("Yeh partner approved nahi hai.");
      name = p[0].getString("fullName"); phone = p[0].getString("phone");
    } else {
      if (/^0?[6-9][0-9]{9}$/.test(phone) || /^\+?91[6-9][0-9]{9}$/.test(phone)) phone = "+91" + phone.slice(-10);
      else throw new BadRequestError("Mechanic ka sahi 10-digit mobile number bharein.");
    }
    if (!name) throw new BadRequestError("Mechanic ka naam bharein.");
    b.set("mechanic", mechanicId); b.set("mechanicName", name); b.set("mechanicPhone", phone);
    b.set("status", "assigned"); b.set("assignedAt", now); b.set("declineNote", ""); b.set("visitPin", ""); b.set("pinTries", 0); b.set("pinLockedUntil", "");
  } else if (action === "complete") {
    if (!b.getString("mechanicName")) throw new BadRequestError("Pehle mechanic assign karein.");
    b.set("status", "completed"); b.set("completedAt", now);
  } else if (action === "cancel") {
    const reason = str(body.reason, 1000);
    if (!reason) throw new BadRequestError("Cancel karne ka karan likhein.");
    b.set("status", "cancelled"); b.set("cancellationReason", reason); b.set("cancelledBy", "owner");
  } else throw new BadRequestError("Galat action.");
  tx.save(b);
  });
  return e.json(200, { id: b.id, status: b.getString("status") });
}, $apis.requireAuth("users"));
