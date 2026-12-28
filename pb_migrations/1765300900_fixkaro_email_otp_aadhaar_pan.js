/// FixKaro email OTP and mechanic identity document options.
/// Forward-only and data-preserving: existing challenges and KYC records are retained.
migrate((app) => {
  const challenges = app.findCollectionByNameOrId("auth_challenges");
  const has = (c, n) => { try { c.fields.getByName(n); return true; } catch (_) { return false; } };
  const phoneField = challenges.fields.getByName("phone");
  phoneField.required = false;
  if (!has(challenges, "email")) challenges.fields.add(new TextField({name:"email", required:false, max:254}));
  app.save(challenges);

  const docs = app.findCollectionByNameOrId("mechanic_kyc_documents");
  const typeField = docs.fields.getByName("documentType");
  typeField.values = ["identity", "address", "qualification", "other", "aadhaar", "pan"];
  app.save(docs);
}, (app) => {
  // No destructive rollback; preserve OTP challenge and KYC data.
});
