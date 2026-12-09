/// FixKaro core data model. Requires an existing auth collection named "users".
/// User roles are provisioned by a trusted admin workflow; never trust a client-supplied role.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || !users.type || users.type !== "auth") {
    throw new Error('FixKaro migration requires an existing auth collection named "users". Create/configure it first; do not run public Owner signup.');
  }

  const hasField = (collection, name) => {
    try { collection.fields.getByName(name); return true; } catch (_) { return false; }
  };
  if (!hasField(users, "role")) {
    users.fields.add(new SelectField({
      name: "role", required: true,
      values: ["customer", "mechanic", "owner", "employee"],
      maxSelect: 1
    }));
    app.save(users);
  }

  const userId = users.id;
  const created = [];
  const rel = (name, required = false, cascadeDelete = false) => ({
    name, type: "relation", collectionId: userId, maxSelect: 1, required, cascadeDelete
  });
  const text = (name, required = false, max = 0) => ({ name, type: "text", required, max });
  const number = (name, required = false) => ({ name, type: "number", required });
  const bool = (name, required = false) => ({ name, type: "bool", required });
  const select = (name, values, required = false) => ({ name, type: "select", values, maxSelect: 1, required });
  const date = (name, required = false) => ({ name, type: "date", required });
  const file = (name, maxSelect = 1, mimeTypes = ["image/jpeg", "image/png", "image/webp"]) => ({
    name, type: "file", maxSelect, maxSize: 10485760, mimeTypes
  });
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const employeeOrOwner = '@request.auth.id != "" && (@request.auth.role = "owner" || @request.auth.role = "employee")';
  const ownUser = (field) => '@request.auth.id != "" && ' + field + ' = @request.auth.id';

  function add(name, fields, rules, indexes = []) {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    const c = new Collection({
      type: "base", name, fields, indexes,
      listRule: rules.list ?? null, viewRule: rules.view ?? null,
      createRule: rules.create ?? null, updateRule: rules.update ?? null,
      deleteRule: rules.delete ?? null
    });
    app.save(c);
    created.push(name);
  }

  add("customer_profiles", [
    rel("user", true), text("fullName", true, 120), text("phone", false, 30),
    date("dateOfBirth"), file("avatar"), bool("marketingConsent")
  ], {
    list: owner + ' || user = @request.auth.id',
    view: owner + ' || user = @request.auth.id',
    create: '@request.auth.id != "" && @request.auth.role = "customer" && user = @request.auth.id',
    update: '@request.auth.id != "" && @request.auth.role = "customer" && user = @request.auth.id',
    delete: owner
  }, ["CREATE UNIQUE INDEX idx_customer_profiles_user ON customer_profiles (user)"]);

  add("mechanic_profiles", [
    rel("user", true), text("fullName", true, 120), text("phone", false, 30),
    text("bio", false, 2000), text("serviceAreas", false, 2000),
    select("approvalStatus", ["pending", "approved", "rejected", "suspended"], true),
    file("profilePhoto"), bool("profilePhotoApproved"), text("kycStatus", false, 40),
    text("payoutReference", false, 120), bool("isAvailable")
  ], {
    list: owner + ' || (@request.auth.role = "mechanic" && user = @request.auth.id) || (approvalStatus = "approved" && profilePhotoApproved = true)',
    view: owner + ' || (@request.auth.role = "mechanic" && user = @request.auth.id) || (approvalStatus = "approved" && profilePhotoApproved = true)',
    create: '@request.auth.id != "" && @request.auth.role = "mechanic" && user = @request.auth.id',
    update: owner + ' || (@request.auth.role = "mechanic" && user = @request.auth.id && approvalStatus = "pending")',
    delete: owner
  }, ["CREATE UNIQUE INDEX idx_mechanic_profiles_user ON mechanic_profiles (user)"]);

  add("employee_profiles", [
    rel("user", true), text("fullName", true, 120), text("phone", false, 30),
    select("department", ["bookings", "support", "mechanic_operations", "finance", "marketing"], true),
    select("employmentStatus", ["invited", "active", "suspended"], true)
  ], {
    list: owner + ' || user = @request.auth.id',
    view: owner + ' || user = @request.auth.id',
    create: owner, update: owner, delete: owner
  }, ["CREATE UNIQUE INDEX idx_employee_profiles_user ON employee_profiles (user)"]);

  add("customer_addresses", [
    rel("customer", true), text("label", false, 60), text("recipientName", true, 120),
    text("phone", true, 30), text("line1", true, 255), text("line2", false, 255),
    text("landmark", false, 160), text("city", true, 100), text("district", false, 100),
    text("state", true, 100), text("pincode", true, 10), number("latitude"), number("longitude"),
    bool("isDefault")
  ], {
    list: owner + ' || customer = @request.auth.id',
    view: owner + ' || customer = @request.auth.id',
    create: '@request.auth.id != "" && @request.auth.role = "customer" && customer = @request.auth.id',
    update: '@request.auth.id != "" && @request.auth.role = "customer" && customer = @request.auth.id',
    delete: owner + ' || (@request.auth.role = "customer" && customer = @request.auth.id)'
  }, ["CREATE INDEX idx_customer_addresses_customer ON customer_addresses (customer)"]);

  add("service_categories", [
    text("categoryId", true, 100), text("name", true, 160), text("description", false, 1000),
    number("sortOrder"), bool("isActive"), file("photo")
  ], {
    list: 'isActive = true || ' + owner,
    view: 'isActive = true || ' + owner,
    create: owner, update: owner, delete: owner
  }, ["CREATE UNIQUE INDEX idx_service_categories_key ON service_categories (categoryId)"]);

  add("services", [
    rel("category", true), text("serviceId", true, 120), text("name", true, 160),
    text("description", false, 2000), number("sortOrder"), bool("isActive"),
    file("photo"), number("startingPricePaise")
  ], {
    list: 'isActive = true || ' + owner,
    view: 'isActive = true || ' + owner,
    create: owner, update: owner, delete: owner
  }, ["CREATE UNIQUE INDEX idx_services_service_id ON services (serviceId)", "CREATE INDEX idx_services_category_active ON services (category, isActive)"]);

  add("homepage_banners", [
    text("title", true, 160), text("subtitle", false, 300), file("image"),
    text("targetPath", false, 255), number("sortOrder"), bool("isActive")
  ], {
    list: 'isActive = true || ' + owner,
    view: 'isActive = true || ' + owner,
    create: owner, update: owner, delete: owner
  });

  add("bookings", [
    rel("customer", true), rel("mechanic"), rel("service", true), rel("address", true),
    text("categoryId", true, 100), text("serviceId", true, 120),
    date("scheduledAt", true),
    select("status", ["requested", "assigned", "accepted", "on_the_way", "arrived", "work_started", "extra_work_pending", "completion_pending", "confirmed", "completed", "cancelled", "disputed"], true),
    number("quotedAmountPaise"), number("agreedAmountPaise"),
    text("customerIssue", false, 3000), text("cancellationReason", false, 1000),
    date("confirmedAt"), date("completedAt")
  ], {
    list: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
    view: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
    create: '@request.auth.id != "" && @request.auth.role = "customer" && customer = @request.auth.id && status = "requested"',
    update: owner,
    delete: owner
  }, ["CREATE INDEX idx_bookings_customer_status ON bookings (customer, status)", "CREATE INDEX idx_bookings_mechanic_status ON bookings (mechanic, status)", "CREATE INDEX idx_bookings_scheduled_at ON bookings (scheduledAt)"]);

  add("job_events", [
    rel("booking", true), rel("actor", true), select("eventType", ["assigned", "accepted", "rejected", "on_the_way", "arrived", "work_started", "extra_work_requested", "extra_work_approved", "completion_requested", "completed", "cancelled", "disputed", "note"], true),
    text("note", false, 2000), date("occurredAt", true), text("metadataJson", false, 4000)
  ], {
    list: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    view: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    create: owner + ' || (booking.customer = @request.auth.id && actor = @request.auth.id) || (booking.mechanic = @request.auth.id && actor = @request.auth.id)',
    update: null, delete: null
  }, ["CREATE INDEX idx_job_events_booking_time ON job_events (booking, occurredAt)"]);

  add("booking_media", [
    rel("booking", true), rel("uploadedBy", true), file("photos", 5),
    text("caption", false, 500), select("visibility", ["private", "customer", "owner"], true)
  ], {
    list: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    view: owner + ' || booking.customer = @request.auth.id || booking.mechanic = @request.auth.id',
    create: owner + ' || (booking.customer = @request.auth.id && uploadedBy = @request.auth.id) || (booking.mechanic = @request.auth.id && uploadedBy = @request.auth.id)',
    update: owner, delete: owner
  });

  add("mechanic_deposit_ledger", [
    rel("mechanic", true), select("entryType", ["deposit", "refund"], true),
    number("amountPaise", true), text("reason", true, 1000), text("reference", true, 160),
    text("recordedBy", true, 80)
  ], {
    list: owner + ' || mechanic = @request.auth.id',
    view: owner + ' || mechanic = @request.auth.id',
    create: null, update: null, delete: null
  }, ["CREATE UNIQUE INDEX idx_deposit_reference ON mechanic_deposit_ledger (reference)", "CREATE INDEX idx_deposit_mechanic ON mechanic_deposit_ledger (mechanic)"]);

  add("audit_logs", [
    text("actor", true, 80), text("action", true, 120), text("entity", true, 120),
    text("entityId", false, 80), number("revision"), text("summary", false, 4000)
  ], {
    list: owner, view: owner, create: null, update: null, delete: null
  }, ["CREATE INDEX idx_audit_entity ON audit_logs (entity, entityId)"]);

  // The existing pricing migration/hook owns price_records and booking_price_snapshots.
  // This migration intentionally does not overwrite those collections or their rules.
}, (app) => {
  // Safe rollback removes only collections created by this migration.
  const names = ["booking_media", "job_events", "bookings", "homepage_banners", "services", "service_categories", "customer_addresses", "employee_profiles", "mechanic_profiles", "customer_profiles", "mechanic_deposit_ledger", "audit_logs"];
  for (const name of names) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) {}
  }
});
