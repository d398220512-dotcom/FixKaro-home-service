/** The phone's location as "lat,lng", or a message the customer can act on. */
export function findMe(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Is phone ya browser mein location nahi chalti. Bina location ke bhi booking ho jaayegi.')); return }
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => c.accuracy > 300
        ? reject(new Error('Sahi jagah nahi mili. Phone ka GPS (Location) on karke dobara dabayein.'))
        : resolve(c.latitude.toFixed(6) + ',' + c.longitude.toFixed(6)),
      e => reject(new Error(e.code === e.PERMISSION_DENIED
        ? 'Location ki permission band hai. Browser mein address ke paas wale nishaan se Location "Allow" karein. Bina location ke bhi booking ho jaayegi.'
        : 'Location nahi mili. Phone ka GPS (Location) on karke dobara dabayein. Bina location ke bhi booking ho jaayegi.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  })
}

const valid = (geo = '') => /^\d{1,2}(\.\d+)?,\d{2,3}(\.\d+)?$/.test(geo)
export const mapLink = (geo?: string) => valid(geo) ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(geo!) : ''
/** Directions to the exact spot, or a search for the written address when there is none. */
export const routeLink = (geo: string | undefined, address: string) => valid(geo) ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(geo!) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address)
