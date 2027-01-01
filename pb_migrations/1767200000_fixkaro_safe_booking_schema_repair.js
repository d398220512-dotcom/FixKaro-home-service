/// FixKaro safe forward schema repair.
/// Adds missing booking dependencies and repairs the services.category relation.
/// Existing collections and records are preserved; existing fields are not overwritten.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") {
    throw new Error('Required auth collection "users" is missing or is not an auth collection.');
  }

  const find = (name) => { try { return app.findCollectionByNameOrId(name); } catch (_) { return null; } };
  const has = (collection, name) => {
    try { collection.fields.getByName(name); return true; } catch (_) { return false; }
  };
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const rel = (name, collectionId, required = false) => new RelationField({
    name, collectionId, maxSelect: 1, required
  });
  const txt = (name, required = false, max = 0) => new TextField({ name, required, max });
  const num = (name, required = false) => new NumberField({ name, required });
  const bool = (name, required = false) => new BoolField({ name, required });
  const date = (name, required = false) => new DateField({ name, required });
  const select = (name, values, required = false) => new SelectField({
    name, values, maxSelect: 1, required
  });

  // Create category collection only when absent.
  let categories = find("service_categories");
  if (!categories) {
    categories = new Collection({
      type: "base",
      name: "service_categories",
      fields: [
        txt("categoryId", true, 100), txt("name", true, 160),
        txt("description", false, 1000), num("sortOrder"),
        bool("isActive"), new FileField({ name: "photo", maxSelect: 1, maxSize: 10485760,
          mimeTypes: ["image/jpeg", "image/png", "image/webp"] })
      ],
      listRule: 'isActive = true || ' + owner,
      viewRule: 'isActive = true || ' + owner,
      createRule: owner, updateRule: owner, deleteRule: owner,
      indexes: ["CREATE UNIQUE INDEX idx_service_categories_key ON service_categories (categoryId)"]
    });
    app.save(categories);
  }

  // Ensure services.category is a relation to service_categories.
  // Never silently accept a pre-existing text/number field with the same name:
  // that would leave the booking schema incompatible while appearing successful.
  const services = find("services");
  if (services) {
    let categoryField = null;
    try { categoryField = services.fields.getByName("category"); } catch (_) {}
    if (!categoryField) {
      services.fields.add(rel("category", categories.id, true));
      app.save(services);
    } else if (categoryField.type !== "relation" || categoryField.collectionId !== categories.id) {
      throw new Error(
        "Existing services.category field is not a relation to service_categories. " +
        "Stop migration and review the live services schema/data before changing it."
      );
    }
  }

  // Address records are a booking dependency. Add only if the collection is absent.
  let addresses = find("customer_addresses");
  if (!addresses) {
    addresses = new Collection({
      type: "base", name: "customer_addresses",
      fields: [
        rel("customer", users.id, true), txt("label", false, 60),
        txt("recipientName", true, 120), txt("phone", true, 30),
        txt("line1", true, 255), txt("line2", false, 255),
        txt("landmark", false, 160), txt("city", true, 100),
        txt("district", false, 100), txt("state", true, 100),
        txt("pincode", true, 10), num("latitude"), num("longitude"), bool("isDefault")
      ],
      listRule: owner + ' || customer = @request.auth.id',
      viewRule: owner + ' || customer = @request.auth.id',
      createRule: '@request.auth.id != "" && @request.auth.role = "customer" && customer = @request.auth.id',
      updateRule: '@request.auth.id != "" && @request.auth.role = "customer" && customer = @request.auth.id',
      deleteRule: owner + ' || (@request.auth.role = "customer" && customer = @request.auth.id)',
      indexes: ["CREATE INDEX idx_customer_addresses_customer ON customer_addresses (customer)"]
    });
    app.save(addresses);
  }

  // Bookings are created only if absent; never replace an existing production collection.
  if (!find("bookings")) {
    if (!services) throw new Error('Cannot create bookings: "services" collection is missing.');
    app.save(new Collection({
      type: "base", name: "bookings",
      fields: [
        rel("customer", users.id, true), rel("mechanic", users.id),
        rel("service", services.id, true), rel("address", addresses.id, true),
        txt("categoryId", true, 100), txt("serviceId", true, 120),
        date("scheduledAt", true),
        select("status", ["requested", "assigned", "accepted", "on_the_way", "arrived",
          "work_started", "extra_work_pending", "completion_pending", "confirmed",
          "completed", "cancelled", "disputed"], true),
        num("quotedAmountPaise"), num("agreedAmountPaise"),
        txt("customerIssue", false, 3000), txt("cancellationReason", false, 1000),
        date("confirmedAt"), date("completedAt")
      ],
      listRule: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
      viewRule: owner + ' || customer = @request.auth.id || mechanic = @request.auth.id',
      createRule: null, updateRule: null, deleteRule: null,
      indexes: [
        "CREATE INDEX idx_bookings_customer_status ON bookings (customer, status)",
        "CREATE INDEX idx_bookings_mechanic_status ON bookings (mechanic, status)",
        "CREATE INDEX idx_bookings_scheduled_at ON bookings (scheduledAt)"
      ]
    }));
  }
}, (app) => {
  // Intentionally non-destructive: no collection or record is deleted on rollback.
});
