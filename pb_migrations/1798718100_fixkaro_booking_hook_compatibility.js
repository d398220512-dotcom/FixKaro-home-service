// Forward-only compatibility migration for fields written/read by booking_operations.pb.js.
// Existing booking data is preserved; fields are added only when absent.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  if (!bookings || bookings.type !== "base") {
    throw new Error('FixKaro booking compatibility migration requires the bookings collection.');
  }

  const hasField = (name) => {
    try { bookings.fields.getByName(name); return true; } catch (_) { return false; }
  };
  let changed = false;
  const addText = (name, max = 0) => {
    if (!hasField(name)) {
      bookings.fields.add(new TextField({ name, required: false, max }));
      changed = true;
    }
  };
  const addDate = (name) => {
    if (!hasField(name)) {
      bookings.fields.add(new DateField({ name, required: false }));
      changed = true;
    }
  };

  addText("bookingCode", 40);
  addText("paymentMethod", 24);
  addDate("assignedAt");
  addDate("acceptedAt");
  addDate("paidAt");
  if (changed) app.save(bookings);
}, (app) => {
  // Non-destructive rollback: never remove fields from a live booking collection.
});
