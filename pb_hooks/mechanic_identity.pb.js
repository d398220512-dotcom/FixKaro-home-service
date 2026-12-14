// Owner-issued permanent Mechanic ID and ID-based history lookup.
function fkIdentityRequireOwner(e) { if (!e.auth || e.auth.get("role") !== "owner") throw new ForbiddenError("Owner access required."); }
function fkIdentityAudit(app, actor, action, entityId, summary) {
  const r = new Record(app.findCollectionByNameOrId("audit_logs"));
  r.set("actor", actor); r.set("action", action); r.set("entity", "mechanic_profiles"); r.set("entityId", entityId); r.set("summary", summary || ""); app.save(r);
}
routerAdd("POST", "/api/fixkaro/mechanics/{id}/issue-id", (e) => {
  fkIdentityRequireOwner(e);
  const data = new DynamicModel({ mechanicCode: "" }); e.bindBody(data);
  const code = String(data.mechanicCode || "").trim().toUpperCase();
  if (!/^FK-MECH-[0-9]{6}$/.test(code)) throw new BadRequestError("Use the format FK-MECH-000001.");
  const profile = e.app.findRecordById("mechanic_profiles", e.request.pathValue("id"));
  if (profile.get("mechanicCode")) throw new BadRequestError("A permanent Mechanic ID has already been issued.");
  const matches = e.app.findRecordsByFilter("mechanic_profiles", "mechanicCode = {:code}", "", 1, 0, { code: code });
  if (matches.length) throw new BadRequestError("This Mechanic ID is already in use.");
  e.app.runInTransaction((txApp) => {
    const current = txApp.findRecordById("mechanic_profiles", profile.id);
    if (current.get("mechanicCode")) throw new BadRequestError("A permanent Mechanic ID has already been issued.");
    current.set("mechanicCode", code); txApp.save(current);
    fkIdentityAudit(txApp, e.auth.id, "mechanic.id_issued", current.id, JSON.stringify({ mechanicCode: code }));
  });
  return e.json(200, { mechanicId: code, profileId: profile.id });
}, $apis.requireAuth());
routerAdd("GET", "/api/fixkaro/mechanics/by-code/{code}/history", (e) => {
  fkIdentityRequireOwner(e);
  const code = String(e.request.pathValue("code") || "").trim().toUpperCase();
  const profiles = e.app.findRecordsByFilter("mechanic_profiles", "mechanicCode = {:code}", "", 1, 0, { code: code });
  if (!profiles.length) throw new NotFoundError("Mechanic ID not found.");
  const profile = profiles[0], userId = profile.get("user");
  const users = e.app.findRecordsByFilter("users", "id = {:id}", "", 1, 0, { id: userId });
  const user = users.length ? users[0] : null;
  const docs = e.app.findRecordsByFilter("mechanic_documents", "mechanic = {:id}", "-created", 50, 0, { id: userId });
  const bookings = e.app.findRecordsByFilter("bookings", "mechanic = {:id}", "-created", 500, 0, { id: userId });
  const history = bookings.map((b) => {
    const events = e.app.findRecordsByFilter("job_events", "booking = {:booking}", "occurredAt", 200, 0, { booking: b.id });
    return { bookingId: b.id, serviceId: b.get("serviceId"), categoryId: b.get("categoryId"), status: b.get("status"), scheduledAt: b.get("scheduledAt"), completedAt: b.get("completedAt"), agreedAmountPaise: b.get("agreedAmountPaise"), events: events.map((x) => ({ id: x.id, type: x.get("eventType"), note: x.get("note"), occurredAt: x.get("occurredAt") })) };
  });
  const documents = docs.map((d) => ({ id: d.id, type: d.get("documentType"), maskedNumber: String(d.get("documentNumber") || "").replace(/^.*(.{4})$/, "•••• $1"), fileName: d.get("documentFile"), created: d.get("created") }));
  return e.json(200, { mechanicId: code,
    profile: { id: profile.id, fullName: profile.get("fullName"), phone: profile.get("phone"), approvalStatus: profile.get("approvalStatus"), serviceAreas: profile.get("serviceAreas"), created: profile.get("created") },
    account: user ? { id: user.id, email: user.get("email"), phone: user.get("phone"), created: user.get("created") } : null,
    documents, bookings: history,
    totals: { bookings: history.length, completed: history.filter((x) => x.status === "completed").length, cancelled: history.filter((x) => x.status === "cancelled").length }
  });
}, $apis.requireAuth());
