/// Adds the assigned mechanic's name and phone to bookings, so the Owner can assign someone who has no account yet.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  const has = (name) => { try { return !!bookings.fields.getByName(name).name; } catch (_) { return false; } };
  if (!has("mechanicName")) bookings.fields.add(new TextField({ name: "mechanicName", max: 120 }));
  if (!has("mechanicPhone")) bookings.fields.add(new TextField({ name: "mechanicPhone", max: 30 }));
  app.save(bookings);
}, (app) => {
  // Intentionally non-destructive.
});
