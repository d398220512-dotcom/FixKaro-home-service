/// Puts the Owner's own service lists in the catalog, one list for each category below.
/// A service that was already there keeps its record, price and photo and only gets its new name. Nothing is deleted.
migrate((app) => {
  // Section, name, price if new, minutes, included, not included, name until now.
  const lists = {
    "RO & Water Purifier Repair": [
      ["Installation & Shifting", "New RO Installation", 499, 60, "Place checked and bracket fixed\nWater, drain and power connected\nLeak and flow test", "Extra pipe, valve or stand", "Installation / Uninstallation"],
      ["Installation & Shifting", "Under-Sink RO Installation", 599, 75, "Space under the sink checked\nPurifier and RO tap fitted\nLeak and flow test", "Extra pipe, valve or tap", ""],
      ["Installation & Shifting", "Countertop RO Installation", 399, 45, "Purifier placed and connected\nWater flow tested", "Extra pipe or tap", ""],
      ["Installation & Shifting", "RO Uninstallation", 249, 30, "Water and power closed first\nPurifier taken down, pipes closed", "Transport", ""],
      ["Installation & Shifting", "RO Shifting", 599, 90, "Purifier removed and fitted at the new place\nPipes and power connected\nFull machine test", "Transport between homes\nExtra pipe", ""],
      ["Installation & Shifting", "RO Pipe & Tap Installation", 199, 30, "Inlet and outlet pipes fitted\nRO tap fitted and leak tested", "Cost of pipe and tap", ""],
      ["General Service & Cleaning", "RO General Service", 399, 60, "Purifier opened and cleaned\nFilters, pump and valves checked\nFlow and leakage tested", "Filters and membrane", "RO General Service"],
      ["General Service & Cleaning", "RO Deep Cleaning", 599, 90, "Cover opened, washable parts cleaned\nHousings and pipes checked\nMachine fitted back and tested", "Filters and membrane", ""],
      ["General Service & Cleaning", "RO Tank Cleaning", 299, 45, "Purifier tank emptied and cleaned\nFitted back and leak tested", "Overhead water tank", ""],
      ["General Service & Cleaning", "RO Filter Cleaning", 199, 30, "Filter housing opened and cleaned\nSeals checked and leak tested", "New filters", ""],
      ["General Service & Cleaning", "RO Complete Checkup", 199, 30, "Filters, membrane, pump and wiring checked\nFlow and TDS tested\nTold which parts need work", "Repair and spare parts", "RO Check-up"],
      ["Filter & Membrane Replacement", "Sediment Filter Replacement", 149, 30, "Old filter removed\nRight size filter fitted and leak tested", "Cost of the filter", ""],
      ["Filter & Membrane Replacement", "Carbon Filter Replacement", 149, 30, "Old filter removed\nNew filter fitted and flushed", "Cost of the filter", ""],
      ["Filter & Membrane Replacement", "Pre Filter Replacement", 149, 30, "Old pre filter removed\nNew one fitted, housing and flow checked", "Cost of the filter", ""],
      ["Filter & Membrane Replacement", "Post Carbon Filter Replacement", 149, 30, "Old filter removed\nNew filter fitted, flushed and tested", "Cost of the filter", ""],
      ["Filter & Membrane Replacement", "RO Membrane Replacement", 999, 60, "Old membrane removed, housing cleaned\nNew membrane fitted\nFlow and TDS checked", "Cost of the membrane", "Membrane Replacement"],
      ["Filter & Membrane Replacement", "UV Lamp Replacement", 249, 30, "Old lamp removed\nMatching lamp fitted and tested", "Cost of the lamp", ""],
      ["Filter & Membrane Replacement", "UF Filter Replacement", 199, 30, "Old UF filter removed\nNew one fitted, seals and flow checked", "Cost of the filter", ""],
      ["Filter & Membrane Replacement", "Complete Filter Kit Replacement", 499, 60, "Right kit chosen for your model\nAll filters changed\nFlushed and leak tested", "Cost of the filter kit", "Filter Replacement"],
      ["RO Repair Services", "RO Not Working Repair", 499, 60, "Power, adapter, switch and pump tested\nRepair only after you approve the cost", "Replacement parts", "Electrical / Pump Issue"],
      ["RO Repair Services", "RO Water Leakage Repair", 249, 45, "Pipes, joints and housings checked\nLeak repaired and tested", "Replacement parts", "Water Leakage"],
      ["RO Repair Services", "RO Motor Repair", 399, 60, "Motor sound, power and pressure checked\nRepaired where possible", "New motor", ""],
      ["RO Repair Services", "RO Pump Replacement", 349, 45, "Old pump removed\nRight capacity pump fitted\nPressure and flow tested", "Cost of the pump", ""],
      ["RO Repair Services", "RO SMPS Repair", 299, 45, "Input and output voltage tested\nSMPS repaired or replaced", "Cost of a new SMPS", ""],
      ["RO Repair Services", "RO PCB Repair", 499, 60, "Control board tested\nExisting board repaired where possible", "New board", ""],
      ["RO Repair Services", "RO Wiring Repair", 249, 45, "Damaged wires and connectors found\nWiring repaired and safety checked", "New wiring parts", ""],
      ["RO Repair Services", "Auto Shut-off Repair", 249, 45, "Valve and sensor checked\nFaulty part repaired or replaced\nTank filling and stopping tested", "Cost of the part", ""],
      ["Water Problem Services", "RO Water Not Coming", 299, 45, "Supply, filters, valve and pump checked\nBlockage cleared where found", "Replacement parts", ""],
      ["Water Problem Services", "RO Water Taste Problem", 249, 30, "Filters, membrane and TDS checked\nReason explained with the cost", "New filters or membrane", ""],
      ["Water Problem Services", "RO Bad Smell Problem", 299, 45, "Tank, filters and pipes checked\nCleaned and sanitised where needed", "New filters", ""],
      ["Water Problem Services", "RO Continuous Drainage", 299, 45, "Drain line, flush valve and shut-off checked\nCause repaired", "Replacement parts", ""],
      ["Other RO Services", "Float Valve Repair", 199, 30, "Float valve checked\nRepaired or replaced, filling tested", "Cost of a new valve", ""],
      ["Other RO Services", "RO Connector Replacement", 149, 30, "Damaged connector removed\nRight size connector fitted and leak tested", "Cost of the connector", ""],
      ["Other RO Services", "RO Storage Tank Replacement", 299, 45, "Old tank removed\nNew tank fitted and leak tested", "Cost of the tank", ""],
    ],
  };
  const services = app.findCollectionByNameOrId("catalog_services");
  for (const c of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) {
    const list = lists[c.getString("name")];
    if (!list) continue;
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
