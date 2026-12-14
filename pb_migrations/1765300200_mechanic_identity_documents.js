/// Mechanic identity and private document vault. No KYC approval/review workflow.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const profiles = app.findCollectionByNameOrId("mechanic_profiles");
  if (!users || !profiles) throw new Error("FixKaro users and mechanic_profiles collections are required.");
  const has = (c, n) => { try { c.fields.getByName(n); return true; } catch (_) { return false; } };
  if (!has(profiles, "mechanicCode")) { profiles.fields.add(new TextField({ name: "mechanicCode", required: false, max: 32 })); app.save(profiles); }
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const mechanicOwn = '@request.auth.id != "" && @request.auth.role = "mechanic" && mechanic = @request.auth.id';
  try { app.findCollectionByNameOrId("mechanic_documents"); }
  catch (_) {
    app.save(new Collection({ type: "base", name: "mechanic_documents",
      fields: [
        { name: "mechanic", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
        { name: "documentType", type: "select", values: ["aadhaar", "pan", "other"], maxSelect: 1, required: true },
        { name: "documentNumber", type: "text", required: true, min: 4, max: 4 },
        { name: "documentFile", type: "file", required: true, maxSelect: 1, maxSize: 10485760, mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"], protected: true },
        { name: "label", type: "text", required: false, max: 120 }
      ],
      listRule: owner + ' || mechanic = @request.auth.id', viewRule: owner + ' || mechanic = @request.auth.id',
      createRule: mechanicOwn, updateRule: null, deleteRule: null,
      indexes: ["CREATE INDEX idx_mechanic_documents_mechanic ON mechanic_documents (mechanic)"]
    }));
  }
}, (app) => { /* Non-destructive rollback: retain issued IDs and private uploads. */ });
