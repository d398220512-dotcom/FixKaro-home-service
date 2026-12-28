/// Store the verified Service Partner application payload on the short-lived OTP challenge.
/// Application data is only consumed by trusted server hooks and is never exposed through collection rules.
migrate((app) => {
  const challenges = app.findCollectionByNameOrId("auth_challenges");
  try { challenges.fields.getByName("applicationJson"); }
  catch (_) { challenges.fields.add(new TextField({ name: "applicationJson", required: false, max: 8000 })); }
  app.save(challenges);
}, (app) => {
  // Forward-only: retain challenge history and submitted applications.
});
