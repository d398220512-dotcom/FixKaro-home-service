/// Targeted forward migration: restore only missing booking dependencies.
/// Existing collections are never overwritten; existing records are preserved.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") {
    throw new Error('FixKaro booking migration requires the existing users auth collection.');
  }
  const customerProfiles = (() => { try { return app.findCollectionByNameOrId("customer_profiles"); } catch (_) { return null; } })();
  if (!customerProfiles) {
    throw new Error('Booking APIs require the "customer_profiles" collection. A differently named customer profile collection may exist; inspect and map its schema/data before applying this migration.');
  }
  const mechanicProfiles = (() => { try { return app.findCollectionByNameOrId("mechanic_profiles"); } catch (_) { return null; } })();
  if (!mechanicProfiles) throw new Error('Booking dispatch requires the "mechanic_profiles" collection.');
  const auditLogs = (() => { try { return app.findCollectionByNameOrId("audit_logs"); } catch (_) { return null; } })();
  if (!auditLogs) throw new Error('Booking and finance hooks require the "audit_logs" collection.');

  const services = app.findCollectionByNameOrId("services");
  if (!services || services.type !== "base") {
    throw new Error('FixKaro booking migration requires the existing services collection.');
  }

  // Validate the schema dependencies used by the booking hooks before creating
  // any collections. A collection name alone is not enough: legacy/manual
  // collections may exist with incompatible fields.
  function requireField(collection, name, type, collectionId = "") {
    let field = null;
    try { field = collection.fields.getByName(name); } catch (_) {}
    if (!field || field.type !== type || (type === "relation" && collectionId && field.collectionId !== collectionId)) {
      throw new Error('PocketBase schema mismatch: "' + collection.name + '.' + name +
        '" must be a ' + type + (collectionId ? ' relation to the expected collection' : '') +
        '. No booking collections were created by this migration.');
    }
  }

  requireField(customerProfiles, "user", "relation", users.id);
  requireField(customerProfiles, "fullName", "text");
  requireField(customerProfiles, "phone", "text");
  requireField(mechanicProfiles, "user", "relation", users.id);
  requireField(mechanicProfiles, "fullName", "text");
  requireField(mechanicProfiles, "phone", "text");
  requireField(mechanicProfiles, "approvalStatus", "select");
  requireField(mechanicProfiles, "isAvailable", "bool");
  for (const name of ["actor", "action", "entity", "entityId", "revision", "summary"]) {
    const type = name === "revision" ? "number" : "text";
    requireField(auditLogs, name, type);
  }
  requireField(services, "category", "relation", app.findCollectionByNameOrId("service_categories").id);
  requireField(services, "serviceId", "text");
  requireField(services, "isActive", "bool");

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

  // Additional collections required by the trusted booking/payment/notification hooks.
  const bookings = app.findCollectionByNameOrId("bookings");
  addIfMissing("booking_otp_challenges", [
    rel("booking", bookings.id, true), select("purpose", ["arrival", "completion"], true),
    text("codeHash", true, 128), date("expiresAt", true), number("attempts", true), bool("consumed", true)
  ], {}, ["CREATE INDEX idx_booking_otp_lookup ON booking_otp_challenges (booking, purpose, consumed)"]);

  addIfMissing("booking_invoices", [
    rel("booking", bookings.id, true), text("invoiceNumber", true, 40),
    rel("customer", users.id, true), rel("mechanic", users.id, true),
    text("serviceName", true, 180), number("amountPaise", true),
    text("paymentMethod", true, 24), date("issuedAt", true)
  ], {}, ["CREATE UNIQUE INDEX idx_invoice_booking ON booking_invoices (booking)", "CREATE UNIQUE INDEX idx_invoice_number ON booking_invoices (invoiceNumber)"]);

  addIfMissing("booking_ratings", [
    rel("booking", bookings.id, true), rel("customer", users.id, true),
    rel("mechanic", users.id, true), number("score", true), text("comment", false, 2000)
  ], {}, ["CREATE UNIQUE INDEX idx_rating_booking ON booking_ratings (booking)"]);

  addIfMissing("booking_complaints", [
    rel("booking", bookings.id, true), rel("raisedBy", users.id, true),
    rel("againstUser", users.id), select("category", ["service_quality", "payment", "mechanic_behavior", "customer_behavior", "damage", "other"], true),
    text("description", true, 3000), select("status", ["open", "investigating", "resolved", "rejected"], true),
    text("resolution", false, 2000)
  ], {}, ["CREATE INDEX idx_complaint_booking ON booking_complaints (booking, status)"]);

  addIfMissing("payment_orders", [
    rel("booking", bookings.id, true), rel("customer", users.id, true),
    text("provider", true, 20), text("providerOrderId", true, 160),
    text("providerPaymentId", false, 160), number("amountPaise", true),
    text("currency", true, 3), select("status", ["created", "pending", "paid", "failed", "refunded", "partially_refunded"], true),
    text("checkoutUrl", false, 2000), text("paymentSessionId", false, 2000),
    text("idempotencyKey", true, 160), date("paidAt"), date("verifiedAt")
  ], {}, ["CREATE UNIQUE INDEX idx_payment_orders_provider_order ON payment_orders (provider, providerOrderId)", "CREATE UNIQUE INDEX idx_payment_orders_idempotency ON payment_orders (idempotencyKey)", "CREATE INDEX idx_payment_orders_booking ON payment_orders (booking)"]);

  addIfMissing("cash_reconciliations", [
    rel("booking", bookings.id, true), rel("mechanic", users.id, true), rel("recordedBy", users.id, true),
    number("grossAmountPaise", true), number("companyCommissionPaise", true),
    number("mechanicSharePaise", true), number("companyRemittedPaise"),
    select("status", ["pending", "partially_remitted", "reconciled", "disputed"], true),
    text("reference", true, 160), text("note", false, 1000), date("reconciledAt")
  ], {}, ["CREATE UNIQUE INDEX idx_cash_reconciliation_reference ON cash_reconciliations (reference)", "CREATE UNIQUE INDEX idx_cash_reconciliation_booking ON cash_reconciliations (booking)"]);

  addIfMissing("notification_outbox", [
    rel("recipient", users.id, true), text("recipientPhone", false, 30), text("recipientEmail", false, 200),
    select("channel", ["sms", "whatsapp", "email"], true), text("template", true, 100),
    text("subject", false, 200), text("message", true, 3000),
    text("referenceType", false, 60), text("referenceId", false, 100),
    select("status", ["queued", "sent", "failed"], true), text("providerMessageId", false, 200),
    text("failureReason", false, 1000), date("sentAt")
  ], {}, ["CREATE INDEX idx_notification_outbox_recipient ON notification_outbox (recipient, status)"]);
}, (app) => {
  // Intentionally non-destructive: never drop live collections or booking records.
});
