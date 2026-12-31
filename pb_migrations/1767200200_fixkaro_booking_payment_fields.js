/// FixKaro booking payment fields required by the trusted finance settlement hook.
/// Adds only missing fields; existing booking data and collection rules are preserved.
migrate((app) => {
  const bookings = app.findCollectionByNameOrId("bookings");
  if (!bookings) throw new Error('Booking payment migration requires the bookings collection.');

  const hasField = (name) => {
    try { bookings.fields.getByName(name); return true; } catch (_) { return false; }
  };

  let changed = false;
  if (!hasField("paymentStatus")) {
    bookings.fields.add(new SelectField({
      name: "paymentStatus",
      required: false,
      maxSelect: 1,
      values: ["unpaid", "pending", "paid", "customer_confirmed_cash", "failed", "refunded"]
    }));
    changed = true;
  }

  if (!hasField("paidAmountPaise")) {
    bookings.fields.add(new NumberField({
      name: "paidAmountPaise",
      required: false
    }));
    changed = true;
  }

  if (changed) app.save(bookings);
}, (app) => {
  // No destructive rollback: payment records and booking history must be preserved.
});
