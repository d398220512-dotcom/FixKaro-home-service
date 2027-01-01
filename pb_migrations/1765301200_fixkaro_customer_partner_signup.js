/// Allow public Customer and Service Partner account creation while keeping all privileged roles protected.
/// New Service Partner accounts are created as pending and cannot access jobs until Owner approval.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") {
    throw new Error('Expected existing auth collection "users".');
  }
  users.createRule = '@request.body.role = "customer" || @request.body.role = "mechanic"';
  app.save(users);
}, (app) => {
  // Keep the safer customer-only signup rule if this migration is rolled back.
  const users = app.findCollectionByNameOrId("users");
  if (users && users.type === "auth") {
    users.createRule = '@request.body.role = "customer"';
    app.save(users);
  }
});
