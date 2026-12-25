/// Private mechanic KYC upload permissions. Existing KYC documents remain private to their owner and FixKaro Owner.
migrate((app) => {
  const c = app.findCollectionByNameOrId("mechanic_kyc_documents");
  const users = app.findCollectionByNameOrId("users");
  if (!c || !users) throw new Error("Required mechanic_kyc_documents and users collections must exist before this migration.");
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  c.listRule = owner + ' || (@request.auth.role = "mechanic" && mechanic = @request.auth.id)';
  c.viewRule = owner + ' || (@request.auth.role = "mechanic" && mechanic = @request.auth.id)';
  c.createRule = '@request.auth.id != "" && @request.auth.role = "mechanic" && mechanic = @request.auth.id && reviewStatus = "pending" && reviewedBy = ""';
  c.updateRule = null;
  c.deleteRule = null;
  const docType = c.fields.getByName("documentType");
  const documentFile = c.fields.getByName("documentFile");
  documentFile.protected = true; // Require a short-lived PocketBase file token to retrieve KYC bytes.
  docType.values = ["aadhaar", "pan", "address", "qualification"];
  app.save(c);
}, (app) => {
  // Preserve KYC records; no destructive rollback.
});
