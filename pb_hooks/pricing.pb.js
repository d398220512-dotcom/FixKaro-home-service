// FixKaro trusted pricing API for PocketBase.
// Install this file in the PocketBase pb_hooks directory and create the collections
// described in docs/POCKETBASE_OWNER_SETUP.md before enabling the routes.

function fkRequireRole(e, role) {
  if (!e.auth || e.auth.get("role") !== role) {
    throw new ForbiddenError("This action is not allowed for this account.");
  }
  if (role === "mechanic") {
    const profiles = e.app.findRecordsByFilter("mechanic_profiles", "user = {:uid}", "", 1, 0, { uid: e.auth.id });
    if (!profiles.length || profiles[0].get("approvalStatus") !== "approved") {
      throw new ForbiddenError("Mechanic pricing access is available only after Owner approval.");
    }
  }
}

function fkReadBody(e, defaults) {
  const data = new DynamicModel(defaults);
  e.bindBody(data);
  return data;
}

function fkValidatePrice(data) {
  if (!data.categoryId || !data.serviceId ||
      !Number.isSafeInteger(data.amountPaise) || data.amountPaise <= 0) {
    throw new BadRequestError("A service and a positive integer amount in paise are required.");
  }
}

function fkCreateAudit(txApp, actor, action, entityId, summary, entityName) {
  const collection = txApp.findCollectionByNameOrId("audit_logs");
  const record = new Record(collection);
  record.set("actor", actor);
  record.set("action", action);
  record.set("entity", entityName || "price_records");
  record.set("entityId", entityId);
  record.set("summary", summary);
  txApp.save(record);
}

function fkSupersedePrior(txApp, categoryId, serviceId, mechanicId, exceptId, actor, newAmountPaise) {
  const records = txApp.findRecordsByFilter(
    "price_records",
    'categoryId = {:categoryId} && serviceId = {:serviceId} && status = "approved"',
    "-effectiveAt",
    500,
    0,
    { categoryId: categoryId, serviceId: serviceId }
  );
  for (const old of records) {
    if (old.id === exceptId) continue;
    if ((old.get("mechanic") || "") !== (mechanicId || "")) continue;
    old.set("status", "superseded");
    txApp.save(old);
    fkCreateAudit(txApp, actor, "price.superseded", old.id,
      JSON.stringify({ categoryId: categoryId, serviceId: serviceId, mechanicId: mechanicId || null, oldAmountPaise: old.get("amountPaise"), newAmountPaise: newAmountPaise, outcome: "superseded" }));
  }
}

// Mechanic submits a proposal. The server derives mechanic identity and pending status.
routerAdd("POST", "/api/fixkaro/prices/propose", (e) => {
  fkRequireRole(e, "mechanic");
  const data = fkReadBody(e, { categoryId: "", serviceId: "", amountPaise: 0, reason: "" });
  fkValidatePrice(data);
  if (!String(data.reason || "").trim()) throw new BadRequestError("A reason is required.");
  const collection = e.app.findCollectionByNameOrId("price_records");
  const record = new Record(collection);
  record.set("categoryId", data.categoryId);
  record.set("serviceId", data.serviceId);
  record.set("amountPaise", data.amountPaise);
  record.set("source", "mechanic");
  record.set("status", "pending");
  record.set("mechanic", e.auth.id);
  record.set("reason", String(data.reason).trim());
  e.app.save(record);
  return e.json(200, { id: record.id, status: "pending" });
}, $apis.requireAuth());

// Owner creates a new global or mechanic-specific approved price.
// The transaction preserves history and switches the active record atomically.
routerAdd("POST", "/api/fixkaro/prices/owner-change", (e) => {
  fkRequireRole(e, "owner");
  const data = fkReadBody(e, {
    categoryId: "", serviceId: "", amountPaise: 0, mechanicId: "", effectiveAt: ""
  });
  fkValidatePrice(data);
  const effectiveAt = data.effectiveAt || new Date().toISOString();
  if (!Number.isFinite(Date.parse(effectiveAt)) || Date.parse(effectiveAt) > Date.now()) throw new BadRequestError("Effective date must be valid and cannot be in the future.");
  let createdId = "";
  e.app.runInTransaction((txApp) => {
    const collection = txApp.findCollectionByNameOrId("price_records");
    const record = new Record(collection);
    record.set("categoryId", data.categoryId);
    record.set("serviceId", data.serviceId);
    record.set("amountPaise", data.amountPaise);
    record.set("source", "catalog");
    record.set("status", "approved");
    if (data.mechanicId) record.set("mechanic", data.mechanicId);
    record.set("approvedBy", e.auth.id);
    record.set("effectiveAt", effectiveAt);
    txApp.save(record);
    createdId = record.id;
    fkSupersedePrior(txApp, data.categoryId, data.serviceId, data.mechanicId || "", record.id, e.auth.id, data.amountPaise);
    fkCreateAudit(txApp, e.auth.id, "price.owner_changed", record.id,
      JSON.stringify({ categoryId: data.categoryId, serviceId: data.serviceId, mechanicId: data.mechanicId || null, amountPaise: data.amountPaise, oldAmountPaise: null, effectiveAt: effectiveAt, outcome: "approved" }));
  });
  return e.json(200, { id: createdId, status: "approved" });
}, $apis.requireAuth());

// Owner approves a mechanic proposal. The proposal becomes the active approved record
// for that mechanic; prior approved mechanic-specific price is superseded atomically.
routerAdd("POST", "/api/fixkaro/prices/{id}/approve", (e) => {
  fkRequireRole(e, "owner");
  const data = fkReadBody(e, { effectiveAt: "" });
  const proposal = e.app.findRecordById("price_records", e.request.pathValue("id"));
  if (proposal.get("source") !== "mechanic" || proposal.get("status") !== "pending") {
    throw new BadRequestError("Only a pending mechanic proposal can be approved.");
  }
  const effectiveAt = data.effectiveAt || new Date().toISOString();
  if (!Number.isFinite(Date.parse(effectiveAt))) throw new BadRequestError("Invalid effective date.");
  e.app.runInTransaction((txApp) => {
    const current = txApp.findRecordById("price_records", proposal.id);
    current.set("status", "approved");
    current.set("approvedBy", e.auth.id);
    current.set("effectiveAt", effectiveAt);
    txApp.save(current);
    fkSupersedePrior(txApp, current.get("categoryId"), current.get("serviceId"), current.get("mechanic"), current.id, e.auth.id, current.get("amountPaise"));
    fkCreateAudit(txApp, e.auth.id, "price.mechanic_approved", current.id,
      JSON.stringify({ mechanicId: current.get("mechanic"), categoryId: current.get("categoryId"), serviceId: current.get("serviceId"), amountPaise: current.get("amountPaise"), oldAmountPaise: null, effectiveAt: effectiveAt, outcome: "approved" }));
  });
  return e.json(200, { id: proposal.id, status: "approved" });
}, $apis.requireAuth());

routerAdd("POST", "/api/fixkaro/prices/{id}/reject", (e) => {
  fkRequireRole(e, "owner");
  const data = fkReadBody(e, { reason: "" });
  const proposal = e.app.findRecordById("price_records", e.request.pathValue("id"));
  if (proposal.get("source") !== "mechanic" || proposal.get("status") !== "pending") {
    throw new BadRequestError("Only a pending mechanic proposal can be rejected.");
  }
  e.app.runInTransaction((txApp) => {
    const current = txApp.findRecordById("price_records", proposal.id);
    current.set("status", "rejected");
    txApp.save(current);
    fkCreateAudit(txApp, e.auth.id, "price.mechanic_rejected", current.id,
      JSON.stringify({ reason: String(data.reason || "").trim() }));
  });
  return e.json(200, { id: proposal.id, status: "rejected" });
}, $apis.requireAuth());

// Public customer catalogue endpoint: never returns pending, rejected or superseded prices.
routerAdd("GET", "/api/fixkaro/prices/active", (e) => {
  const all = e.app.findRecordsByFilter("price_records", 'status = "approved"', "-effectiveAt", 1000, 0);
  const now = Date.now();
  const active = [];
  for (const record of all) {
    const effectiveAt = Date.parse(record.get("effectiveAt") || "");
    if (Number.isFinite(effectiveAt) && effectiveAt <= now) {
      active.push({
        id: record.id,
        categoryId: record.get("categoryId"),
        serviceId: record.get("serviceId"),
        amountPaise: record.get("amountPaise"),
        mechanicId: record.get("mechanic") || null,
        effectiveAt: record.get("effectiveAt")
      });
    }
  }
  return e.json(200, active);
});

/**
 * Freeze the currently approved price when a customer confirms a booking.
 * Expected bookings fields: customer (relation to auth user), mechanic (relation),
 * status (select containing confirmed). Snapshot collection is append-only.
 */
routerAdd("POST", "/api/fixkaro/bookings/price-snapshot", (e) => {
  if (!e.auth || e.auth.get("role") !== "customer") {
    throw new ForbiddenError("Customer sign-in is required.");
  }
  const data = fkReadBody(e, { bookingId: "", priceRecordId: "", mechanicId: "" });
  if (!data.bookingId || !data.priceRecordId || !data.mechanicId) {
    throw new BadRequestError("Booking, approved price and assigned mechanic are required.");
  }
  const booking = e.app.findRecordById("bookings", data.bookingId);
  if (booking.get("customer") !== e.auth.id || booking.get("status") !== "confirmed" || booking.get("mechanic") !== data.mechanicId) {
    throw new ForbiddenError("Only the owner of a confirmed booking can freeze its price.");
  }
  const price = e.app.findRecordById("price_records", data.priceRecordId);\n  if (booking.get("categoryId") !== price.get("categoryId") || booking.get("serviceId") !== price.get("serviceId")) {\n    throw new BadRequestError("The approved price does not match the confirmed booking service.");\n  }
  if (price.get("status") !== "approved" || !Number.isFinite(Date.parse(price.get("effectiveAt") || "")) || Date.parse(price.get("effectiveAt") || "") > Date.now()) {
    throw new BadRequestError("The selected price is not currently approved and effective.");
  }
  const scopedMechanic = price.get("mechanic") || "";
  if (scopedMechanic && scopedMechanic !== data.mechanicId) {
    throw new BadRequestError("This approved price does not apply to the assigned mechanic.");
  }
  let snapshotId = "";
  e.app.runInTransaction((txApp) => {
    const existing = txApp.findRecordsByFilter("booking_price_snapshots", "booking = {:bookingId}", "", 1, 0, { bookingId: data.bookingId });
    if (existing.length) throw new BadRequestError("A confirmed booking already has an immutable price snapshot.");
    const collection = txApp.findCollectionByNameOrId("booking_price_snapshots");
    const snapshot = new Record(collection);
    snapshot.set("booking", data.bookingId);
    snapshot.set("priceRecord", price.id);
    snapshot.set("customer", e.auth.id);
    snapshot.set("mechanic", data.mechanicId);
    snapshot.set("categoryId", price.get("categoryId"));
    snapshot.set("serviceId", price.get("serviceId"));
    snapshot.set("amountPaise", price.get("amountPaise"));
    snapshot.set("agreedAt", new Date().toISOString());
    txApp.save(snapshot);
    snapshotId = snapshot.id;
    fkCreateAudit(txApp, e.auth.id, "booking.price_frozen", snapshot.id,
      JSON.stringify({ bookingId: data.bookingId, priceRecordId: price.id, amountPaise: price.get("amountPaise"), outcome: "frozen" }), "booking_price_snapshots");
  });
  return e.json(200, { id: snapshotId, amountPaise: price.get("amountPaise") });
}, $apis.requireAuth());

// Snapshot rows are immutable through the regular PocketBase record APIs.
onRecordUpdateRequest((e) => {
  throw new ForbiddenError("Confirmed booking price snapshots cannot be changed.");
}, "booking_price_snapshots");
onRecordDeleteRequest((e) => {
  throw new ForbiddenError("Confirmed booking price snapshots cannot be deleted.");
}, "booking_price_snapshots");


// All price mutations must use the custom trusted routes above, never built-in CRUD.
onRecordCreateRequest((e) => {
  throw new ForbiddenError("Use the FixKaro pricing API to submit or change prices.");
}, "price_records");
onRecordUpdateRequest((e) => {
  throw new ForbiddenError("Price records can only be changed by trusted pricing routes.");
}, "price_records");
onRecordDeleteRequest((e) => {
  throw new ForbiddenError("Price history is retained and cannot be deleted.");
}, "price_records");
