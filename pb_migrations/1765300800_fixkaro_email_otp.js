/// Separate email OTP challenges for mechanic signup.
migrate((app) => {
  try { app.findCollectionByNameOrId("email_auth_challenges"); return; } catch (_) {}
  const collection = new Collection({
    type: "base",
    name: "email_auth_challenges",
    fields: [
      { name: "email", type: "email", required: true },
      { name: "codeHash", type: "text", required: true, max: 128 },
      { name: "expiresAt", type: "date", required: true },
      { name: "attempts", type: "number", required: true },
      { name: "consumed", type: "bool", required: true }
    ],
    indexes: [
      "CREATE INDEX idx_email_auth_challenges_email_consumed ON email_auth_challenges (email, consumed)"
    ],
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null
  });
  app.save(collection);
}, (app) => {
  // Keep OTP audit/abuse-prevention records; no destructive rollback.
});
