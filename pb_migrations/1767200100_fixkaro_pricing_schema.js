/// FixKaro trusted pricing schema. Direct collection CRUD stays locked; custom hooks are the only writers.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  if (!users || users.type !== "auth") throw new Error('Pricing migration requires the users auth collection.');
  const bookings = app.findCollectionByNameOrId("bookings");
  if (!bookings) throw new Error('Pricing migration requires the bookings collection.');
  const hasCollection = (name) => { try { app.findCollectionByNameOrId(name); return true; } catch (_) { return false; } };
  const text = (name, required = false, max = 0) => new TextField({ name, required, max });
  const number = (name, required = false) => new NumberField({ name, required });
  const select = (name, values, required = false) => new SelectField({ name, values, maxSelect: 1, required });
  const date = (name, required = false) => new DateField({ name, required });
  const rel = (name, collectionId, required = false) => new RelationField({ name, collectionId, maxSelect: 1, required });

  if (!hasCollection("price_records")) {
    app.save(new Collection({
      type: "base",
      name: "price_records",
      fields: [
        text("categoryId", true, 100),
        text("serviceId", true, 120),
        number("amountPaise", true),
        select("source", ["catalog", "mechanic"], true),
        select("status", ["pending", "approved", "rejected", "superseded"], true),
        rel("mechanic", users.id),
        text("reason", false, 1000),
        text("approvedBy", false, 80),
        date("effectiveAt")
      ],
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
      indexes: [
        "CREATE INDEX idx_price_records_service_status_effective ON price_records (categoryId, serviceId, status, effectiveAt)",
        "CREATE INDEX idx_price_records_mechanic_status ON price_records (mechanic, status)"
      ]
    }));
  }

  if (!hasCollection("booking_price_snapshots")) {
    app.save(new Collection({
      type: "base",
      name: "booking_price_snapshots",
      fields: [
        rel("booking", bookings.id, true),
        rel("priceRecord", app.findCollectionByNameOrId("price_records").id, true),
        rel("customer", users.id, true),
        rel("mechanic", users.id, true),
        text("categoryId", true, 100),
        text("serviceId", true, 120),
        number("amountPaise", true),
        date("agreedAt", true)
      ],
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
      indexes: [
        "CREATE UNIQUE INDEX idx_booking_price_snapshot_booking ON booking_price_snapshots (booking)",
        "CREATE INDEX idx_booking_price_snapshot_customer ON booking_price_snapshots (customer)"
      ]
    }));
  }
}, (app) => {
  // Intentionally non-destructive: retain approved price history and confirmed booking snapshots.
});
