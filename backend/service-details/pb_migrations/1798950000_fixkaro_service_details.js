/// Gives every service a section, a duration and what is and is not included, and adds commonly booked services.
/// Prices, names and photos already in the catalog are not touched. Bookings can hold several services and a rating.
migrate((app) => {
  const has = (c, name) => { try { return !!c.fields.getByName(name).name; } catch (_) { return false; } };
  const services = app.findCollectionByNameOrId("catalog_services");
  if (!has(services, "section")) services.fields.add(new TextField({ name: "section", max: 60 }));
  if (!has(services, "minutes")) services.fields.add(new NumberField({ name: "minutes", onlyInt: true, min: 0, max: 20000 }));
  if (!has(services, "includes")) services.fields.add(new TextField({ name: "includes", max: 1000 }));
  if (!has(services, "excludes")) services.fields.add(new TextField({ name: "excludes", max: 1000 }));
  app.save(services);
  const bookings = app.findCollectionByNameOrId("bookings");
  if (!has(bookings, "items")) bookings.fields.add(new TextField({ name: "items", max: 6000 }));
  if (!has(bookings, "rating")) bookings.fields.add(new NumberField({ name: "rating", onlyInt: true, min: 0, max: 5 }));
  if (!has(bookings, "review")) bookings.fields.add(new TextField({ name: "review", max: 500 }));
  app.save(bookings);

  // Category, then its services in order: section, name, price for a new service (0 = must already exist), minutes, included, not included.
  const list = [
    ["AC Repair & Service", [
      ["Service and Cleaning", "AC Service and Cleaning", 0, 60, "Filter, front panel and indoor coil cleaned\nDrain pipe checked for blockage\nCooling checked before and after", "Gas refill"],
      ["Service and Cleaning", "Jet Pump Deep Wash", 0, 75, "High-pressure water wash of the indoor coil\nJacket fitted so the wall and floor stay dry\nOutdoor unit rinsed if it can be reached safely", "Gas refill"],
      ["Service and Cleaning", "Outdoor Unit Cleaning", 349, 45, "Dust and leaves removed from the outdoor coil\nFan and fittings checked", "Units that need a crane or rope access"],
      ["Cooling and Gas", "AC Not Cooling", 0, 45, "Full check to find why cooling is low\nFilter, gas pressure and electrical parts tested\nYou get the repair cost before any work starts", "Spare parts"],
      ["Cooling and Gas", "AC Gas Refill", 0, 90, "Leak check before filling\nGas filled to the right pressure\nCooling tested after the refill", "Leak repair, if a leak is found"],
      ["Cooling and Gas", "Pipe and Coil Leakage", 0, 90, "Leak located with a pressure test\nBrazing or joint repair at the leak point", "Gas refill after the repair\nNew coil or pipe"],
      ["Repair and Parts", "Water Leakage", 0, 45, "Drain tray and pipe cleaned\nIndoor unit level corrected if needed", "New drain pipe"],
      ["Repair and Parts", "Noise and Vibration", 0, 45, "Indoor and outdoor unit checked for loose parts\nFan and mounting tightened", "Replacement parts"],
      ["Repair and Parts", "Remote and Display Problems", 0, 30, "Remote, sensor and display tested\nSettings corrected or reset", "New remote or display"],
      ["Repair and Parts", "PCB Repair", 0, 120, "Board tested and faulty components identified\nRepair of the existing board where possible", "New board"],
      ["Repair and Parts", "Compressor Repair", 0, 150, "Compressor and starting parts tested\nHonest advice on repair or replacement", "New compressor\nGas refill"],
      ["Repair and Parts", "Fan Motor", 0, 75, "Indoor or outdoor fan motor tested\nMotor repaired or replaced", "Cost of a new motor"],
      ["Repair and Parts", "Capacitor", 0, 30, "Capacitor tested with a meter\nOld capacitor replaced", "Cost of the capacitor"],
      ["Repair and Parts", "Wiring and MCB", 0, 45, "AC power line, plug and MCB checked\nLoose or burnt connections repaired", "New cable or MCB"],
      ["Installation", "Installation and Uninstallation", 0, 120, "Indoor and outdoor unit fitted or removed\nLevel, drain and cooling checked after fitting", "Extra copper pipe, wire and stand\nCore cutting in thick walls"],
      ["Installation", "AC Uninstallation Only", 499, 60, "Gas locked in the outdoor unit\nBoth units taken down safely", "Packing and transport"],
      ["Air Cooler", "Cooler Service", 249, 45, "Tank, pump and pads cleaned\nFan and water flow checked", "New cooling pads"],
      ["Air Cooler", "Cooler Repair", 249, 60, "Motor, pump and switch tested\nRepair cost told before any work", "Spare parts"],
      ["Air Cooler", "Cooler Pad Change", 149, 30, "Old pads removed, new ones fitted", "Cost of the pads"]
    ]],
    ["Refrigerator Repair", [
      ["Check-up", "Single Door Fridge Check-up", 199, 30, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Check-up", "Double Door Fridge Check-up", 249, 45, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Check-up", "Side by Side Fridge Check-up", 349, 45, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Cooling Problems", "Not Cooling", 0, 45, "Thermostat, fan and gas pressure checked\nReason explained with the repair cost", "Spare parts\nGas refill"],
      ["Cooling Problems", "Gas Refill", 0, 90, "Leak check before filling\nGas filled and cooling tested", "Leak repair, if a leak is found"],
      ["Cooling Problems", "Defrost Problem", 0, 60, "Heater, sensor and timer tested\nIce build-up cleared", "Replacement parts"],
      ["Cooling Problems", "Thermostat Repair", 0, 45, "Thermostat tested and set correctly\nReplaced if faulty", "Cost of a new thermostat"],
      ["Repair and Parts", "Water Leakage", 0, 45, "Drain line cleaned\nWater tray and door gasket checked", "Replacement parts"],
      ["Repair and Parts", "Compressor Repair", 0, 150, "Compressor and relay tested\nAdvice on repair or replacement", "New compressor\nGas refill"],
      ["Repair and Parts", "Door Seal Replacement", 0, 45, "Old gasket removed and surface cleaned\nNew gasket fitted and tested", "Cost of the gasket"],
      ["Repair and Parts", "Noise Problem", 0, 45, "Fan, compressor mounting and level checked\nLoose parts tightened", "Replacement parts"],
      ["Cleaning", "Fridge Deep Cleaning", 399, 60, "Shelves and trays washed\nInside wiped and smell treated\nDoor rubber cleaned", "Repair work"]
    ]],
    ["Washing Machine Repair", [
      ["Check-up", "Top Load Machine Check-up", 199, 30, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Check-up", "Front Load Machine Check-up", 249, 45, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Check-up", "Semi-automatic Machine Check-up", 179, 30, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Repair", "Machine Not Starting", 0, 45, "Power supply, door lock and board checked\nReason explained with the repair cost", "Spare parts"],
      ["Repair", "Water Inlet / Drainage", 0, 45, "Inlet valve and filter cleaned\nDrain pump and pipe cleared", "New valve or pump"],
      ["Repair", "Spin Problem", 0, 60, "Belt, motor and balance checked\nSpin tested with a load", "Replacement parts"],
      ["Repair", "Drum Noise / Vibration", 0, 60, "Bearings, suspension and level checked\nMachine levelled", "New bearing or suspension"],
      ["Repair", "Motor Repair", 0, 120, "Motor and carbon brushes tested\nMotor repaired or replaced", "Cost of a new motor"],
      ["Repair", "PCB Repair", 0, 120, "Board tested and faulty components identified\nRepair of the existing board where possible", "New board"],
      ["Cleaning and Installation", "Hard Water Scale Removal", 449, 60, "White scale removed from drum and pipes\nEmpty wash run at the end", "Repair work"],
      ["Cleaning and Installation", "Deep Cleaning", 0, 60, "Drum descaled\nDetergent tray, filter and door rubber cleaned", "Repair work"],
      ["Cleaning and Installation", "Installation", 0, 45, "Inlet and drain pipe connected\nMachine levelled and test wash done", "New tap, pipe or plug point"],
      ["Cleaning and Installation", "Washing Machine Uninstallation", 249, 30, "Water drained and pipes removed\nDrum secured for moving", "Packing and transport"]
    ]],
    ["Electrician", [
      ["Fan", "Fan Installation / Repair", 0, 45, "Ceiling, wall or exhaust fan\nWiring and regulator checked", "New fan, rod or capacitor"],
      ["Fan", "Fan Uninstallation", 99, 20, "Fan taken down safely\nOpen wires insulated", "Ceiling repair"],
      ["Fan", "Fan Regulator Change", 99, 20, "Old regulator removed\nNew regulator fitted and tested", "Cost of the regulator"],
      ["Light", "Light / LED Installation", 0, 30, "Bulb holder, tube light or LED panel\nConnection tested after fitting", "Cost of the light"],
      ["Light", "Chandelier Installation", 599, 90, "Ceiling hook and weight checked\nAssembled, hung and tested", "Chandeliers above 15 kg"],
      ["Light", "Festival Light Fitting", 299, 60, "String lights fixed on balcony, door or mandir\nSafe plug connection", "Cost of the lights"],
      ["Switch and Socket", "Switch / Socket Repair", 0, 30, "One switch or socket repaired or changed\nConnections tightened", "Cost of the switch or socket"],
      ["Switch and Socket", "Full Switchboard Change", 249, 45, "Old board removed\nNew board wired and tested", "Cost of the board and switches"],
      ["Switch and Socket", "New Plug Point", 299, 60, "New point taken from the nearest board\nSurface wiring done neatly", "Wall cutting\nWire and box"],
      ["MCB and Safety", "MCB / Fuse Repair", 0, 45, "MCB or fuse tested\nChanged if faulty", "Cost of the MCB or fuse"],
      ["MCB and Safety", "Short Circuit Inspection", 299, 60, "Fault traced room by room\nUnsafe wires isolated", "Rewiring"],
      ["MCB and Safety", "Sub Meter Installation", 399, 60, "Meter mounted and wired\nReading checked with a load", "Cost of the meter"],
      ["Wiring and Doorbell", "House Wiring", 0, 120, "Repair or new wiring for one room\nLoad checked before the work", "Wire, pipe and boxes\nFull house wiring, quoted after a visit"],
      ["Wiring and Doorbell", "Doorbell Installation", 0, 30, "Bell and switch fitted\nWiring tested", "Cost of the bell"],
      ["Wiring and Doorbell", "Inverter Installation", 0, 90, "Inverter and battery connected\nBackup line tested", "Inverter, battery and trolley"]
    ]],
    ["Plumbing", [
      ["Toilet", "Flush Tank Repair", 0, 45, "Leaking or weak flush repaired\nFloat and valve adjusted", "Cost of parts"],
      ["Toilet", "Flush Tank Replacement", 499, 60, "Old outside tank removed\nNew tank fixed and leak tested", "Tank built inside the wall\nCost of the tank"],
      ["Toilet", "Jet Spray Repair / Installation", 149, 30, "One jet spray, hose and holder\nLeak tested", "Cost of the jet spray"],
      ["Toilet", "Toilet Seat Cover Change", 149, 30, "Old cover removed, new one fixed", "Cost of the cover"],
      ["Toilet", "Toilet Blockage", 449, 60, "Blocked toilet cleared with a machine or spring\nFlush tested", "Removal of the toilet seat"],
      ["Toilet", "Western Toilet Installation", 1299, 150, "Toilet seat fixed and sealed\nFlush and water line connected", "Breaking or tile work\nCost of the toilet"],
      ["Tap and Mixer", "Tap / Mixer Repair", 0, 30, "Dripping or jammed tap repaired\nWasher or cartridge changed", "Cost of a new tap or cartridge"],
      ["Tap and Mixer", "New Tap Installation", 199, 30, "Old tap removed\nNew tap fitted and leak tested", "Cost of the tap"],
      ["Tap and Mixer", "Wall Mixer Installation", 399, 60, "Hot and cold mixer fitted\nBoth lines leak tested", "Wall cutting\nCost of the mixer"],
      ["Tap and Mixer", "Tap Filter / Extension Fitting", 79, 20, "Filter, foam nozzle or extension fitted", "Cost of the part"],
      ["Basin and Sink", "Wash Basin Blockage", 199, 30, "Blocked basin and bottle trap cleared\nWater flow tested", "New pipe or trap"],
      ["Basin and Sink", "Kitchen Sink Blockage", 249, 45, "Grease and food waste cleared\nWater flow tested", "Main drain line"],
      ["Basin and Sink", "Basin / Sink Leakage Repair", 179, 45, "Waste pipe and joint leak sealed\nLeak tested", "Cost of parts"],
      ["Basin and Sink", "Wash Basin Installation", 0, 90, "Basin, tap and waste pipe fitted\nLeak tested", "Cost of the basin and fittings"],
      ["Basin and Sink", "Kitchen Sink Installation", 599, 90, "Sink, tap and waste pipe fitted", "Granite cutting\nCost of the sink"],
      ["Basin and Sink", "Waste Coupling Change", 149, 30, "Old coupling removed, new one sealed", "Cost of the coupling"],
      ["Drain", "Drain Blockage", 0, 45, "Sink, basin or floor drain cleared\nWater flow tested", "Main sewer line"],
      ["Drain", "Balcony Drain Cleaning", 199, 30, "Balcony drain and trap cleared\nWater flow tested", "Pipe under the floor"],
      ["Drain", "Drain Cover Installation", 129, 20, "One floor drain cover fixed", "Tile breaking\nCost of the cover"],
      ["Water Pipe", "Pipe Leakage", 0, 60, "Leak located and sealed\nJoint or short pipe piece changed", "Hidden pipe leak inside the wall\nNew pipe"],
      ["Water Pipe", "Washing Machine Pipe Connection", 129, 30, "Inlet and drain pipe connected\nLeak tested", "Cost of pipes or tap"],
      ["Water Pipe", "Geyser Pipe Change", 149, 30, "Connection pipes of one geyser changed\nLeak tested", "Geyser installation or repair"],
      ["Water Pipe", "Valve / Stopcock Repair", 149, 30, "One leaking or jammed valve", "Cost of a new valve"],
      ["Bath and Shower", "Shower Repair / Installation", 199, 30, "One overhead or hand shower\nLeak tested", "Cost of the shower"],
      ["Bath and Shower", "Bathroom Fitting", 0, 60, "Shower, health faucet, rod or shelf\nDrilling and fixing included", "Cost of the fittings"],
      ["Bath and Shower", "Towel Rod / Hook Fixing", 129, 30, "One rod, hook set or soap holder\nDrilling included", "Cost of the fitting"],
      ["Tank and Motor", "Water Tank Cleaning", 0, 90, "Tank emptied and scrubbed\nSludge removed and tank disinfected", "Tanks above 1000 litres, quoted separately"],
      ["Tank and Motor", "Tank Leakage Repair", 299, 60, "Leaking tank joint or outlet sealed\nBall valve checked", "Cracked tank body"],
      ["Tank and Motor", "Water Tank Installation", 999, 120, "One tank up to 1000 litres placed\nInlet, outlet and overflow connected", "Lifting above the third floor\nCost of the tank"],
      ["Tank and Motor", "Motor / Pump Repair", 0, 90, "Motor, capacitor and wiring tested\nPriming and leak check", "Winding or new parts"],
      ["Tank and Motor", "Motor Air Lock Removal", 149, 30, "Trapped air removed\nWater flow tested", "Motor repair"],
      ["Tank and Motor", "Motor Installation", 499, 90, "One water motor fixed and connected\nTest run", "Borewell motor\nCost of the motor"],
      ["Tile Gap Filling", "Bathroom Tile Gap Filling", 1499, 240, "Old loose filling removed\nTile gaps of one bathroom filled", "Broken tile change"],
      ["Tile Gap Filling", "Kitchen Tile Gap Filling", 1299, 180, "Tile gaps of one kitchen filled\nExtra filling wiped off", "Broken tile change"]
    ]],
    ["RO & Water Purifier Repair", [
      ["Check-up", "RO Check-up", 199, 30, "Water quality, filters and leakage checked\nRepair cost told before any work", "Filters and spare parts"],
      ["Check-up", "Filter Check-up", 149, 30, "Condition of every filter checked\nTold which one needs changing", "Cost of the filters"],
      ["Service and Filters", "RO Full Service", 999, 90, "Purifier opened and cleaned\nFilters and membrane changed\nWater quality checked after", "Cost of filters and membrane"],
      ["Service and Filters", "RO General Service", 399, 60, "Purifier opened and cleaned\nWater quality checked before and after", "Filters and membrane"],
      ["Service and Filters", "Filter Replacement", 499, 45, "Sediment and carbon filters changed\nSystem flushed", "Cost of the filters"],
      ["Service and Filters", "Membrane Replacement", 999, 60, "Old membrane removed\nNew membrane fitted and water checked", "Cost of the membrane"],
      ["Repair", "Water Leakage", 249, 45, "Pipes, joints and tank checked\nLeak repaired", "Replacement parts"],
      ["Repair", "Low Water Flow", 299, 45, "Filters, pump and pressure checked\nBlockage cleared", "Replacement parts"],
      ["Repair", "Electrical / Pump Issue", 499, 60, "Adapter, pump and valve tested", "Replacement parts"],
      ["Installation", "Installation / Uninstallation", 499, 60, "Purifier mounted or removed\nWater and drain line connected", "Extra pipe, valve or stand"]
    ]],
    ["Carpenter", [
      ["Furniture", "Furniture Assembly", 0, 90, "One bed, table, wardrobe or rack assembled\nAll fittings tightened", "Missing parts"],
      ["Furniture", "Bed / Wardrobe Repair", 0, 90, "Broken joints, channels and hinges repaired", "Plywood, hardware and polish"],
      ["Furniture", "Drawer / Cabinet Repair", 0, 60, "Drawer channels and shutters aligned", "New channels or handles"],
      ["Furniture", "Sofa Leg and Frame Repair", 399, 90, "Loose frame and legs fixed", "Foam and cloth work"],
      ["Door and Lock", "Door Repair", 0, 60, "Jammed or sagging door corrected\nPlaning where needed", "New door or frame"],
      ["Door and Lock", "Hinge / Handle Repair", 0, 30, "Hinge, handle or stopper changed", "Cost of hardware"],
      ["Door and Lock", "Door Lock Change", 349, 45, "Old lock removed\nNew lock fitted and tested", "Cost of the lock"],
      ["Fitting", "Curtain / Shelf Installation", 0, 45, "Rod, bracket or shelf fixed straight\nDrilling included", "Cost of the rod or shelf"]
    ]],
    ["Painting", [
      ["Inside Walls", "Wall Painting", 0, 240, "One wall, two coats\nLight surface cleaning and covering", "Paint\nPutty for damaged walls"],
      ["Inside Walls", "Single Room Painting", 0, 600, "Walls and ceiling of one room\nFurniture and floor covered", "Paint\nMajor crack repair"],
      ["Inside Walls", "Ceiling Painting", 999, 240, "Ceiling of one room, two coats\nFloor and furniture covered", "Paint\nDamp or crack repair"],
      ["Inside Walls", "Touch-up Work", 0, 120, "Small marks and patches painted\nNearest shade matched", "Paint"],
      ["Full Home and Rental", "Full Home Painting Visit", 199, 45, "Painter measures every room\nYou get a written estimate", "Painting work"],
      ["Full Home and Rental", "Rental Home Painting (1 BHK)", 6999, 2880, "Empty home, all rooms in one shade\nFloor wiped after the work", "Paint\nPutty and crack repair"],
      ["Full Home and Rental", "Rental Home Painting (2 BHK)", 9999, 4320, "Empty home, all rooms in one shade\nFloor wiped after the work", "Paint\nPutty and crack repair"],
      ["Full Home and Rental", "One-day Room Painting", 2499, 540, "One empty room started and finished the same day\nFast-drying paint advised", "Paint\nDamp walls"],
      ["Outside Walls", "Outside Wall Painting Visit", 199, 45, "Walls measured and cracks checked\nYou get a written estimate", "Painting work"],
      ["Outside Walls", "Balcony Painting", 1499, 300, "Walls and ceiling of one balcony\nLoose paint scraped first", "Paint"],
      ["Outside Walls", "Main Gate Painting", 1299, 240, "Rust sanded off\nPrimer and two coats", "Paint and primer\nWelding"],
      ["Waterproofing", "Waterproofing", 0, 240, "Damp area checked and cleaned\nWaterproof coating applied", "Large terrace area, quoted separately"],
      ["Waterproofing", "Damp Wall Check-up Visit", 199, 45, "Source of the damp traced\nYou get a written estimate", "Repair work"],
      ["Waterproofing", "Bathroom Waterproofing", 2499, 360, "Floor and corner joints of one bathroom\nCoating applied and water tested", "Material\nTile removal"],
      ["Waterproofing", "Terrace Waterproofing Visit", 199, 45, "Terrace measured, cracks and slope checked\nYou get a written estimate", "Repair work"],
      ["Special Work", "Texture / Decorative Painting", 0, 360, "One feature wall\nDesign agreed before starting", "Paint and texture material"],
      ["Special Work", "Door / Grill Painting", 0, 180, "Surface sanded\nTwo coats on one door or grill", "Paint"]
    ]],
    ["Home Cleaning", [
      ["Full Home", "Full Home Deep Cleaning", 0, 300, "All rooms, kitchen and bathrooms\nFloor, fans, windows and cobwebs\nOutside of cupboards wiped", "Inside of cupboards\nSofa shampoo"],
      ["Full Home", "1 BHK Deep Cleaning", 1999, 210, "Bedroom, hall, kitchen and one bathroom\nFloor scrubbing, fans and windows", "Inside of cupboards"],
      ["Full Home", "2 BHK Deep Cleaning", 2999, 300, "Two bedrooms, hall, kitchen and two bathrooms\nFloor scrubbing, fans and windows", "Inside of cupboards"],
      ["Full Home", "3 BHK Deep Cleaning", 3999, 390, "Three bedrooms, hall, kitchen and three bathrooms\nFloor scrubbing, fans and windows", "Inside of cupboards"],
      ["Full Home", "Move-in / Move-out Cleaning", 0, 360, "Empty house cleaned from ceiling to floor\nInside of cupboards included\nPaint spots removed as far as possible", "Removal of debris"],
      ["Bathroom", "Bathroom Cleaning", 0, 60, "Tiles, floor, basin and toilet scrubbed by hand\nHard water marks treated\nTaps and mirror polished", "Repair of broken tiles"],
      ["Bathroom", "Bathroom Machine Scrubbing", 549, 75, "Everything in Bathroom Cleaning\nFloor and tiles scrubbed with a machine\nBetter for old, set-in stains", "Repair of broken tiles"],
      ["Bathroom", "Toilet and Basin Cleaning", 199, 30, "One toilet and one wash basin\nStains and smell treated", "Floor and wall tiles"],
      ["Bathroom", "Exhaust Fan Cleaning", 99, 20, "Blades and grill wiped clean", "Fan repair"],
      ["Kitchen", "Kitchen Cleaning", 0, 120, "Counter, tiles, sink and stove degreased\nOutside of cabinets wiped", "Inside of cabinets\nChimney cleaning"],
      ["Kitchen", "Kitchen Cleaning with Cabinets", 1199, 180, "Everything in Kitchen Cleaning\nUtensils taken out and put back\nCabinets cleaned inside and outside", "Chimney cleaning"],
      ["Kitchen", "Empty Kitchen Cleaning", 599, 105, "For a kitchen with no utensils or groceries\nCounter, tiles, sink, floor and cabinets", "Chimney cleaning"],
      ["Kitchen", "Fridge Cleaning", 349, 45, "Food taken out and put back\nShelves and trays washed", "Fridge repair"],
      ["Kitchen", "Gas Stove Cleaning", 129, 30, "Top, burners and knobs degreased", "Stove repair"],
      ["Kitchen", "Microwave Cleaning", 149, 30, "Inside wiped and smell treated\nOutside degreased", "Microwave repair"],
      ["Sofa and Mattress", "Sofa Cleaning", 0, 60, "Up to 3 seats\nVacuum, shampoo and stain treatment", "Leather repair"],
      ["Sofa and Mattress", "Leather Sofa Cleaning", 599, 60, "Up to 3 seats, leather or rexine\nWiped clean without soaking\nLeather conditioner applied", "Torn or peeling leather"],
      ["Sofa and Mattress", "Cushion Cleaning", 149, 30, "Up to 5 cushions\nVacuum and shampoo", "Cover stitching"],
      ["Sofa and Mattress", "Recliner Cleaning", 299, 30, "One recliner seat\nVacuum and shampoo", "Mechanism repair"],
      ["Sofa and Mattress", "Dining Chair Cleaning", 399, 45, "Up to 6 fabric chairs\nTable wiped clean", "Wood polish"],
      ["Sofa and Mattress", "Mattress Cleaning", 0, 45, "One mattress, both sides\nVacuum and shampoo", "Deep permanent stains"],
      ["Sofa and Mattress", "Carpet Cleaning", 399, 45, "One carpet up to 5 x 7 ft\nVacuum and shampoo", "Hand-made silk carpets"],
      ["Room by Room", "Bedroom Cleaning", 549, 60, "Dusting, fan and window\nFloor mopped", "Inside of cupboards"],
      ["Room by Room", "Living Room Cleaning", 749, 90, "Dusting, fan, window and TV unit\nFloor scrubbed", "Sofa shampoo"],
      ["Room by Room", "Balcony Cleaning", 349, 45, "Floor, railing and grill washed", "Bird net removal"],
      ["Small Jobs", "Fan Cleaning", 79, 15, "One ceiling fan wiped clean", "Fan repair"],
      ["Small Jobs", "Window Cleaning", 149, 30, "One window, glass, frame and grill", "Outside glass that is not safe to reach"],
      ["Small Jobs", "Cobweb Removal", 199, 30, "Ceilings and corners of up to 3 rooms", "Wall washing"]
    ]],
    ["Kitchen Appliance Repair", [
      ["Chimney", "Chimney Cleaning", 0, 75, "Filter, body and blower degreased\nSuction checked", "New filter"],
      ["Chimney", "Chimney Repair", 0, 60, "Motor, switch and lights tested", "Spare parts"],
      ["Chimney", "Chimney Installation", 699, 90, "Chimney mounted and duct connected", "Duct pipe and wall cutting"],
      ["Stove and Induction", "Gas Stove Repair", 0, 45, "Burners cleaned and flame adjusted\nKnobs and pipe checked for leakage", "Spare parts"],
      ["Stove and Induction", "Induction Repair", 0, 60, "Coil, board and switch tested", "Spare parts"],
      ["Microwave", "Microwave Check-up", 199, 30, "Full check by the partner\nFault and repair cost told before any work", "Repair work and spare parts"],
      ["Microwave", "Microwave Repair", 0, 60, "Heating, door switch and board tested", "Spare parts"],
      ["Other Appliances", "Mixer Grinder Repair", 0, 45, "Motor, coupler and switch checked", "Spare parts and jars"],
      ["Other Appliances", "Dishwasher Repair", 0, 75, "Water, drain and heating checked", "Spare parts"]
    ]],
    ["Geyser Repair", [
      ["Service", "Geyser Service", 0, 75, "Tank drained and scale removed\nHeating rod cleaned\nSafety valve checked", "Spare parts\nGas geysers"],
      ["Repair", "Geyser Not Heating", 0, 45, "Thermostat, element and supply tested\nReason explained with the repair cost", "Spare parts"],
      ["Repair", "Water Leakage", 0, 45, "Inlet, outlet and tank checked\nJoint leakage repaired", "Tank replacement"],
      ["Repair", "Thermostat / Element Replacement", 0, 60, "Old part removed\nNew part fitted and heating tested", "Cost of the part"],
      ["Installation", "Geyser Installation", 0, 60, "Geyser mounted and pipes connected\nLeak and heating test", "Pipes, valve and plug point"],
      ["Installation", "Geyser Uninstallation", 0, 45, "Water drained\nGeyser taken down and lines closed", "Transport"]
    ]],
    ["TV Repair & Installation", [
      ["Installation", "TV Wall Mounting", 0, 45, "TV fixed level on the wall\nCables connected and picture tested", "Wall bracket"],
      ["Installation", "TV Uninstallation", 0, 30, "TV and bracket taken down safely", "Filling of wall holes"],
      ["Installation", "Home Theatre Setup", 0, 60, "Speakers placed and connected\nSound tested", "Cables and stands"],
      ["Installation", "Set-top Box Setup", 0, 30, "Box connected and tuned", "New connection charges"],
      ["Repair", "No Picture / No Sound", 0, 60, "Power, board and cables tested\nRepair cost told before work", "Spare parts"],
      ["Repair", "Display Problem", 0, 60, "Lines, spots or dark screen checked\nHonest advice if the panel is damaged", "New panel"]
    ]],
    ["CCTV & Smart Home", [
      ["CCTV", "CCTV Installation", 0, 60, "One camera mounted and connected\nPhone viewing set up", "Camera, recorder and cable"],
      ["CCTV", "CCTV Repair", 0, 60, "Camera, cable and recorder checked", "Spare parts"],
      ["Smart Home", "Video Doorbell Setup", 0, 45, "Doorbell fitted\nConnected to your phone", "Cost of the doorbell"],
      ["Smart Home", "Smart Lock Installation", 0, 90, "Lock fitted on the door\nPIN or fingerprint set up with you", "Cost of the lock\nNew door"],
      ["Smart Home", "Wi-Fi Router Setup", 0, 30, "Router placed for better signal\nName and password set by you", "Internet plan"],
      ["Smart Home", "Intercom Repair", 0, 45, "Handset and wiring checked", "Spare parts"]
    ]],
    ["Inverter & Battery", [
      ["Inverter", "Inverter Repair", 0, 75, "Board, charging and output tested", "Spare parts"],
      ["Inverter", "UPS Repair", 0, 60, "Battery and board tested", "Spare parts"],
      ["Battery", "Battery Check and Water Top-up", 0, 30, "Battery voltage tested\nDistilled water topped up\nTerminals cleaned", "New battery"],
      ["Battery", "Inverter Battery Installation", 0, 45, "Old battery removed\nNew battery connected and tested", "Cost of the battery"],
      ["Solar", "Solar Panel Cleaning", 0, 90, "Up to 6 panels washed\nWires and frame looked over", "Roofs without safe access"]
    ]],
    ["Gardening", [
      ["Plant Care", "Gardener Visit", 0, 60, "Watering, weeding and soil loosening\nAdvice on plant health", "Plants, soil and fertiliser"],
      ["Plant Care", "Plant Trimming", 0, 60, "Shrubs and plants trimmed\nCuttings collected", "Trees above 10 ft"],
      ["Plant Care", "Repotting", 0, 45, "Up to 5 pots\nRoots checked and soil changed", "Pots and soil"],
      ["Plant Care", "Plant Pest Spray", 0, 45, "Affected plants treated\nSafe-use advice for children and pets", "Large gardens"],
      ["Garden Work", "Balcony Garden Setup", 0, 150, "Layout planned with you\nPots arranged and planted", "Plants, pots and soil"],
      ["Garden Work", "Lawn Cutting", 0, 90, "Up to 500 sq ft\nGrass cut and collected", "Larger lawns, quoted separately"]
    ]],
    ["Laundry & Ironing", [
      ["Wash and Iron", "Ironing (10 clothes)", 0, 60, "10 everyday clothes ironed", "Sarees and heavy suits"],
      ["Wash and Iron", "Wash and Fold (5 kg)", 0, 1440, "Washed, dried and folded\nWhites and colours kept apart", "Ironing"],
      ["Wash and Iron", "Wash and Iron (5 kg)", 0, 1440, "Washed, dried and ironed\nWhites and colours kept apart", "Dry-clean clothes"],
      ["Special Care", "Dry Cleaning (1 piece)", 0, 2880, "One suit, saree, coat or dress", "Repair or dyeing"],
      ["Special Care", "Blanket / Curtain Wash", 0, 2880, "One blanket or a pair of curtains", "Removal of curtain rods"],
      ["Special Care", "Shoe Cleaning", 0, 1440, "One pair cleaned inside and out", "Repair or colour work"]
    ]],
    ["Cook at Home", [
      ["Daily Cooking", "Breakfast Cook", 0, 60, "Breakfast for up to 4 people\nKitchen counter left clean", "Groceries"],
      ["Daily Cooking", "Cook for One Meal", 0, 120, "One meal for up to 4 people\nMenu decided by you", "Groceries"],
      ["Daily Cooking", "Full-day Cook", 0, 480, "Breakfast, lunch and dinner for up to 4 people", "Groceries"],
      ["Party and Help", "Party Cook (20 people)", 0, 300, "Cooking for up to 20 guests\nMenu planned with you before the day", "Groceries, gas and large vessels\nServing staff"],
      ["Party and Help", "Kitchen Helper", 0, 240, "Cutting, washing and cleaning help", "Cooking"]
    ]],
    ["Home Decor", [
      ["Walls", "Wallpaper Installation", 0, 120, "One wall up to 50 sq ft\nSurface cleaned and paper pasted", "Wallpaper\nDamp wall repair"],
      ["Walls", "Picture / Mirror Hanging", 0, 30, "Up to 3 pieces fixed level\nDrilling included", "Frames and heavy glass"],
      ["Windows and Lights", "Curtain / Blind Fitting", 0, 45, "One window, rod or blind fixed", "Cost of the rod or blind"],
      ["Windows and Lights", "Decorative Lights", 0, 60, "Strip or string lights fitted", "Cost of the lights"],
      ["Furniture", "Furniture Rearranging", 0, 90, "Heavy items moved inside the same home\nFloor protected", "Shifting to another address"]
    ]],
    ["Other Home Repairs & Maintenance", [
      ["Doors and Windows", "Door / Lock Repair", 249, 45, "Lock, latch or hinge repaired", "Cost of parts"],
      ["Doors and Windows", "Window Repair", 299, 60, "Sliding, latch or mesh repaired", "Glass and mesh"],
      ["Doors and Windows", "Curtain / Blind Installation", 249, 45, "One window, rod or blind fixed", "Cost of the rod or blind"],
      ["General Work", "General Handyman Visit", 299, 60, "Small jobs done in one visit", "Material"],
      ["General Work", "Minor Civil Repairs", 499, 120, "Small plaster, tile or crack repair", "Material"],
      ["General Work", "Appliance Installation", 399, 60, "One home appliance installed and tested", "Extra fittings"]
    ]]
  ];
  const byName = {};
  for (const r of app.findRecordsByFilter("catalog_categories", "id != ''", "-sortOrder", 5000, 0)) byName[r.getString("name")] = r.id;
  for (const [name, rows] of list) {
    const category = byName[name];
    if (!category) continue;
    const old = {};
    let extra = 5000;
    for (const r of app.findRecordsByFilter("catalog_services", "category = {:c}", "-sortOrder", 5000, 0, { c: category })) old[r.getString("name")] = r;
    rows.forEach(([section, service, price, minutes, includes, excludes], i) => {
      let r = old[service];
      if (!r) {
        if (!price) return; // renamed or removed by the Owner
        r = new Record(services, { category: category, name: service, price: price });
      }
      delete old[service];
      r.set("section", section); r.set("minutes", minutes); r.set("includes", includes); r.set("excludes", excludes); r.set("sortOrder", (i + 1) * 10);
      app.save(r);
    });
    for (const k of Object.keys(old).reverse()) { old[k].set("sortOrder", (extra += 10)); app.save(old[k]); } // the Owner's own services stay after these
  }
}, (app) => {
  // Intentionally non-destructive.
});
