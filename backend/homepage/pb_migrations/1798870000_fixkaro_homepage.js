/// One public record with the homepage content the Owner can change. Empty fields use the website's built-in text and photo.
migrate((app) => {
  try { app.findCollectionByNameOrId("site_home"); return; } catch (_) {}
  const owner = '(@request.auth.id != "" && @request.auth.role = "owner")';
  const txt = (name, max) => ({ name, type: "text", max });
  const home = new Collection({
    type: "base", name: "site_home",
    fields: [
      txt("titleTop", 60), txt("titleAccent", 60), txt("points", 300), txt("whatsapp", 20), txt("cities", 1000),
      { name: "photo", type: "file", maxSelect: 1, maxSize: 8388608, thumbs: ["1600x0"], mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: "", viewRule: "", createRule: null, updateRule: owner, deleteRule: null,
  });
  app.save(home);
  app.save(new Record(home, { whatsapp: "+919570159633", cities: "Hyderabad, Telangana" }));

  // Show categories in the order of the approved design, unless they were already rearranged.
  const order = ["Home Cleaning", "AC Repair & Service", "Refrigerator Repair", "Washing Machine Repair", "Electrician", "Plumbing", "Carpenter", "Painting", "RO & Water Purifier Repair", "Other Home Repairs & Maintenance"];
  const rows = app.findRecordsByFilter("catalog_categories", "id != ''", "", 500, 0);
  rows.forEach((r) => {
    const i = order.indexOf(r.getString("name"));
    if (i >= 0) { r.set("sortOrder", (i + 1) * 10); app.save(r); }
  });
}, (app) => {
  // Intentionally non-destructive.
});
