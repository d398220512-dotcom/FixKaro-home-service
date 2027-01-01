/// FixKaro booking v1: customer_addresses, price_records and bookings.
/// Adds new collections only. It never changes users, services, customer_profiles or their records.
/// Seeds the prices shown on the website; the Owner can change them later.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const exists = (name) => { try { app.findCollectionByNameOrId(name); return true; } catch (_) { return false; } };
  for (const name of ["customer_addresses", "price_records", "bookings"]) {
    if (exists(name)) throw new Error("Collection " + name + " already exists. Nothing was changed; review it first.");
  }
  const owner = '@request.auth.id != "" && @request.auth.role = "owner"';
  const own = '(@request.auth.id != "" && customer = @request.auth.id)';
  const txt = (name, required, max) => ({ name, type: "text", required: !!required, max: max || 0 });
  const num = (name, required) => ({ name, type: "number", required: !!required, onlyInt: true });
  const date = (name, required) => ({ name, type: "date", required: !!required });
  const select = (name, values, required) => ({ name, type: "select", values, maxSelect: 1, required: !!required });
  const rel = (name, id, required) => ({ name, type: "relation", collectionId: id, maxSelect: 1, required: !!required, cascadeDelete: false });
  const stamps = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];

  const addresses = new Collection({
    type: "base", name: "customer_addresses",
    fields: [
      rel("customer", users.id, true), txt("label", false, 60), txt("recipientName", true, 120), txt("phone", true, 30),
      txt("line1", true, 500), txt("line2", false, 255), txt("landmark", false, 160), txt("city", true, 100),
      txt("district", false, 100), txt("state", true, 100), txt("pincode", true, 10), { name: "isDefault", type: "bool" },
    ].concat(stamps),
    indexes: ["CREATE INDEX idx_customer_addresses_customer ON customer_addresses (customer)"],
    listRule: owner + " || " + own, viewRule: owner + " || " + own,
    createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(addresses);

  const prices = new Collection({
    type: "base", name: "price_records",
    fields: [
      txt("categoryId", true, 100), txt("serviceId", true, 120), num("amountPaise", true),
      select("source", ["catalog", "mechanic"], true),
      select("status", ["pending", "approved", "rejected", "superseded"], true),
      rel("mechanic", users.id, false), txt("reason", false, 1000), txt("approvedBy", false, 80), date("effectiveAt", false),
    ].concat(stamps),
    indexes: ["CREATE INDEX idx_price_records_lookup ON price_records (categoryId, serviceId, status, effectiveAt)"],
    listRule: owner, viewRule: owner, createRule: null, updateRule: null, deleteRule: null,
  });
  app.save(prices);

  app.save(new Collection({
    type: "base", name: "bookings",
    fields: [
      txt("bookingCode", true, 20), rel("customer", users.id, true), rel("mechanic", users.id, false), rel("address", addresses.id, true),
      txt("categoryId", true, 100), txt("serviceId", true, 120), date("scheduledAt", true),
      select("status", ["requested", "assigned", "accepted", "on_the_way", "arrived", "work_started", "extra_work_pending",
        "completion_pending", "confirmed", "completed", "cancelled", "disputed"], true),
      num("quotedAmountPaise", true), num("agreedAmountPaise", true),
      select("paymentStatus", ["unpaid", "pending", "paid", "customer_confirmed_cash", "failed", "refunded"], true), num("paidAmountPaise", false),
      txt("contactName", true, 120), txt("contactPhone", true, 30), txt("addressText", true, 1000),
      txt("customerIssue", false, 3000), txt("cancellationReason", false, 1000), date("assignedAt", false), date("confirmedAt", false), date("completedAt", false),
    ].concat(stamps),
    indexes: [
      "CREATE UNIQUE INDEX idx_bookings_code ON bookings (bookingCode)",
      "CREATE INDEX idx_bookings_customer_status ON bookings (customer, status)",
      "CREATE INDEX idx_bookings_mechanic_status ON bookings (mechanic, status)",
      "CREATE INDEX idx_bookings_scheduled_at ON bookings (scheduledAt)",
    ],
    listRule: owner + " || " + own + ' || (@request.auth.id != "" && mechanic = @request.auth.id)',
    viewRule: owner + " || " + own + ' || (@request.auth.id != "" && mechanic = @request.auth.id)',
    createRule: null, updateRule: null, deleteRule: null,
  }));

  // [category, service, price in paise]
  const seed = [
    ["AC Repair & Service", "AC Gas Refill", 180000],
    ["AC Repair & Service", "AC Service and Cleaning", 49900],
    ["AC Repair & Service", "AC Not Cooling", 39900],
    ["AC Repair & Service", "Water Leakage", 29900],
    ["AC Repair & Service", "Installation and Uninstallation", 79900],
    ["AC Repair & Service", "Jet Pump Deep Wash", 69900],
    ["AC Repair & Service", "Noise and Vibration", 39900],
    ["AC Repair & Service", "Remote and Display Problems", 29900],
    ["AC Repair & Service", "Compressor Repair", 149900],
    ["AC Repair & Service", "PCB Repair", 99900],
    ["AC Repair & Service", "Fan Motor", 89900],
    ["AC Repair & Service", "Capacitor", 49900],
    ["AC Repair & Service", "Pipe and Coil Leakage", 79900],
    ["AC Repair & Service", "Wiring and MCB", 39900],
    ["Refrigerator Repair", "Not Cooling", 39900],
    ["Refrigerator Repair", "Gas Refill", 149900],
    ["Refrigerator Repair", "Water Leakage", 29900],
    ["Refrigerator Repair", "Compressor Repair", 129900],
    ["Refrigerator Repair", "Thermostat Repair", 49900],
    ["Refrigerator Repair", "Door Seal Replacement", 39900],
    ["Refrigerator Repair", "Defrost Problem", 49900],
    ["Refrigerator Repair", "Noise Problem", 29900],
    ["Washing Machine Repair", "Machine Not Starting", 29900],
    ["Washing Machine Repair", "Water Inlet / Drainage", 34900],
    ["Washing Machine Repair", "Spin Problem", 39900],
    ["Washing Machine Repair", "Drum Noise / Vibration", 39900],
    ["Washing Machine Repair", "Motor Repair", 99900],
    ["Washing Machine Repair", "PCB Repair", 99900],
    ["Washing Machine Repair", "Installation", 49900],
    ["Washing Machine Repair", "Deep Cleaning", 59900],
    ["Electrician", "Fan Installation / Repair", 19900],
    ["Electrician", "Light / LED Installation", 14900],
    ["Electrician", "Switch / Socket Repair", 14900],
    ["Electrician", "MCB / Fuse Repair", 24900],
    ["Electrician", "House Wiring", 49900],
    ["Electrician", "Doorbell Installation", 19900],
    ["Electrician", "Inverter Installation", 49900],
    ["Electrician", "Short Circuit Inspection", 29900],
    ["Plumbing", "Tap / Mixer Repair", 19900],
    ["Plumbing", "Pipe Leakage", 24900],
    ["Plumbing", "Drain Blockage", 29900],
    ["Plumbing", "Flush Tank Repair", 24900],
    ["Plumbing", "Wash Basin Installation", 49900],
    ["Plumbing", "Bathroom Fitting", 39900],
    ["Plumbing", "Water Tank Cleaning", 69900],
    ["Plumbing", "Motor / Pump Repair", 49900],
    ["RO & Water Purifier Repair", "RO General Service", 39900],
    ["RO & Water Purifier Repair", "Filter Replacement", 49900],
    ["RO & Water Purifier Repair", "Membrane Replacement", 99900],
    ["RO & Water Purifier Repair", "Water Leakage", 24900],
    ["RO & Water Purifier Repair", "Low Water Flow", 29900],
    ["RO & Water Purifier Repair", "Installation / Uninstallation", 49900],
    ["RO & Water Purifier Repair", "Electrical / Pump Issue", 49900],
    ["Carpenter", "Furniture Assembly", 39900],
    ["Carpenter", "Door Repair", 29900],
    ["Carpenter", "Hinge / Handle Repair", 19900],
    ["Carpenter", "Bed / Wardrobe Repair", 39900],
    ["Carpenter", "Curtain / Shelf Installation", 24900],
    ["Carpenter", "Drawer / Cabinet Repair", 29900],
    ["Painting", "Wall Painting", 99900],
    ["Painting", "Single Room Painting", 249900],
    ["Painting", "Touch-up Work", 49900],
    ["Painting", "Waterproofing", 149900],
    ["Painting", "Texture / Decorative Painting", 199900],
    ["Painting", "Door / Grill Painting", 69900],
    ["Home Cleaning", "Full Home Deep Cleaning", 249900],
    ["Home Cleaning", "Bathroom Cleaning", 39900],
    ["Home Cleaning", "Kitchen Cleaning", 69900],
    ["Home Cleaning", "Sofa Cleaning", 49900],
    ["Home Cleaning", "Mattress Cleaning", 39900],
    ["Home Cleaning", "Move-in / Move-out Cleaning", 299900],
    ["Other Home Repairs & Maintenance", "Door / Lock Repair", 24900],
    ["Other Home Repairs & Maintenance", "Window Repair", 29900],
    ["Other Home Repairs & Maintenance", "Appliance Installation", 39900],
    ["Other Home Repairs & Maintenance", "Curtain / Blind Installation", 24900],
    ["Other Home Repairs & Maintenance", "Minor Civil Repairs", 49900],
    ["Other Home Repairs & Maintenance", "General Handyman Visit", 29900]
  ];
  const effectiveAt = new Date().toISOString();
  for (const [categoryId, serviceId, amountPaise] of seed) {
    app.save(new Record(prices, { categoryId, serviceId, amountPaise, source: "catalog", status: "approved", approvedBy: "initial website prices", effectiveAt }));
  }
}, (app) => {
  // Intentionally non-destructive: bookings and prices are kept on rollback.
});
