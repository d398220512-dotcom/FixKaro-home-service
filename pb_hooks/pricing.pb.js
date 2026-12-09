// FixKaro trusted pricing API for PocketBase.
// Install this file in the PocketBase pb_hooks directory and create the collections
// described in docs/POCKETBASE_OWNER_SETUP.md before enabling the routes.

function fkRequireRole(e, role) {
  if (!e.auth || e.auth.get("role") !== role) {
    throw new ForbiddenError("This action is not allowed for this account.");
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

function fkCreateAudit(txApp, actor, action, entityId, summary) {
  const collection = txApp.findCollectionByNameOrId("audit_logs");
  const record = new Record(collection);
  record.set("actor", actor);
  record.set("action", action);
  record.set("entity", "price_records");
  record.set("entityId", entityId);
  record.set("summary", summary);
  txApp.save(record);
}

function fkSupersedePrior(txApp, categoryId, serviceId, mechanicId, exceptId, actor) {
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
      JSON.stringify({ categoryId: categoryId, serviceId: serviceId, mechanicId: mechanicId || null }));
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
  if (!Number.isFinite(Date.parse(effectiveAt))) throw new BadRequestError("Invalid effective date.");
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
    fkSupersedePrior(txApp, data.categoryId, data.serviceId, data.mechanicId || "", record.id, e.auth.id);
    fkCreateAudit(txApp, e.auth.id, "price.owner_changed", record.id,
      JSON.stringify({ categoryId: data.categoryId, serviceId: data.serviceId, mechanicId: data.mechanicId || null, amountPaise: data.amountPaise, effectiveAt: effectiveAt }));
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
    fkSupersedePrior(txApp, current.get("categoryId"), current.get("serviceId"), current.get("mechanic"), current.id, e.auth.id);
    fkCreateAudit(txApp, e.auth.id, "price.mechanic_approved", current.id,
      JSON.stringify({ mechanicId: current.get("mechanic"), categoryId: current.get("categoryId"), serviceId: current.get("serviceId"), amountPaise: current.get("amountPaise"), effectiveAt: effectiveAt }));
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
