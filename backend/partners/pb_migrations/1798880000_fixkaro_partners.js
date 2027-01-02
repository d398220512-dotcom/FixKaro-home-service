/// Service partner applications, plus the booking fields the partner flow needs. Existing records are not changed.
/// The ID document is a protected file: only the Owner and the partner can open it, with a short-lived token.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  let exists = true;
  try { app.findCollectionByNameOrId("partners"); } catch (_) { exists = false; }
  if (!exists) {
    const owner = '(@request.auth.id != "" && @request.auth.role = "owner")';
    const mine = '(@request.auth.id != "" && @request.auth.role = "mechanic" && user = @request.auth.id)';
    const locked = ["status", "reviewNote", "user", "ownerAlertedAt", "decisionAlerted"].map((f) => "@request.body." + f + ":isset = false").join(" && ");
    const txt = (name, required, max) => ({ name, type: "text", required, max });
    app.save(new Collection({
      type: "base", name: "partners",
      fields: [
        { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: false },
        txt("fullName", true, 120), txt("phone", true, 30), txt("city", true, 120), txt("skills", true, 1000),
        { name: "experienceYears", type: "number", onlyInt: true, min: 0, max: 60 },
        { name: "documentType", type: "select", values: ["aadhaar", "pan"], maxSelect: 1, required: true },
        { name: "document", type: "file", maxSelect: 1, maxSize: 8388608, required: true, protected: true, mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] },
        { name: "consent", type: "bool", required: true },
        { name: "status", type: "select", values: ["pending", "approved", "rejected", "suspended"], maxSelect: 1, required: true },
        txt("reviewNote", false, 1000), { name: "ownerAlertedAt", type: "date" }, txt("decisionAlerted", false, 20),
        { name: "created", type: "autodate", onCreate: true, onUpdate: false }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_partners_user ON partners (user)", "CREATE INDEX idx_partners_status ON partners (status)"],
      listRule: owner + " || " + mine, viewRule: owner + " || " + mine,
      createRule: mine + ' && status = "pending" && reviewNote = "" && decisionAlerted = "" && ownerAlertedAt = ""',
      updateRule: mine + ' && (status = "pending" || status = "rejected") && ' + locked,
      deleteRule: null,
    }));
  }
  const bookings = app.findCollectionByNameOrId("bookings");
  const has = (name) => { try { return !!bookings.fields.getByName(name).name; } catch (_) { return false; } };
  if (!has("partnerAlertedFor")) bookings.fields.add(new TextField({ name: "partnerAlertedFor", max: 40 }));
  if (!has("declineNote")) bookings.fields.add(new TextField({ name: "declineNote", max: 500 }));
  if (!has("declineAlerted")) bookings.fields.add(new BoolField({ name: "declineAlerted" }));
  // Partners read jobs only through /api/fixkaro/partner/jobs, which hides the address and phone until they accept.
  const direct = ' || (@request.auth.id != "" && mechanic = @request.auth.id)';
  for (const rule of ["listRule", "viewRule"]) bookings[rule] = String(bookings[rule]).split(direct).join("");
  app.save(bookings);
}, (app) => {
  // Intentionally non-destructive.
});
