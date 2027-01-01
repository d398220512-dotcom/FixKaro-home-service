/// Enable phone-number password login through PocketBase's unique username identity.
/// Existing accounts are backfilled from their stored phone field when the value is unique.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Expected existing auth collection "users".');

  users.passwordAuth = {
    enabled: true,
    identityFields: ["email", "username"]
  };
  app.save(users);

  const rows = app.findRecordsByFilter("users", 'phone != ""', "created", 10000, 0);
  for (const user of rows) {
    const existingUsername = String(user.get("username") || "").trim();
    if (existingUsername) continue;

    const digits = String(user.get("phone") || "").replace(/\\D/g, "");
    if (digits.length < 10 || digits.length > 15) continue;

    const duplicates = app.findRecordsByFilter("users", "username = {:username}", "", 2, 0, { username: digits });
    if (duplicates.some(row => row.id !== user.id)) continue;

    user.set("username", digits);
    app.save(user);
  }
}, (app) => {
  // Do not roll back username values or disable phone login: both may already be in use.
});
