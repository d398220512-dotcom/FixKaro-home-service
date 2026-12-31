/// Targeted forward migration: restore only missing booking dependencies.
/// Existing collections are never overwritten; existing records are preserved.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") {
    throw new Error('FixKaro booking migration requires the existing users auth collection.');
  }
  const services = app.findCollectionByNameOrId("services");
  if (!services || services.type !== "base") {
    throw new Error('FixKaro booking migration requires the existing services collection.');
  }

  const rel = (name, collectionId, required = false) =>
    ({ name, type: "relation", collectionId, maxSelect: 1, required });
  const text = (name, required = false, max = 0) => ({ name, type: "text", required, max });
  const number = (name, required = false) => ({ name, type: "number", required });
  const bool = (name, required = false) => ({ name, type: "bool", required });
  const date = (name, required = false) => ({ name, type: "date", required });
  const select = (name, values, required = false) =>
    ({ name, type: "select", values, maxSelect: 1, required });
  const file = (name, maxSelect = 1) => ({
    name, type: "file", maxSelect, maxSize: 10485760,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"]
  });
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const customer = '@request.auth.id != "" && @request.auth.role = "customer"';
  const partner = '@request.auth.id != "" && @request.auth.role = "mechanic"';

  function addIfMissing(name, fields, rules, indexes = []) {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    app.save(new Collection({
      type: "base", name, fields, indexes,
      listRule: rules.list ?? null, viewRule: rules.view ?? null,
      createRule: rules.create ?? null, updateRule: rules.update ?? null,
      deleteRule: rules.delete ?? null
    }));
  }

  addIfMissing("customer_addresses", [
    rel("customer", users.id, true), text("label", false, 60),
    text("recipientName", true, 120), text("phone", true, 30),
    text("line1", true, 255), text("line2", false, 255),
    text("landmark", false, 160), text("city", true, 100),
    text("district", false, 100), text("state", true, 100),
    text("pincode", true, 10), number("latitude"), number("longitude"), bool("isDefault")
  ], {
    list: owner + ' || customer = @request.auth.id',
    view: owner + ' || customer = @request.auth.id',
    create: customer + ' && customer = @request.auth.id',
    update: customer + ' && customer = @request.auth.id',
    delete: owner + ' || (' + customer + ' && customer = @request.auth.id)'
  }, ["CREATE INDEX idx_customer_addresses_customer ON customer_addresses (customer)"]);

  addIfMissing("service_categories", [
    text("categoryId", true, 100), text("name", true, 160),
    text("description", false, 1000), number("sortOrder"), bool("isActive"), file("photo")
  ], {
    list: 'isActive = true || ' + owner,
    view: 'isActive = true || ' + owner,
    create: owner, update: owner, delete: owner
  }, ["CREATE UNIQUE INDEX idx_service_categories_key ON service_categories (categoryId)"]);

  addIfMissing("bookings", [
    rel("customer", users.id, true), rel("mechanic", users.id),
    rel("service", services.id, true), rel("address", app.findCollectionByNameOrId("customer_addresses").id, true),
    text("categoryId", true, 100), text("serviceId", true, 120),
    date("scheduledAt", true),
    select("status", ["requested", "assigned", "accepted", "on_the_way", "arrived", "work_started", "extra_work_pending", "completion_pending", "confirmed", "completed", "cancelled", "disputed"], true),
    number("quotedAmountPaise"), number("agreedAmountPaise"),
    select("paymentStatus", ["unpaid", "pending", "paid", "customer_confirmed_cash", "failed", "refunded"]),
    number("paidAmountPaise"),
    text("customerIssue", false, 3000), text("cancellationReason", false, 1000),
    date("confirmedAt"), date("completedAt")
  ], {
    list: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
    view: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
    create: null, update: null, delete: null
  }, [
    "CREATE INDEX idx_bookings_customer_status ON bookings (customer, status)",
    "CREATE INDEX idx_bookings_mechanic_status ON bookings (mechanic, status)",
    "CREATE INDEX idx_bookings_scheduled_at ON bookings (scheduledAt)"
  ]);

  addIfMissing("job_events", [
    rel("booking", app.findCollectionByNameOrId("bookings").id, true),
    rel("actor", users.id, true),
    select("eventType", ["assigned", "accepted", "rejected", "on_the_way", "arrived", "work_started", "extra_work_requested", "extra_work_approved", "completion_requested", "completed", "cancelled", "disputed", "note"], true),
    text("note", false, 2000), date("occurredAt", true), text("metadataJson", false, 4000)
  ], {
    list: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    view: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    create: null, update: null, delete: null
  }, ["CREATE INDEX idx_job_events_booking_time ON job_events (booking, occurredAt)"]);

  addIfMissing("booking_media", [
    rel("booking", app.findCollectionByNameOrId("bookings").id, true),
    rel("uploadedBy", users.id, true), file("photos", 5),
    text("caption", false, 500), select("visibility", ["private", "customer", "owner"], true)
  ], {
    list: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    view: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    create: owner + ' || (booking.customer = @request.auth.id && uploadedBy = @request.auth.id) || (booking.mechanic = @request.auth.id && uploadedBy = @request.auth.id)',
    update: owner, delete: owner
  });
}, (app) => {
  // Intentionally non-destructive: never drop live collections or booking records.
});
