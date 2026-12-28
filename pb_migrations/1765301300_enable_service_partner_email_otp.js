/// Enable PocketBase email OTP authentication for FixKaro Service Partner accounts.
/// Keeps the existing users auth collection settings and changes only OTP options.
/// OTP is configured to six digits to match the Service Partner login UI.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (users.type !== "auth") {
    throw new Error("FixKaro users collection must be an auth collection before enabling OTP.");
  }

  const current = users.otp || {};
  users.otp = {
    ...current,
    enabled: true,
    duration: 180,
    length: 6
  };

  app.save(users);
}, (app) => {
  // Forward-only: do not disable OTP on rollback because existing accounts may rely on it.
});
