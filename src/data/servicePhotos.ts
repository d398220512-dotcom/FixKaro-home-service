/** Real photographs in public/services (see CREDITS.txt there), used until the Owner uploads a photo. */
export const cardPhotos: Record<string, string> = {
  'Kitchen Appliance Repair': '/services/photo-kitchen-appliance.webp',
  'Geyser Repair': '/services/photo-geyser.webp',
  'Geyser Repair & Service': '/services/photo-geyser.webp',
  'TV Repair & Installation': '/services/photo-tv.webp',
  'CCTV & Smart Home': '/services/photo-cctv.webp',
  'Inverter & Battery': '/services/photo-inverter.webp',
  'Gardening': '/services/photo-gardening.webp',
  'Laundry & Ironing': '/services/photo-laundry.webp',
  'Cook at Home': '/services/photo-cook.webp',
  'Home Decor': '/services/photo-decor.webp',
  'RO & Water Purifier Repair': '/services/photo-ro.webp',
  'Other Home Repairs & Maintenance': '/services/photo-other.webp',
}
/** Services with a photo of their own. Every other service shows its category's photo. */
const ownPhoto: Record<string, string> = {
  'Ironing (10 clothes)': 'ironing', 'Wash and Iron (5 kg)': 'ironing',
  'Wash and Fold (5 kg)': 'drying', 'Blanket / Curtain Wash': 'drying',
  'Cook for One Meal': 'thali', 'Party Cook (20 people)': 'thali',
  'Full-day Cook': 'stove-pots', 'Kitchen Helper': 'stove-pots',
  'Plant Trimming': 'pruning',
  'Switch / Socket Repair': 'socket', 'New Plug Point': 'socket', 'Full Switchboard Change': 'switch',
  'Doorbell Installation': 'doorbell', 'Video Doorbell Setup': 'doorbell', 'Smart Lock Installation': 'door', 'Inverter Installation': 'photo-inverter',
  'Main Gate Painting': 'door', 'Door / Grill Painting': 'door', 'Bathroom Waterproofing': 'shower', 'Short Circuit Inspection': 'meter', 'Sub Meter Installation': 'panel', 'AC Wiring Repair': 'mcb', 'PCB Repair': 'meter',
  'Hinge / Handle Repair': 'door', 'Furniture Assembly': 'furniture', 'Bed / Wardrobe Repair': 'bedroom', 'Curtain / Shelf Installation': 'furniture',
  'Mattress Cleaning': 'bedroom', 'Living Room Cleaning': 'photo-decor', 'Fan Cleaning': 'fan', 'Fridge Cleaning': 'fridge-kitchen', 'Gas Stove Cleaning': 'photo-kitchen-appliance', 'Exhaust Fan Cleaning': 'fan',
  'Tap / Mixer Repair': 'photo-ro', 'Kitchen Sink Blockage': 'sink-fix', 'Kitchen Sink Installation': 'sink-fix', 'Basin / Sink Leakage Repair': 'sink-pipe', 'Western Toilet Installation': 'toilet-wall', 'Flush Tank Repair': 'toilet-wall', 'Flush Tank Replacement': 'toilet-wall', 'Bathroom Fitting': 'plumber', 'Washing Machine Pipe Connection': 'washer', 'Geyser Pipe Change': 'photo-geyser', 'Gas Stove Repair': 'photo-kitchen-appliance', 'Installation': 'washer', 'Washing Machine Uninstallation': 'washer', 'Fridge Deep Cleaning': 'fridge-kitchen',
}
/** The Owner's own photo for each service on a list, in the order of the list: first service -> <file>01.webp. */
const listPhotos: Record<string, { file: string; names: string[] }> = {
  'Electrician': { file: 'electric-job-', names: ['Electrical Wiring Installation', 'Electrical Wiring Repair', 'House Wiring Repair', 'New Home Wiring Installation', 'Old Wiring Replacement', 'Electrical Short Circuit Repair', 'Electrical Power Failure Repair', 'MCB Installation', 'MCB Repair / Replacement', 'Main Switch Installation', 'Main Switch Repair / Replacement', 'Distribution Board (DB) Installation', 'Distribution Board (DB) Repair', 'Fuse Repair / Replacement', 'Electrical Earthing Installation', 'Earthing Repair', 'Electrical Leakage Repair', 'Electrical Voltage Problem Repair', 'Electrical Load Balancing', 'Electrical Panel Repair', 'Electrical Panel Installation', 'Switch Installation', 'Switch Repair / Replacement', 'Socket Installation', 'Socket Repair / Replacement', 'Plug Point Installation', 'Plug Point Repair', 'Ceiling Fan Installation', 'Ceiling Fan Repair', 'Ceiling Fan Replacement', 'Fan Regulator Installation', 'Fan Regulator Repair / Replacement', 'Exhaust Fan Installation', 'Exhaust Fan Repair', 'Wall Fan Installation', 'Wall Fan Repair', 'LED Light Installation', 'LED Light Repair', 'LED Light Replacement', 'Tube Light Installation', 'Tube Light Repair', 'Decorative Light Installation', 'Chandelier Installation', 'Chandelier Repair', 'Indoor Lighting Installation', 'Outdoor Lighting Installation', 'Garden Light Installation', 'Flood Light Installation', 'Street Light Installation', 'Motion Sensor Light Installation', 'Staircase Light Installation', 'Bathroom Light Installation', 'Kitchen Light Installation', 'Electrical Dimmer Installation', 'Dimmer Switch Repair', 'Doorbell Installation', 'Doorbell Repair', 'Video Doorbell Installation', 'Inverter Installation', 'Inverter Repair', 'Inverter Battery Replacement', 'UPS Installation', 'UPS Repair', 'Battery Wiring Repair', 'Generator Electrical Connection', 'Generator Wiring Repair', 'Voltage Stabilizer Installation', 'Voltage Stabilizer Repair', 'AC Electrical Wiring', 'Geyser Electrical Connection', 'Water Pump Electrical Connection', 'Motor Wiring Repair', 'Automatic Water Pump Controller Installation', 'Timer Switch Installation', 'Smart Switch Installation', 'Smart Home Electrical Setup', 'CCTV Power Supply Wiring', 'Internet / Router Power Point Installation', 'Electric Meter Wiring Inspection', 'Electrical Maintenance Service'] },
  'Washing Machine Repair': { file: 'washer-job-', names: ['Washing Machine Not Starting Repair', 'Washing Machine Not Working Repair', 'Washing Machine Not Spinning Repair', 'Washing Machine Not Draining Water Repair', 'Washing Machine Water Leakage Repair', 'Washing Machine Not Filling Water Repair', 'Washing Machine Slow Water Filling Repair', 'Washing Machine Excessive Vibration Repair', 'Washing Machine Noise Problem Repair', 'Washing Machine Drum Repair', 'Washing Machine Drum Replacement', 'Washing Machine Motor Repair', 'Washing Machine Motor Replacement', 'Washing Machine Drain Pump Repair', 'Washing Machine Drain Pump Replacement', 'Washing Machine Inlet Valve Repair', 'Washing Machine Inlet Valve Replacement', 'Washing Machine Water Outlet Pipe Repair', 'Washing Machine Water Inlet Pipe Replacement', 'Washing Machine PCB Repair', 'Washing Machine PCB Replacement', 'Washing Machine Control Panel Repair', 'Washing Machine Display Repair', 'Washing Machine Timer Repair', 'Washing Machine Pressure Sensor Repair', 'Washing Machine Water Level Sensor Repair', 'Washing Machine Door Lock Repair', 'Washing Machine Door Lock Replacement', 'Washing Machine Door Gasket Replacement', 'Washing Machine Belt Replacement', 'Washing Machine Bearing Replacement', 'Washing Machine Gearbox Repair', 'Washing Machine Gearbox Replacement', 'Washing Machine Suspension Rod Replacement', 'Washing Machine Shock Absorber Replacement', 'Washing Machine Drum Cleaning', 'Washing Machine Complete Servicing', 'Washing Machine Deep Cleaning', 'Washing Machine Detergent Drawer Cleaning', 'Washing Machine Filter Cleaning', 'Washing Machine Tub Cleaning', 'Washing Machine Spin Cycle Repair', 'Washing Machine Wash Cycle Repair', 'Washing Machine Heating Element Repair', 'Washing Machine Heating Element Replacement', 'Washing Machine Temperature Sensor Repair', 'Washing Machine Electrical Problem Repair', 'Washing Machine Power Supply Repair', 'Washing Machine Short Circuit Repair', 'Washing Machine Installation', 'Washing Machine Uninstallation', 'Front Load Washing Machine Repair', 'Top Load Washing Machine Repair', 'Semi-Automatic Washing Machine Repair', 'Fully Automatic Washing Machine Repair', 'Washing Machine Error Code Repair', 'Washing Machine Detergent Dispenser Repair', 'Washing Machine Agitator Repair', 'Washing Machine Pulsator Repair', 'Complete Maintenance Service'] },
  'Refrigerator Repair': { file: 'fridge-job-', names: ['Freezer Not Cooling Repair', 'Freezer Less Cooling Repair', 'Freezer Gas Filling / Refilling', 'Freezer Gas Leakage Repair', 'Freezer Compressor Repair', 'Freezer Compressor Replacement', 'Freezer Thermostat Repair', 'Freezer Thermostat Replacement', 'Freezer Temperature Sensor Repair', 'Freezer Temperature Sensor Replacement', 'Over-Freezing Problem Repair', 'Ice Formation Problem Repair', 'Defrost System Repair', 'Defrost Heater Replacement', 'Defrost Timer Repair', 'Fan Motor Repair', 'Fan Motor Replacement', 'Freezer Door Repair', 'Door Gasket Replacement', 'Water Leakage Repair', 'Electrical Problem Repair', 'Freezer PCB Repair', 'Freezer PCB Replacement', 'Compressor Relay Replacement', 'Capacitor Replacement', 'Condenser Coil Cleaning', 'Evaporator Coil Repair', 'Evaporator Coil Replacement', 'Freezer Installation', 'Freezer Uninstallation', 'Deep Freezer Complete Servicing', 'Commercial Display Freezer Repair', 'Freezer Not Starting Repair', 'Freezer Noise / Vibration Repair', 'Freezer Door Alignment Repair', 'Freezer Power Supply Repair', 'Freezer Short Circuit Repair', 'Freezer Temperature Control Repair', 'Freezer Drainage System Cleaning', 'Complete Maintenance Service'] },
}
export const listPhoto = (category: string, name: string) => { const l = listPhotos[category]; const i = l ? l.names.indexOf(name) : -1; return i < 0 ? '' : `/services/${l.file}${String(i + 1).padStart(2, '0')}.webp` }
export const servicePhoto = (name: string) => ownPhoto[name] ? `/services/${ownPhoto[name]}.webp` : ''

/** One photo per section of a category page. A section the Owner adds shows the category's photo. */
const bySection: Record<string, Record<string, string>> = {
  'AC Repair & Service': { 'AC Gas & Cooling Services': 'ac-repair', 'AC Repair Services': 'meter' },
  'Refrigerator Repair': { 'Cooling & Gas': 'fridge-inside', 'Thermostat & Temperature': 'fridge', 'Ice & Defrost': 'fridge-inside', 'Fan, Door & Water': 'fridge-kitchen', 'Electrical & PCB': 'meter', 'Coil & Drain': 'fridge', 'Installation & Full Service': 'fridge-kitchen' },
  'Washing Machine Repair': { 'Motor, Drum & Belt': 'drum', 'PCB, Panel & Electrical': 'meter', 'Cleaning & Servicing': 'drum' },
  'Electrician': { 'Wiring & Faults': 'wires', 'MCB, Board & Earthing': 'mcb', 'Switch, Socket & Plug': 'switch', 'Fan': 'fan', 'Light': 'bulbs', 'Doorbell & Smart Home': 'doorbell', 'Inverter, UPS & Generator': 'photo-inverter', 'Inspection & Maintenance': 'meter' },
  'Plumbing': { 'Toilet': 'toilet', 'Tap and Mixer': 'tap', 'Basin and Sink': 'basin', 'Drain': 'drain', 'Water Pipe': 'sink-pipe', 'Bath and Shower': 'shower', 'Tank and Motor': 'tank', 'Tile Gap Filling': 'tiles' },
  'RO & Water Purifier Repair': { 'Filter & Membrane Replacement': 'tap', 'RO Repair Services': 'meter', 'Water Problem Services': 'sink-pipe' },
  'Carpenter': { 'Furniture': 'carpenter', 'Door and Lock': 'door', 'Fitting': 'furniture' },
  'Painting': { 'Inside Walls': 'wall', 'Full Home and Rental': 'photo-decor', 'Outside Walls': 'outside', 'Waterproofing': 'tank', 'Special Work': 'paint-blue' },
  'Home Cleaning': { 'Full Home': 'mop', 'Bathroom': 'photo-geyser', 'Kitchen': 'kitchen', 'Sofa and Mattress': 'sofa', 'Room by Room': 'bedroom', 'Small Jobs': 'surface' },
  'Kitchen Appliance Repair': { 'Chimney': 'kitchen', 'Microwave': 'microwave', 'Other Appliances': 'fridge-kitchen' },
  'Geyser Repair & Service': { 'Geyser Repair Services': 'meter', 'Geyser Leakage & Water Services': 'sink-pipe', 'Geyser Other Services': 'plumber' },
  'TV Repair & Installation': { 'Repair': 'meter' },
  'CCTV & Smart Home': { 'Smart Home': 'router' },
  'Inverter & Battery': { 'Inverter': 'panel', 'Solar': 'electrician' },
  'Gardening': { 'Garden Work': 'planting' },
  'Laundry & Ironing': { 'Wash and Iron': 'ironing' },
  'Cook at Home': { 'Party and Help': 'thali' },
  'Home Decor': { 'Walls': 'paint-blue', 'Windows and Lights': 'bulbs' },
  'Other Home Repairs & Maintenance': { 'Doors and Windows': 'door' },
}
export const sectionPhoto = (category: string, section: string) => { const p = bySection[category]?.[section]; return p ? `/services/${p}.webp` : '' }
/** Wide photo on top of a category page, where there is a better one than the card photo. */
const heroes: Record<string, string> = { 'AC Repair & Service': 'ac-repair', 'Refrigerator Repair': 'fridge-kitchen', 'Washing Machine Repair': 'washer', 'Electrician': 'electrician', 'Plumbing': 'sink-pipe', 'Carpenter': 'carpenter', 'Painting': 'paint-blue', 'Home Cleaning': 'mop' }
export const heroPhoto = (category: string) => heroes[category] ? `/services/${heroes[category]}.webp` : ''
