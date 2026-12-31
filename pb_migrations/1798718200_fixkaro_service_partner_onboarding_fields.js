// Forward-only Service Partner onboarding schema repair.
// Adds fields already consumed by the authenticated onboarding API.
// Existing profiles and their current serviceAreas values are preserved.
migrate((app) => {
  const profiles = app.findCollectionByNameOrId("mechanic_profiles");
  if (!profiles || profiles.type !== "base") {
    throw new Error('FixKaro onboarding migration requires mechanic_profiles.');
  }

  const hasField = (name) => {
    try { profiles.fields.getByName(name); return true; } catch (_) { return false; }
  };
  let changed = false;
  const addText = (name, max) => {
    if (!hasField(name)) {
      profiles.fields.add(new TextField({ name, required: false, max }));
      changed = true;
    }
  };
  const addNumber = (name) => {
    if (!hasField(name)) {
      profiles.fields.add(new NumberField({ name, required: false }));
      changed = true;
    }
  };

  addText("address", 500);
  addText("city", 100);
  addText("pincode", 10);
  addText("skills", 2000);
  addNumber("experienceYears");
  if (changed) app.save(profiles);
}, (app) => {
  // Non-destructive rollback: retain profile data and added fields.
});
