/// Add email OTP challenges while preserving existing phone OTP records.
migrate((app) => {
  const c = app.findCollectionByNameOrId("auth_challenges");
  const has = (name) => { try { c.fields.getByName(name); return true; } catch (_) { return false; } };
  if (has("phone")) {
    const field = c.fields.getByName("phone");
    field.required = false;
  }
  if (!has("email")) c.fields.add(new TextField({ name: "email", required: false, max: 254 }));
  if (!has("role")) c.fields.add(new TextField({ name: "role", required: false, max: 20 }));
  if (!has("fullName")) c.fields.add(new TextField({ name: "fullName", required: false, max: 120 }));
  if (!has("dateOfBirth")) c.fields.add(new TextField({ name: "dateOfBirth", required: false, max: 10 }));
  app.save(c);
  const profiles = app.findCollectionByNameOrId("mechanic_profiles");
  try { profiles.fields.getByName("dateOfBirth"); } catch (_) { profiles.fields.add(new TextField({ name: "dateOfBirth", required: false, max: 10 })); app.save(profiles); }
  app.db().newQuery("CREATE INDEX IF NOT EXISTS idx_auth_challenges_email_purpose ON auth_challenges (email, purpose, consumed)").execute();
}, (app) => {
  // Keep email OTP history; rollback is intentionally non-destructive.
});
