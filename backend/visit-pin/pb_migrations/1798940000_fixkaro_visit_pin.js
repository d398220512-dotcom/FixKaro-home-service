/// Booking fields for the arrival PIN and for cancelling. Existing bookings are not changed.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  const has = (name) => { try { return !!bookings.fields.getByName(name).name; } catch (_) { return false; } };
  // Hidden: the PIN leaves the server only through the customer's and the Owner's routes, never to the partner.
  if (!has("visitPin")) bookings.fields.add(new TextField({ name: "visitPin", max: 10, hidden: true }));
  if (!has("pinTries")) bookings.fields.add(new NumberField({ name: "pinTries", onlyInt: true, min: 0, hidden: true }));
  if (!has("pinLockedUntil")) bookings.fields.add(new DateField({ name: "pinLockedUntil" }));
  if (!has("cancelledBy")) bookings.fields.add(new TextField({ name: "cancelledBy", max: 20 }));
  if (!has("cancelOwnerAlerted")) bookings.fields.add(new BoolField({ name: "cancelOwnerAlerted" }));
  if (!has("cancelPartnerAlerted")) bookings.fields.add(new BoolField({ name: "cancelPartnerAlerted" }));
  app.save(bookings);
}, (app) => {
  // Intentionally non-destructive.
});
