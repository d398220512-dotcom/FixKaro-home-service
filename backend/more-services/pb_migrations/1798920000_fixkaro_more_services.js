/// Adds service categories that customers commonly book at home, with starting prices the Owner can change in the panel.
/// A category name that already exists is left alone. RO and Other Repairs are shown again if they were hidden.
migrate((app) => {
  const list = [
    ["Pest Control", [["Cockroach Control", 799], ["General Pest Control", 999], ["Bed Bug Treatment", 1299], ["Termite Treatment", 1999], ["Mosquito Control", 899], ["Rat Control", 899]]],
    ["Salon for Women", [["Waxing", 499], ["Facial", 699], ["Threading", 149], ["Haircut", 349], ["Manicure and Pedicure", 599], ["Hair Spa", 699], ["Party Makeup", 1499], ["Mehndi", 499]]],
    ["Salon for Men", [["Haircut", 199], ["Shave and Beard Trim", 149], ["Haircut and Beard Combo", 299], ["Hair Colour", 349], ["Facial and Clean-up", 499], ["Head Massage", 249]]],
    ["Kitchen Appliance Repair", [["Chimney Cleaning", 699], ["Chimney Repair", 399], ["Microwave Repair", 349], ["Gas Stove Repair", 249], ["Mixer Grinder Repair", 199], ["Induction Repair", 299], ["Dishwasher Repair", 499]]],
    ["Geyser Repair", [["Geyser Service", 399], ["Geyser Not Heating", 299], ["Water Leakage", 299], ["Geyser Installation", 499], ["Geyser Uninstallation", 299], ["Thermostat / Element Replacement", 499]]],
    ["TV Repair & Installation", [["TV Wall Mounting", 399], ["TV Uninstallation", 249], ["No Picture / No Sound", 399], ["Display Problem", 499], ["Set-top Box Setup", 199], ["Home Theatre Setup", 499]]],
    ["CCTV & Smart Home", [["CCTV Installation", 499], ["CCTV Repair", 299], ["Video Doorbell Setup", 399], ["Smart Lock Installation", 699], ["Wi-Fi Router Setup", 249], ["Intercom Repair", 299]]],
    ["Laptop & Computer Repair", [["Laptop Not Starting", 399], ["Slow Computer / Software Setup", 349], ["Keyboard Problem", 399], ["Laptop Battery Problem", 399], ["Printer Setup and Repair", 299], ["Data Backup", 499]]],
    ["Mobile Phone Repair", [["Mobile Screen Repair", 499], ["Mobile Battery Replacement", 399], ["Charging Problem", 299], ["Speaker / Mic Problem", 299], ["Mobile Software Problem", 249]]],
    ["Inverter & Battery", [["Inverter Repair", 349], ["Battery Check and Water Top-up", 199], ["Inverter Battery Installation", 399], ["UPS Repair", 299], ["Solar Panel Cleaning", 699]]],
    ["Packers & Movers", [["Single Item Shifting", 499], ["Mini Truck with Helper", 999], ["1 BHK Shifting", 3999], ["2 BHK Shifting", 6999], ["3 BHK Shifting", 9999], ["Packing Only", 1499]]],
    ["Car & Bike Wash", [["Bike Wash", 149], ["Car Exterior Wash", 299], ["Car Interior Cleaning", 499], ["Full Car Cleaning", 799], ["Car Battery Jump-start", 399]]],
    ["Gardening", [["Gardener Visit", 299], ["Plant Trimming", 349], ["Repotting", 249], ["Balcony Garden Setup", 1499], ["Lawn Cutting", 499], ["Plant Pest Spray", 349]]],
    ["Laundry & Ironing", [["Ironing (10 clothes)", 149], ["Wash and Fold (5 kg)", 299], ["Wash and Iron (5 kg)", 399], ["Dry Cleaning (1 piece)", 149], ["Blanket / Curtain Wash", 299], ["Shoe Cleaning", 199]]],
    ["Cook at Home", [["Breakfast Cook", 299], ["Cook for One Meal", 399], ["Full-day Cook", 899], ["Party Cook (20 people)", 1999], ["Kitchen Helper", 499]]],
    ["Party Decoration", [["Birthday Decoration", 1499], ["Balloon Decoration", 999], ["Anniversary Decoration", 1799], ["Baby Shower Decoration", 1999], ["Festival / Puja Decoration", 1499], ["Event Photographer", 2999]]],
    ["Pet Grooming", [["Dog Bath", 599], ["Full Dog Grooming", 1199], ["Cat Grooming", 899], ["Pet Nail Trimming", 249], ["Tick and Flea Treatment", 499]]],
    ["Home Decor", [["Wallpaper Installation", 999], ["Curtain / Blind Fitting", 249], ["Picture / Mirror Hanging", 199], ["Decorative Lights", 399], ["Furniture Rearranging", 499]]]
  ];
  const categories = app.findCollectionByNameOrId("catalog_categories"), services = app.findCollectionByNameOrId("catalog_services");
  const top = (name) => app.findRecordsByFilter(name, "id != ''", "-sortOrder", 5000, 0).reduce((n, r) => Math.max(n, r.getInt("sortOrder")), 0);
  let c = top("catalog_categories"), s = top("catalog_services");
  const byName = {};
  for (const r of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) byName[r.getString("name").toLowerCase()] = r;
  for (const name of ["RO & Water Purifier Repair", "Other Home Repairs & Maintenance"]) {
    const r = byName[name.toLowerCase()];
    if (r && r.getBool("hidden")) { r.set("hidden", false); app.save(r); }
  }
  for (const [name, items] of list) {
    if (byName[name.toLowerCase()]) continue;
    const category = new Record(categories, { name: name, sortOrder: (c += 10) });
    app.save(category);
    for (const [service, price] of items) app.save(new Record(services, { category: category.id, name: service, price: price, sortOrder: (s += 10) }));
  }
}, (app) => {
  // Intentionally non-destructive: bookings may already use these services.
});
