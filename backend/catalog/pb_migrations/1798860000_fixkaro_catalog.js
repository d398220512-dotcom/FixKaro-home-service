/// Catalog the Owner manages from the panel or the PocketBase dashboard: categories, services (photo + price) and banners.
/// Filled from the current price list, so prices the Owner already changed are kept. The old "services" collection is not touched.
/// "hidden" is off by default, so a record added in the dashboard shows on the site straight away.
migrate((app) => {
  const exists = (name) => { try { app.findCollectionByNameOrId(name); return true; } catch (_) { return false; } };
  if (exists("catalog_services")) return;
  const owner = '(@request.auth.id != "" && @request.auth.role = "owner")';
  const stamps = [{ name: "created", type: "autodate", onCreate: true, onUpdate: false }, { name: "updated", type: "autodate", onCreate: true, onUpdate: true }];
  const photo = (required, thumbs) => ({ name: "photo", type: "file", maxSelect: 1, maxSize: 8388608, required, thumbs, mimeTypes: ["image/jpeg", "image/png", "image/webp"] });
  const order = { name: "sortOrder", type: "number", onlyInt: true }, hidden = { name: "hidden", type: "bool" };

  const categories = new Collection({
    type: "base", name: "catalog_categories",
    fields: [{ name: "name", type: "text", required: true, max: 100 }, photo(false, ["600x400"]), order, hidden].concat(stamps),
    indexes: ["CREATE UNIQUE INDEX idx_catalog_categories_name ON catalog_categories (name)"],
    listRule: "hidden = false || " + owner, viewRule: "hidden = false || " + owner, createRule: owner, updateRule: owner, deleteRule: null,
  });
  app.save(categories);

  const services = new Collection({
    type: "base", name: "catalog_services",
    fields: [
      { name: "category", type: "relation", collectionId: categories.id, maxSelect: 1, required: true, cascadeDelete: false },
      { name: "name", type: "text", required: true, max: 120 }, { name: "price", type: "number", required: true, onlyInt: true, min: 1, max: 1000000 },
      photo(false, ["600x400"]), order, hidden,
    ].concat(stamps),
    indexes: ["CREATE UNIQUE INDEX idx_catalog_services_name ON catalog_services (category, name)"],
    listRule: "(hidden = false && category.hidden = false) || " + owner, viewRule: "(hidden = false && category.hidden = false) || " + owner,
    createRule: owner, updateRule: owner, deleteRule: null,
  });
  app.save(services);

  app.save(new Collection({
    type: "base", name: "catalog_banners",
    fields: [
      { name: "title", type: "text", required: true, max: 80 }, { name: "subtitle", type: "text", max: 140 }, photo(true, ["1200x500"]),
      { name: "service", type: "relation", collectionId: services.id, maxSelect: 1, cascadeDelete: false }, order, hidden,
    ].concat(stamps),
    listRule: "hidden = false || " + owner, viewRule: "hidden = false || " + owner, createRule: owner, updateRule: owner, deleteRule: owner,
  }));

  // First appearance gives the order, the newest approved record gives the price.
  const seen = {}, list = [];
  for (const r of app.findRecordsByFilter("price_records", "mechanic = ''", "@rowid", 5000, 0)) {
    const key = r.getString("categoryId") + "|" + r.getString("serviceId");
    if (!seen[key]) { seen[key] = { c: r.getString("categoryId"), s: r.getString("serviceId"), paise: 0 }; list.push(seen[key]); }
    if (r.getString("status") === "approved") seen[key].paise = r.getInt("amountPaise");
  }
  const ids = {};
  let c = 0, s = 0;
  for (const x of list) {
    if (x.paise < 100) continue;
    if (!ids[x.c]) {
      const rec = new Record(categories, { name: x.c, sortOrder: (c += 10) });
      app.save(rec); ids[x.c] = rec.id;
    }
    app.save(new Record(services, { category: ids[x.c], name: x.s, price: Math.round(x.paise / 100), sortOrder: (s += 10) }));
  }
}, (app) => {
  // Intentionally non-destructive.
});
