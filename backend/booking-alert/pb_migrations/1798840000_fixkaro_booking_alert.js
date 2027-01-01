/// Adds bookings.ownerAlertedAt, which records when the Owner was emailed about a booking.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  try { bookings.fields.getByName("ownerAlertedAt").name; return; } catch (_) {}
  bookings.fields.add(new DateField({ name: "ownerAlertedAt", required: false }));
  app.save(bookings);
}, (app) => {
  // Intentionally non-destructive.
});
