/// Forward-only mechanic onboarding fields and private KYC access.
/// Existing records are preserved. Mechanics may submit documents but cannot review or replace them.
migrate((app) => {
  const profiles = app.findCollectionByNameOrId("mechanic_profiles");
  const has = (c, n) => { try { c.fields.getByName(n); return true; } catch (_) { return false; } };
  if (!has(profiles, "address")) profiles.fields.add(new TextField({name:"address", required:false, max:500}));
  if (!has(profiles, "city")) profiles.fields.add(new TextField({name:"city", required:false, max:100}));
  if (!has(profiles, "pincode")) profiles.fields.add(new TextField({name:"pincode", required:false, max:10}));
  if (!has(profiles, "skills")) profiles.fields.add(new TextField({name:"skills", required:false, max:2000}));
  if (!has(profiles, "experienceYears")) profiles.fields.add(new NumberField({name:"experienceYears", required:false}));
  app.save(profiles);

  const docs = app.findCollectionByNameOrId("mechanic_kyc_documents");
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const mechanic = '@request.auth.id != "" && @request.auth.role = "mechanic" && mechanic = @request.auth.id';
  docs.listRule = owner + ' || ' + mechanic;
  docs.viewRule = owner + ' || ' + mechanic;
  docs.createRule = mechanic + ' && reviewStatus = "pending"';
  docs.updateRule = owner;
  docs.deleteRule = owner;
  app.save(docs);
}, (app) => {
  // No destructive rollback; preserve profile and KYC records.
});
