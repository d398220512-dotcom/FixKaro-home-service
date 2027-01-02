/// Lets a partner report a commission payment with a UTR number or screenshot, and adds the limit of unpaid commission.
/// The screenshot is a protected file, opened by the Owner with a short-lived token. Existing entries are not changed.
migrate((app) => {
  const has = (c, name) => { try { return !!c.fields.getByName(name).name; } catch (_) { return false; } };
  const ledger = app.findCollectionByNameOrId("partner_ledger");
  if (!has(ledger, "utr")) ledger.fields.add(new TextField({ name: "utr", max: 30 }));
  if (!has(ledger, "proof")) ledger.fields.add(new FileField({ name: "proof", maxSelect: 1, maxSize: 8388608, protected: true, mimeTypes: ["image/jpeg", "image/png", "image/webp"] }));
  if (!has(ledger, "claimAlertedAt")) ledger.fields.add(new DateField({ name: "claimAlertedAt" }));
  ledger.viewRule = '@request.auth.id != "" && @request.auth.role = "owner"';
  app.save(ledger);
  const settings = app.findCollectionByNameOrId("money_settings");
  if (!has(settings, "dueLimitPaise")) {
    settings.fields.add(new NumberField({ name: "dueLimitPaise", onlyInt: true, min: 0 }));
    app.save(settings);
    const row = app.findRecordsByFilter("money_settings", "id != ''", "", 1, 0)[0];
    row.set("dueLimitPaise", 100000);
    app.save(row);
  }
}, (app) => {
  // Intentionally non-destructive.
});
