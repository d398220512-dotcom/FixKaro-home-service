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
export const servicePhoto = (name: string) => ownPhoto[name] ? `/services/${ownPhoto[name]}.webp` : ''

/** One photo per section of a category page. A section the Owner adds shows the category's photo. */
const bySection: Record<string, Record<string, string>> = {
  'AC Repair & Service': { 'AC Gas & Cooling Services': 'ac-repair', 'AC Repair Services': 'meter' },
  'Refrigerator Repair': { 'Check-up': 'fridge', 'Cooling Problems': 'fridge-inside', 'Repair and Parts': 'meter', 'Cleaning': 'surface' },
  'Washing Machine Repair': { 'Check-up': 'washer', 'Repair': 'meter', 'Cleaning and Installation': 'drum' },
  'Electrician': { 'Fan': 'fan', 'Light': 'bulbs', 'Switch and Socket': 'switch', 'MCB and Safety': 'mcb', 'Wiring and Doorbell': 'wires' },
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
