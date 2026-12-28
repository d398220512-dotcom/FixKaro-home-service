/// Enable PocketBase's native email OTP authentication for the users auth collection.
/// Existing auth records and credentials are preserved.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Expected auth collection "users".');
  users.otp.enabled = true;
  users.otp.duration = 300;
  users.otp.length = 6;
  app.save(users);
}, (app) => {
  // No destructive rollback: OTP auth may already be in use.
});
