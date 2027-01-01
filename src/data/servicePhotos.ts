/** Real photographs in public/services (see CREDITS.txt there), used until the Owner uploads a photo. */
export const cardPhotos: Record<string, string> = {
  'Kitchen Appliance Repair': '/services/card-kitchen-appliance.webp',
  'Geyser Repair': '/services/card-geyser.webp',
  'TV Repair & Installation': '/services/card-tv.webp',
  'CCTV & Smart Home': '/services/card-cctv.webp',
  'Inverter & Battery': '/services/card-inverter.webp',
  'Gardening': '/services/card-gardening.webp',
  'Laundry & Ironing': '/services/card-laundry.webp',
  'Cook at Home': '/services/card-cook.webp',
  'Home Decor': '/services/card-decor.webp',
  'RO & Water Purifier Repair': '/services/card-ro.webp',
  'Other Home Repairs & Maintenance': '/services/card-other.webp',
}
/** Services with a photo of their own. Every other service shows its category's photo. */
const ownPhoto: Record<string, string> = {
  'Ironing (10 clothes)': 'ironing', 'Wash and Iron (5 kg)': 'ironing',
  'Wash and Fold (5 kg)': 'drying', 'Blanket / Curtain Wash': 'drying',
  'Cook for One Meal': 'thali', 'Party Cook (20 people)': 'thali',
  'Full-day Cook': 'stove-pots', 'Kitchen Helper': 'stove-pots',
  'Plant Trimming': 'pruning',
}
export const servicePhoto = (name: string) => ownPhoto[name] ? `/services/${ownPhoto[name]}.webp` : ''
