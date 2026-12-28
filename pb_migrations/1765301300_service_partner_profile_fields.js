/// Add the registration/onboarding fields consumed by the Service Partner portal.
/// Forward-only and idempotent: preserve existing profiles and add only missing fields.
migrate((app) => {
  const profiles = app.findCollectionByNameOrId("mechanic_profiles");
  const hasField = (name) => {
    try { profiles.fields.getByName(name); return true; } catch (_) { return false; }
  };
  const additions = [
    new TextField({ name: "address", required: false, max: 500 }),
    new TextField({ name: "city", required: false, max: 100 }),
    new TextField({ name: "pincode", required: false, max: 10 }),
    new TextField({ name: "skills", required: false, max: 2000 }),
    new NumberField({ name: "experienceYears", required: false })
  ];
  additions.forEach((field) => {
    if (!hasField(field.name)) profiles.fields.add(field);
  });
  app.save(profiles);
}, (app) => {
  // Preserve profile data. Remove fields only through a separately reviewed migration.
});
