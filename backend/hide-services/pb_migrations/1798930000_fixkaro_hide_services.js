/// Takes nine categories off the site at the Owner's request. They are hidden, not deleted: bookings keep working and the Owner can show them again.
migrate((app) => {
  const names = ["Salon for Women", "Salon for Men", "Pest Control", "Pet Grooming", "Party Decoration", "Mobile Phone Repair", "Car & Bike Wash", "Packers & Movers", "Laptop & Computer Repair"];
  for (const r of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) {
    if (names.indexOf(r.getString("name")) >= 0) { r.set("hidden", true); app.save(r); }
  }
}, (app) => {
  // Intentionally nothing: show a category again from the Owner panel.
});
