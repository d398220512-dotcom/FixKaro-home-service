/// The map location of the home on a booking, as "lat,lng". Existing bookings are not changed.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  let there = false;
  try { there = !!bookings.fields.getByName("geo").name; } catch (_) {}
  // Hidden: it leaves the server only through the booking routes, to the partner only while the job is active.
  if (!there) { bookings.fields.add(new TextField({ name: "geo", max: 40, hidden: true })); app.save(bookings); }
}, (app) => {
  // Intentionally non-destructive.
});
