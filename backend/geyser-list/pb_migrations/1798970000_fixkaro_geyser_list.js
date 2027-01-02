/// Puts the Owner's geyser list (32 services in 5 sections) in the catalog. The category becomes "Geyser Repair & Service".
/// A service that was already there keeps its record, price and photo and only gets its new name. Nothing is deleted.
migrate((app) => {
  // Section, name, price if new, minutes, included, not included, name until now.
  const list = [
    ["Geyser Installation Services", "New Geyser Installation", 499, 60, "Geyser mounted and pipes connected\nLeak and heating test", "Pipes, valve and plug point", "Geyser Installation"],
    ["Geyser Installation Services", "Instant Geyser Installation", 399, 45, "Small instant geyser fixed and connected\nLeak and heating test", "Pipes and plug point", ""],
    ["Geyser Installation Services", "Storage Geyser Installation", 549, 75, "Storage geyser mounted on a strong wall\nSafety valve fitted, leak and heating test", "Pipes, valve and plug point", ""],
    ["Geyser Installation Services", "Geyser Uninstallation", 299, 45, "Water drained\nGeyser taken down and lines closed", "Transport", "Geyser Uninstallation"],
    ["Geyser Installation Services", "Geyser Pipe Connection", 199, 30, "Inlet and outlet pipes connected\nLeak tested", "Cost of the pipes", ""],
    ["Geyser Installation Services", "Geyser Wall Mounting", 249, 45, "Bracket drilled and fixed\nGeyser hung and levelled", "Cost of the bracket\nPipe connection", ""],
    ["Geyser Repair Services", "Geyser Not Heating", 299, 45, "Thermostat, element and supply tested\nReason explained with the repair cost", "Spare parts", "Geyser Not Heating"],
    ["Geyser Repair Services", "Heating Element Replacement", 499, 60, "Old element removed\nNew element fitted and heating tested", "Cost of the element", "Thermostat / Element Replacement"],
    ["Geyser Repair Services", "Thermostat Repair", 349, 45, "Thermostat tested and set\nRepaired or replaced", "Cost of a new thermostat", ""],
    ["Geyser Repair Services", "Thermal Cutout Repair", 299, 45, "Safety cutout tested\nRepaired or replaced", "Cost of a new cutout", ""],
    ["Geyser Repair Services", "Geyser Wiring Repair", 249, 45, "Loose or burnt wires repaired\nEarthing checked", "New cable, plug or MCB", ""],
    ["Geyser Repair Services", "Geyser Indicator Repair", 199, 30, "Indicator light and its wire checked\nLight repaired or replaced", "Cost of the light", ""],
    ["Geyser Repair Services", "Geyser Switch Repair", 199, 30, "Geyser switch and connection checked\nSwitch repaired or replaced", "Cost of the switch", ""],
    ["Geyser Repair Services", "Geyser PCB Repair", 699, 90, "Control board tested\nExisting board repaired where possible", "New board", ""],
    ["Geyser Leakage & Water Services", "Geyser Water Leakage Repair", 299, 45, "Inlet, outlet and tank checked\nJoint leakage repaired", "Tank replacement", "Water Leakage"],
    ["Geyser Leakage & Water Services", "Pressure Valve Replacement", 249, 30, "Old valve removed\nNew valve fitted and tested", "Cost of the valve", ""],
    ["Geyser Leakage & Water Services", "Geyser Pipe Replacement", 199, 30, "Damaged connection pipe removed\nNew pipe fitted and leak tested", "Cost of the pipe", ""],
    ["Geyser Leakage & Water Services", "Water Pressure Problem", 249, 45, "Inlet, valve and filter checked\nBlockage at the geyser cleared", "Pump or main line work", ""],
    ["Geyser Leakage & Water Services", "Hot Water Flow Problem", 249, 45, "Hot water line and mixer checked\nBlockage at the geyser cleared", "New mixer or pipe", ""],
    ["Geyser Leakage & Water Services", "Geyser Gasket Replacement", 349, 60, "Old seal removed and surface cleaned\nNew gasket fitted and leak tested", "Cost of the gasket", ""],
    ["Geyser Cleaning & Maintenance", "Geyser Tank Cleaning", 499, 75, "Tank drained and cleaned from inside\nLeak tested after refitting", "Spare parts", ""],
    ["Geyser Cleaning & Maintenance", "Geyser Descaling", 549, 90, "Hard water scale removed from tank and element\nHeating tested", "New element", ""],
    ["Geyser Cleaning & Maintenance", "Geyser Sediment Cleaning", 399, 60, "Settled dirt flushed out of the tank\nWater flow tested", "Scale removal from the element", ""],
    ["Geyser Cleaning & Maintenance", "Anode Rod Replacement", 349, 45, "Old rod removed\nNew rod fitted and leak tested", "Cost of the rod", ""],
    ["Geyser Cleaning & Maintenance", "Geyser General Service", 399, 75, "Tank drained and scale removed\nHeating rod cleaned\nSafety valve checked", "Spare parts\nGas geysers", "Geyser Service"],
    ["Geyser Cleaning & Maintenance", "Geyser Safety Inspection", 199, 30, "Earthing, wiring and cutout tested\nSafety valve and leakage checked", "Repair work", ""],
    ["Geyser Other Services", "Geyser Noise Problem", 299, 45, "Scale, element and mounting checked\nYou get the repair cost before any work starts", "Spare parts", ""],
    ["Geyser Other Services", "Geyser Overheating Problem", 299, 45, "Thermostat and cutout tested\nYou get the repair cost before any work starts", "Spare parts", ""],
    ["Geyser Other Services", "Auto Cut-off Repair", 299, 45, "Auto cut-off tested\nRepaired or replaced", "Cost of the part", ""],
    ["Geyser Other Services", "Geyser Insulation Repair", 449, 60, "Insulation around the tank checked\nDamaged part packed again", "Cost of the material", ""],
    ["Geyser Other Services", "Geyser Inspection", 199, 30, "Heating, wiring and leakage checked\nYou are told what needs work", "Repair work", ""],
    ["Geyser Other Services", "Geyser Annual Maintenance", 999, 60, "Visits and dates agreed with you first\nCleaning and safety check on each visit", "Spare parts", ""]
  ];
  const services = app.findCollectionByNameOrId("catalog_services");
  for (const c of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) {
    const name = c.getString("name");
    if (name !== "Geyser Repair" && name !== "Geyser Repair & Service") continue;
    c.set("name", "Geyser Repair & Service"); app.save(c);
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
