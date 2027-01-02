/// Puts the Owner's AC list (34 services in 5 sections) in the catalog and takes three categories off the site at the Owner's request.
/// A service that was already there keeps its record, price and photo and only gets its new name. Nothing is deleted.
migrate((app) => {
  // Section, name, price if new, minutes, included, not included, name until now.
  const list = [
    ["AC General Servicing", "Split AC General Service", 499, 60, "Filter, front panel and indoor coil cleaned\nDrain pipe and outdoor unit checked\nCooling checked before and after", "Gas refill", "AC Service and Cleaning"],
    ["AC General Servicing", "Window AC General Service", 449, 60, "Filter, grille and coil cleaned\nFan, thermostat and wiring checked", "Gas refill", ""],
    ["AC General Servicing", "AC Jet Wash Service", 699, 75, "High-pressure water wash of the indoor coil\nCover fitted so the wall and floor stay dry", "Gas refill", "Jet Pump Deep Wash"],
    ["AC General Servicing", "AC Filter Cleaning", 199, 30, "Filters of one AC removed and washed\nFront panel wiped", "Coil wash", ""],
    ["AC General Servicing", "AC Coil Cleaning", 499, 60, "Indoor cooling coil cleaned with coil cleaner\nDrain tray rinsed", "Outdoor unit wash", ""],
    ["AC General Servicing", "Outdoor Unit Cleaning", 349, 45, "Dust and leaves washed off the outdoor coil\nFan and fittings checked", "Units that need a crane or rope access", "Outdoor Unit Cleaning"],
    ["AC Installation & Removal", "Split AC Installation", 799, 120, "Indoor and outdoor unit fitted\nLevel, drain and cooling checked", "Extra copper pipe, wire and stand\nCore cutting in thick walls", "Installation and Uninstallation"],
    ["AC Installation & Removal", "Window AC Installation", 599, 75, "AC fitted in a ready window or frame\nGaps packed and cooling checked", "Frame, wood or grill work", ""],
    ["AC Installation & Removal", "Split AC Uninstallation", 499, 60, "Gas locked in the outdoor unit\nBoth units taken down safely", "Packing and transport", "AC Uninstallation Only"],
    ["AC Installation & Removal", "Window AC Uninstallation", 349, 45, "AC taken out of the window safely\nWiring made safe", "Packing and transport", ""],
    ["AC Installation & Removal", "AC Copper Pipe Installation", 599, 90, "Copper pipe laid and joined\nJoints tested for leaks", "Cost of the copper pipe and insulation", ""],
    ["AC Installation & Removal", "AC Outdoor Stand Installation", 349, 45, "Stand drilled and fixed to the wall\nOutdoor unit placed and tightened", "Cost of the stand", ""],
    ["AC Gas & Cooling Services", "AC Gas Refilling", 1800, 90, "Leak check before filling\nGas filled to the right pressure\nCooling tested after the refill", "Leak repair, if a leak is found", "AC Gas Refill"],
    ["AC Gas & Cooling Services", "AC Gas Leakage Repair", 699, 90, "Leak found with a pressure test\nOne leaking joint or valve sealed", "Gas refill after the repair", ""],
    ["AC Gas & Cooling Services", "AC Cooling Problem", 399, 45, "Filter, gas pressure and electrical parts tested\nYou get the repair cost before any work starts", "Spare parts", "AC Not Cooling"],
    ["AC Gas & Cooling Services", "AC Pipe Leakage Repair", 799, 90, "Leaking point on the copper pipe located\nPipe joint brazed or repaired", "Gas refill after the repair\nNew pipe", "Pipe and Coil Leakage"],
    ["AC Gas & Cooling Services", "AC Pressure Checking", 249, 30, "Gas pressure measured with a gauge\nYou are told if gas is low", "Gas refill", ""],
    ["AC Gas & Cooling Services", "AC Temperature Problem", 299, 45, "Temperature sensor and settings tested\nYou get the repair cost before any work starts", "New sensor", ""],
    ["AC Repair Services", "AC PCB Repair", 999, 120, "Board tested and faulty parts identified\nExisting board repaired where possible", "New board", "PCB Repair"],
    ["AC Repair Services", "AC Compressor Repair", 1499, 150, "Compressor and starting parts tested\nHonest advice on repair or replacement", "New compressor\nGas refill", "Compressor Repair"],
    ["AC Repair Services", "AC Fan Motor Repair", 899, 75, "Indoor or outdoor fan motor tested\nMotor repaired or replaced", "Cost of a new motor", "Fan Motor"],
    ["AC Repair Services", "AC Capacitor Replacement", 499, 30, "Capacitor tested with a meter\nOld capacitor replaced", "Cost of the capacitor", "Capacitor"],
    ["AC Repair Services", "AC Water Leakage Repair", 299, 45, "Drain tray and pipe cleaned\nIndoor unit level corrected if needed", "New drain pipe", "Water Leakage"],
    ["AC Repair Services", "AC Remote Repair", 299, 30, "Remote, sensor and display tested\nSettings corrected or reset", "New remote or display", "Remote and Display Problems"],
    ["AC Repair Services", "AC Wiring Repair", 399, 45, "AC power line, plug and MCB checked\nLoose or burnt connections repaired", "New cable or MCB", "Wiring and MCB"],
    ["AC Repair Services", "AC Noise Problem", 399, 45, "Both units checked for loose parts\nFan and mounting tightened", "Replacement parts", "Noise and Vibration"],
    ["AC Repair Services", "AC Swing Motor Repair", 399, 45, "Swing motor and flap tested\nMotor repaired or replaced", "Cost of a new motor", ""],
    ["AC Repair Services", "AC Sensor Replacement", 349, 30, "Faulty sensor confirmed with a meter\nNew sensor fitted and tested", "Cost of the sensor", ""],
    ["AC Other Services", "AC Annual Maintenance", 1499, 60, "Visits and dates agreed with you first\nCleaning and full check on each visit", "Gas refill\nSpare parts", ""],
    ["AC Other Services", "AC Inspection", 249, 30, "Cooling, gas pressure and wiring checked\nYou are told what needs work", "Repair work", ""],
    ["AC Other Services", "AC Coil Replacement", 1299, 150, "Damaged coil removed\nNew coil fitted and leak tested", "Cost of the coil\nGas refill", ""],
    ["AC Other Services", "AC Pipe Insulation", 299, 45, "Old pipe cover removed\nNew insulation and tape wrapped", "Cost of insulation above 3 metres", ""],
    ["AC Other Services", "AC Stabilizer Installation", 249, 30, "Stabilizer fixed to the wall\nConnected and voltage checked", "Cost of the stabilizer and wire", ""],
    ["AC Other Services", "AC Drain Pipe Cleaning", 249, 30, "Blocked drain pipe cleared\nWater flow tested", "New drain pipe", ""]
  ];
  const services = app.findCollectionByNameOrId("catalog_services");
  for (const c of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) {
    const name = c.getString("name");
    if (["Cook at Home", "Laundry & Ironing", "Kitchen Appliance Repair"].indexOf(name) >= 0) { c.set("hidden", true); app.save(c); }
    if (name !== "AC Repair & Service") continue;
    const old = {};
    for (const r of app.findRecordsByFilter("catalog_services", "category = {:c}", "-sortOrder", 5000, 0, { c: c.id })) old[r.getString("name")] = r;
    list.forEach(([section, service, price, minutes, includes, excludes, before], i) => {
      const key = old[service] ? service : before;
      const r = old[key] || new Record(services, { category: c.id, price: price });
      delete old[key];
      r.set("name", service); r.set("section", section); r.set("minutes", minutes); r.set("includes", includes); r.set("excludes", excludes); r.set("sortOrder", (i + 1) * 10); r.set("hidden", false);
      app.save(r);
    });
    for (const k of Object.keys(old)) { old[k].set("hidden", true); app.save(old[k]); } // not on the Owner's list
  }
}, (app) => {
  // Intentionally nothing: names, prices and what is shown can be changed from the Owner panel.
});
