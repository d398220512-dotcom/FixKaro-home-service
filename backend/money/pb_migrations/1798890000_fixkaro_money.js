/// Partner accounts: one settings record and a ledger. Both are closed to direct requests; only the money routes use them.
/// deltaPaise is the effect on what FixKaro owes the partner: cash job -commission, UPI job +share, payout -amount, collection +amount.
migrate((app) => {
  const missing = (name) => { try { app.findCollectionByNameOrId(name); return false; } catch (_) { return true; } };
  const txt = (name, required, max) => ({ name, type: "text", required, max });
  const num = (name, min) => ({ name, type: "number", onlyInt: true, min });
  if (missing("money_settings")) {
    app.save(new Collection({
      type: "base", name: "money_settings",
      fields: [{ name: "commissionPercent", type: "number", onlyInt: true, min: 0, max: 90 }, txt("upiId", false, 120), txt("upiName", false, 80)],
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    }));
    app.save(new Record(app.findCollectionByNameOrId("money_settings"), { commissionPercent: 20, upiId: "", upiName: "FixKaro" }));
  }
  if (missing("partner_ledger")) {
    app.save(new Collection({
      type: "base", name: "partner_ledger",
      fields: [
        { name: "partner", type: "relation", collectionId: app.findCollectionByNameOrId("users").id, maxSelect: 1, required: true, cascadeDelete: false },
        { name: "booking", type: "relation", collectionId: app.findCollectionByNameOrId("bookings").id, maxSelect: 1, required: false, cascadeDelete: false },
        txt("bookingCode", false, 40), txt("title", false, 200),
        { name: "kind", type: "select", values: ["job", "payout", "collection"], maxSelect: 1, required: true },
        { name: "method", type: "select", values: ["cash", "upi"], maxSelect: 1, required: false },
        num("amountPaise", 0), num("commissionPercent", 0), num("commissionPaise", 0), { name: "deltaPaise", type: "number", onlyInt: true },
        { name: "confirmed", type: "bool" }, { name: "cancelled", type: "bool" }, txt("note", false, 300), txt("clientKey", false, 60), { name: "alertedAt", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE INDEX idx_partner_ledger_partner ON partner_ledger (partner)",
        "CREATE UNIQUE INDEX idx_partner_ledger_booking ON partner_ledger (booking) WHERE booking != ''",
        "CREATE UNIQUE INDEX idx_partner_ledger_key ON partner_ledger (clientKey) WHERE clientKey != ''",
      ],
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    }));
  }
}, (app) => {
  // Intentionally non-destructive.
});
