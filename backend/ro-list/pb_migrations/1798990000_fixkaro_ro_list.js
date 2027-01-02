/// Puts the Owner's list of 100 RO water purifier services in the catalog and shows the lift category.
/// A service that was already there keeps its record, price and photo and only gets its new name. Nothing is deleted.
migrate((app) => {
  // Section, name, price if new, minutes, included, not included, name until now.
  const list = [
    ["Installation & Shifting", "RO Installation", 499, 60, "Place checked and bracket fixed\nWater, drain and power connected\nLeak and flow test", "Extra pipe, valve or stand", "New RO Installation"],
    ["Installation & Shifting", "RO Uninstallation", 249, 30, "Water and power closed first\nPurifier taken down, pipes closed", "Transport", "RO Uninstallation"],
    ["Installation & Shifting", "RO Shifting & Relocation", 599, 90, "Purifier removed and fitted at the new place\nPipes and power connected\nFull machine test", "Transport between homes\nExtra pipe", "RO Shifting"],
    ["Servicing & Cleaning", "RO General Servicing", 399, 60, "Purifier opened and cleaned\nFilters, pump and valves checked\nFlow and leakage tested", "Filters and membrane", "RO General Service"],
    ["Servicing & Cleaning", "RO Deep Cleaning", 599, 90, "Cover opened, washable parts cleaned\nHousings and pipes checked\nMachine fitted back and tested", "Filters and membrane", "RO Deep Cleaning"],
    ["Servicing & Cleaning", "RO Storage Tank Cleaning", 299, 45, "Purifier tank emptied and cleaned\nFitted back and leak tested", "Overhead water tank", "RO Tank Cleaning"],
    ["Servicing & Cleaning", "RO Membrane Cleaning", 299, 45, "Membrane housing opened and rinsed\nMembrane flushed, flow and TDS tested", "New membrane", ""],
    ["Servicing & Cleaning", "RO Manual Flushing Service", 199, 30, "Membrane flushed with fast water flow\nDrain flow and TDS checked after it", "New filters or membrane", ""],
    ["Servicing & Cleaning", "RO Annual Maintenance Service", 1499, 60, "Visits and dates agreed with you first\nCleaning and full check on each visit", "Filters and membrane\nSpare parts", ""],
    ["Servicing & Cleaning", "RO Complete Maintenance Service", 699, 90, "Purifier opened, cleaned and flushed\nFilters, pump, valves and wiring checked\nFlow, leakage and TDS tested", "Filters and membrane\nSpare parts", ""],
    ["Filter & Membrane Replacement", "RO Membrane Replacement", 999, 60, "Old membrane removed, housing cleaned\nNew membrane fitted\nFlow and TDS checked", "Cost of the membrane", "RO Membrane Replacement"],
    ["Filter & Membrane Replacement", "RO Sediment Filter Replacement", 149, 30, "Old filter removed\nRight size filter fitted and leak tested", "Cost of the filter", "Sediment Filter Replacement"],
    ["Filter & Membrane Replacement", "RO Pre-Carbon Filter Replacement", 149, 30, "Old filter removed\nNew filter fitted and flushed", "Cost of the filter", "Carbon Filter Replacement"],
    ["Filter & Membrane Replacement", "RO Post-Carbon Filter Replacement", 149, 30, "Old filter removed\nNew filter fitted, flushed and tested", "Cost of the filter", "Post Carbon Filter Replacement"],
    ["Filter & Membrane Replacement", "RO Inline Filter Replacement", 149, 30, "Old inline filter taken off the pipe\nNew one fitted in the right flow direction", "Cost of the filter", ""],
    ["Filter & Membrane Replacement", "RO UF Filter Replacement", 199, 30, "Old UF filter removed\nNew one fitted, seals and flow checked", "Cost of the filter", "UF Filter Replacement"],
    ["Filter & Membrane Replacement", "RO UV Lamp Replacement", 249, 30, "Old lamp removed\nMatching lamp fitted and tested", "Cost of the lamp", "UV Lamp Replacement"],
    ["Filter & Membrane Replacement", "RO Alkaline Filter Replacement", 149, 30, "Old alkaline filter removed\nNew one fitted and flushed", "Cost of the filter", ""],
    ["Filter & Membrane Replacement", "RO Mineral Cartridge Replacement", 149, 30, "Old cartridge removed\nNew one fitted and water flow tested", "Cost of the cartridge", ""],
    ["Filter & Membrane Replacement", "RO Copper Filter Replacement", 149, 30, "Old copper filter removed\nNew one fitted and flushed", "Cost of the filter", ""],
    ["Filter & Membrane Replacement", "RO Taste Enhancer Replacement", 149, 30, "Old taste cartridge removed\nNew one fitted and water flushed", "Cost of the cartridge", ""],
    ["Filter & Membrane Replacement", "RO External Filter Replacement", 149, 30, "Outside pre filter opened, housing cleaned\nNew filter fitted and leak tested", "Cost of the filter\nNew housing", "Pre Filter Replacement"],
    ["Filter & Membrane Replacement", "RO All Filter Replacement", 499, 60, "Right kit chosen for your model\nAll filters changed\nFlushed and leak tested", "Cost of the filter kit\nMembrane", "Complete Filter Kit Replacement"],
    ["Machine Not Working", "RO Water Purifier Repair", 299, 45, "Full purifier checked and fault found\nRepair only after you approve the cost", "Replacement parts", ""],
    ["Machine Not Working", "RO Water Purifier Not Working Repair", 499, 60, "Power, adapter, switch and pump tested\nRepair only after you approve the cost", "Replacement parts", "RO Not Working Repair"],
    ["Machine Not Working", "RO Machine Not Starting Repair", 299, 45, "Plug point, adapter and switch tested\nLoose connection repaired", "Replacement parts", ""],
    ["Machine Not Working", "RO Machine Continuously Running Repair", 299, 45, "Float, shut-off valve and sensor checked\nFull tank stopping tested", "Replacement parts", ""],
    ["Machine Not Working", "RO Machine Automatically Switching Off Repair", 299, 45, "Adapter, pressure switch and wiring tested\nMachine run and watched after repair", "Replacement parts", ""],
    ["Machine Not Working", "RO Machine Vibration Repair", 249, 45, "Pump mounting and wall bracket checked\nLoose parts tightened", "New pump or bracket", ""],
    ["Water Flow & Pressure", "RO Water Not Coming Repair", 299, 45, "Supply, filters, valve and pump checked\nBlockage cleared where found", "Replacement parts", "RO Water Not Coming"],
    ["Water Flow & Pressure", "RO Water Flow Slow Repair", 249, 45, "Filters, membrane and tank pressure checked\nBlocked point found and cleared", "New filters or membrane", ""],
    ["Water Flow & Pressure", "RO Low Pressure Repair", 299, 45, "Inlet and pump pressure measured\nChoked filter or pipe checked", "New pump or filters", ""],
    ["Water Flow & Pressure", "RO High Pressure Problem Repair", 299, 45, "Inlet pressure measured\nPressure set to what the machine needs", "Pressure reducing valve", ""],
    ["Water Flow & Pressure", "RO Water Pressure Adjustment", 199, 30, "Water pressure measured\nPressure adjusted, joints checked for leaks", "New valve or pump", ""],
    ["Water Quality & TDS", "RO Water Purification Problem", 299, 45, "TDS of inlet and outlet water measured\nFilters, membrane and UV checked", "New filters or membrane", ""],
    ["Water Quality & TDS", "RO Water TDS Problem Repair", 299, 45, "TDS measured before and after the membrane\nCause explained with the repair cost", "New membrane", ""],
    ["Water Quality & TDS", "RO Water Taste Problem Repair", 249, 30, "Filters, membrane and TDS checked\nReason explained with the cost", "New filters or membrane", "RO Water Taste Problem"],
    ["Water Quality & TDS", "RO Bad Smell Problem Repair", 299, 45, "Tank, filters and pipes checked\nCleaned and sanitised where needed", "New filters", "RO Bad Smell Problem"],
    ["Water Quality & TDS", "RO TDS Level Adjustment", 199, 30, "Present TDS measured\nTDS valve set and water tested again", "New TDS valve", ""],
    ["Water Quality & TDS", "RO TDS Controller Repair", 249, 45, "TDS valve checked and cleaned\nRepaired or replaced, TDS tested", "Cost of a new valve", ""],
    ["Water Quality & TDS", "RO Water Quality Testing", 199, 30, "TDS of tap water and RO water measured\nReadings shown and explained", "Laboratory test report", ""],
    ["Water Quality & TDS", "RO Water Purity Inspection", 199, 30, "Filters, membrane and UV working checked\nWater TDS, smell and clarity checked", "Laboratory test report", ""],
    ["Leakage, Overflow & Wastage", "RO Water Leakage Repair", 249, 45, "Pipes, joints and housings checked\nLeak repaired and tested", "Replacement parts", "RO Water Leakage Repair"],
    ["Leakage, Overflow & Wastage", "RO Water Overflow Repair", 249, 45, "Float valve and shut-off checked\nOverflow stopped and filling tested", "Replacement parts", ""],
    ["Leakage, Overflow & Wastage", "RO Water Wastage Problem Repair", 299, 45, "Waste water flow measured\nFlow restrictor, membrane and valve checked", "Replacement parts", "RO Continuous Drainage"],
    ["Leakage, Overflow & Wastage", "RO Drain Water Flow Problem", 249, 45, "Drain pipe and flow restrictor checked\nDrain flow set right and tested", "Replacement parts", ""],
    ["Leakage, Overflow & Wastage", "RO Leakage Inspection", 149, 30, "All joints, housings and tank checked\nLeak point shown with the repair cost", "Repair work\nSpare parts", ""],
    ["Storage Tank", "RO Tank Not Filling Repair", 249, 45, "Float valve, pump and membrane flow checked\nTank filling tested after the repair", "Replacement parts", ""],
    ["Storage Tank", "RO Tank Not Emptying Repair", 249, 45, "Tank outlet, tap and pipe checked\nBlockage cleared and flow tested", "Replacement parts", ""],
    ["Storage Tank", "RO Storage Tank Replacement", 299, 45, "Old tank removed\nNew tank fitted and leak tested", "Cost of the tank", "RO Storage Tank Replacement"],
    ["Storage Tank", "RO Float Valve Repair", 199, 30, "Float valve checked\nRepaired or replaced, filling tested", "Cost of a new valve", "Float Valve Repair"],
    ["Pump & Noise", "RO Booster Pump Repair", 399, 60, "Pump sound, power and pressure checked\nRepaired where possible", "New pump", "RO Motor Repair"],
    ["Pump & Noise", "RO Booster Pump Replacement", 349, 45, "Old pump removed\nRight capacity pump fitted\nPressure and flow tested", "Cost of the pump", "RO Pump Replacement"],
    ["Pump & Noise", "RO Motor Noise Repair", 299, 45, "Motor, mounting and power checked\nCause of the noise repaired where possible", "New motor", ""],
    ["Pump & Noise", "RO Pump Noise Repair", 299, 45, "Air in the pipe, pump head and mounting checked\nCause of the noise repaired where possible", "New pump", ""],
    ["Valves & Switches", "RO Pressure Switch Repair", 249, 45, "Low and high pressure switch tested\nRepaired or replaced, auto stop tested", "Cost of a new switch", ""],
    ["Valves & Switches", "RO Solenoid Valve Repair", 249, 45, "Valve coil and flow tested\nCleaned, repaired or replaced", "Cost of a new valve", ""],
    ["Valves & Switches", "RO Auto Shut-Off Valve Repair", 249, 45, "Valve and sensor checked\nFaulty part repaired or replaced\nTank filling and stopping tested", "Cost of the part", "Auto Shut-off Repair"],
    ["Valves & Switches", "RO Check Valve Replacement", 199, 30, "Old check valve removed\nNew one fitted in the right direction", "Cost of the valve", ""],
    ["Valves & Switches", "RO Flow Restrictor Replacement", 199, 30, "Old flow restrictor removed\nRight size fitted, drain flow tested", "Cost of the flow restrictor", ""],
    ["Valves & Switches", "RO Water Inlet Valve Repair", 199, 30, "Inlet valve and washer checked\nRepaired or replaced and leak tested", "Cost of a new valve", ""],
    ["Valves & Switches", "RO Drain Valve Repair", 199, 30, "Drain valve checked and cleaned\nRepaired or replaced, drain flow tested", "Cost of a new valve", ""],
    ["Valves & Switches", "RO Automatic Flushing Repair", 299, 45, "Flush valve, timer and wiring tested\nAuto flush run and checked", "Replacement parts", ""],
    ["Pipes & Tap", "RO Drain Pipe Blockage Repair", 199, 30, "Drain pipe opened and cleared\nFlow tested after fitting", "New pipe", ""],
    ["Pipes & Tap", "RO Water Pipe Replacement", 199, 30, "Old pipe removed\nNew pipe cut, fitted and leak tested", "Cost of the pipe", ""],
    ["Pipes & Tap", "RO Pipe Connector Repair", 149, 30, "Loose or cracked connector found\nRepaired or replaced and leak tested", "Cost of the connector", "RO Connector Replacement"],
    ["Pipes & Tap", "RO Tap Repair", 149, 30, "Tap opened, washer and spindle checked\nRepaired and flow tested", "Cost of a new tap", ""],
    ["Pipes & Tap", "RO Tap Replacement", 199, 30, "Old RO tap removed\nNew tap fitted and leak tested", "Cost of the tap", "RO Pipe & Tap Installation"],
    ["Pipes & Tap", "RO Faucet Leakage Repair", 149, 30, "Dripping point found\nWasher or seal changed and tested", "Cost of a new faucet", ""],
    ["Electrical & PCB", "RO SMPS Repair", 299, 45, "Input and output voltage tested\nSMPS repaired or replaced", "Cost of a new SMPS", "RO SMPS Repair"],
    ["Electrical & PCB", "RO Power Supply Repair", 299, 45, "Plug point, cord and adapter tested\nPower fault repaired safely", "Replacement parts", ""],
    ["Electrical & PCB", "RO Adapter Replacement", 149, 30, "Voltage of the machine checked\nMatching adapter fitted and tested", "Cost of the adapter", ""],
    ["Electrical & PCB", "RO Electrical Wiring Repair", 249, 45, "Damaged wires and connectors found\nWiring repaired and safety checked", "New wiring parts", "RO Wiring Repair"],
    ["Electrical & PCB", "RO PCB Repair", 499, 60, "Control board tested\nExisting board repaired where possible", "New board", "RO PCB Repair"],
    ["Electrical & PCB", "RO Display Panel Repair", 399, 60, "Display, buttons and wire checked\nRepaired where possible", "New display panel", ""],
    ["Electrical & PCB", "RO Sensor Repair", 249, 45, "Tank and water sensor tested\nCleaned, repaired or replaced", "Cost of a new sensor", ""],
    ["Electrical & PCB", "RO UV System Repair", 299, 45, "UV lamp, choke and wiring tested\nFault repaired and lamp working checked", "New lamp or choke", ""],
    ["Electrical & PCB", "RO UF System Repair", 249, 45, "UF membrane, seals and flow checked\nBlockage or leak repaired", "New UF filter", ""],
    ["Repair by Purifier Type", "Wall Mounted RO Repair", 299, 45, "Purifier and wall bracket checked\nRepair only after you approve the cost", "Replacement parts", ""],
    ["Repair by Purifier Type", "Table Top RO Repair", 299, 45, "Purifier, tap and tank checked\nRepair only after you approve the cost", "Replacement parts", ""],
    ["Repair by Purifier Type", "Under Sink RO Repair", 349, 60, "Purifier, pipes and tap under the sink checked\nRepair only after you approve the cost", "Replacement parts", ""],
    ["Service by RO Size", "7-Litre RO Service", 399, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "8-Litre RO Service", 399, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "10-Litre RO Service", 399, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "12-Litre RO Service", 399, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "15-Litre RO Service", 449, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "20-Litre RO Service", 499, 60, "Purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "25-Litre RO Service", 549, 75, "Machine opened and cleaned\nFilters, pumps and flow checked", "Filters and membrane", ""],
    ["Service by RO Size", "50-Litre RO Service", 799, 90, "Machine opened and cleaned\nFilters, pumps and flow checked", "Filters and membranes", ""],
    ["Service by RO Size", "100-Litre RO Plant Service", 1299, 120, "Plant frame, housings and pipes cleaned\nFilters, pumps and flow checked", "Filters and membranes", ""],
    ["Office, Shop & Big Plants", "Commercial RO Repair", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Industrial RO Repair", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Office RO Servicing", 499, 60, "One office purifier opened and cleaned\nFilters, pump and flow checked", "Filters and membrane", ""],
    ["Office, Shop & Big Plants", "School RO Servicing", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Hospital RO Servicing", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Restaurant RO Servicing", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Apartment RO Plant Servicing", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Community Water Plant Repair", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Office, Shop & Big Plants", "Water ATM Repair", 199, 45, "Price is only for the visit and machine check\nYou get a written quote before any work", "Repair or servicing work, quoted after the visit\nFilters and spare parts", ""],
    ["Full Check-up", "RO Complete System Inspection", 199, 30, "Filters, membrane, pump and wiring checked\nFlow and TDS tested\nTold which parts need work", "Repair and spare parts", "RO Complete Checkup"],
  ];
  const services = app.findCollectionByNameOrId("catalog_services");
  for (const c of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) {
    if (c.getString("name") === "Lift & Elevator Services" && c.getBool("hidden")) { c.set("hidden", false); app.save(c); }
    if (c.getString("name") !== "RO & Water Purifier Repair") continue;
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
