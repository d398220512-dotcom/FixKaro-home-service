import { useEffect, useState } from 'react'
import { serviceCatalog } from '../data/serviceCatalog'
import { pocketbase } from '../lib/pocketbase'

type Row = { id: string; collectionId: string; collectionName: string; photo: string; sortOrder: number; hidden: boolean; created: string }
export type CategoryRow = Row & { name: string }
export type ServiceRow = Row & { category: string; name: string; price: number }
export type BannerRow = Row & { title: string; subtitle: string; service: string }
export type CatalogService = { id: string; name: string; price: number; photo: string }
export type CatalogCategory = { id: string; name: string; photo: string; services: CatalogService[] }
export type Banner = { id: string; title: string; subtitle: string; photo: string; target: { category: string; service: string } | null }
export type Catalog = { categories: CatalogCategory[]; banners: Banner[]; live: boolean }

const CATEGORIES = 'catalog_categories', SERVICES = 'catalog_services', BANNERS = 'catalog_banners'

function client() {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase
}

export const photoUrl = (row: Row, thumb = '600x400') => row.photo ? client().files.getURL(row, row.photo, { thumb }) : ''
/** Records added in the PocketBase dashboard have no order yet, so they go last. */
const inOrder = <T extends Row>(rows: T[]) => [...rows].sort((a, b) => (a.sortOrder || 1e9) - (b.sortOrder || 1e9) || a.created.localeCompare(b.created))

/** Stock photos until the Owner uploads one. Categories without a fitting one show an icon tile. */
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&q=80`
const stockPhotos: Record<string, string> = {
  'Refrigerator Repair': unsplash('1571175443880-49e1d25b2bc5'), 'Washing Machine Repair': unsplash('1626806787461-102c1bfaaea1'), Electrician: unsplash('1621905251918-48416bd8575a'),
  Plumbing: unsplash('1607472586893-edb57bdc0e39'), Painting: unsplash('1562259949-e8e7689d7828'), 'Home Cleaning': unsplash('1581578731548-c64695cc6952'), 'Other Home Repairs & Maintenance': unsplash('1600585154340-be6161a56a0c'),
}

/** Shown until the live catalog loads, or if it cannot be reached. Booking stays off in that case. */
const builtIn: Catalog = {
  live: false, banners: [],
  categories: serviceCatalog.map(c => ({ id: c.name, name: c.name, photo: stockPhotos[c.name] ?? '', services: c.subcategories.map(s => ({ id: c.name + '|' + s.name, name: s.name, price: s.startingPrice, photo: '' })) })),
}

export async function loadCatalogRows() {
  const pb = client()
  const [categories, services, banners] = await Promise.all([
    pb.collection(CATEGORIES).getFullList<CategoryRow>({ requestKey: null }),
    pb.collection(SERVICES).getFullList<ServiceRow>({ requestKey: null }),
    pb.collection(BANNERS).getFullList<BannerRow>({ requestKey: null }),
  ])
  return { categories: inOrder<CategoryRow>(categories), services: inOrder<ServiceRow>(services), banners: inOrder<BannerRow>(banners) }
}

async function loadCatalog(): Promise<Catalog> {
  const rows = await loadCatalogRows()
  const categories = rows.categories.filter(c => !c.hidden).map(c => ({
    id: c.id, name: c.name, photo: photoUrl(c) || stockPhotos[c.name] || '',
    services: rows.services.filter(s => s.category === c.id && !s.hidden).map(s => ({ id: s.id, name: s.name, price: s.price, photo: photoUrl(s) })),
  })).filter(c => c.services.length)
  const banners = rows.banners.filter(b => !b.hidden).map(b => {
    const category = categories.find(c => c.services.some(s => s.id === b.service))
    const service = category?.services.find(s => s.id === b.service)
    return { id: b.id, title: b.title, subtitle: b.subtitle, photo: photoUrl(b, '1200x500'), target: category && service ? { category: category.name, service: service.name } : null }
  })
  return { categories, banners, live: true }
}

export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(builtIn)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    loadCatalog().then(c => { if (active && c.categories.length) setCatalog(c) }).catch(e => console.error('Catalog load failed', e)).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return { catalog, loading }
}

/** Phone photos are often 5 MB or more; the site needs far less. Falls back to the original file. */
async function shrink(file: File): Promise<Blob> {
  try {
    const image = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')
    if (!context) return file
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b && b.size < file.size ? b : file), 'image/jpeg', .85))
  } catch { return file }
}

async function save(collection: string, id: string | null, values: Record<string, string | number | boolean>, photo?: File | null) {
  const form = new FormData()
  for (const [key, value] of Object.entries(values)) form.append(key, String(value))
  if (photo) { const blob = await shrink(photo); form.append('photo', blob, blob === photo ? photo.name : 'photo.jpg') }
  const records = client().collection(collection)
  return id ? records.update(id, form) : records.create(form)
}
export const saveCategory = (id: string | null, v: { name?: string; hidden?: boolean; sortOrder?: number }, photo?: File | null) => save(CATEGORIES, id, v as Record<string, string>, photo)
export const saveService = (id: string | null, v: { category?: string; name?: string; price?: number; hidden?: boolean; sortOrder?: number }, photo?: File | null) => save(SERVICES, id, v as Record<string, string>, photo)
export const saveBanner = (id: string | null, v: { title?: string; subtitle?: string; service?: string; hidden?: boolean; sortOrder?: number }, photo?: File | null) => save(BANNERS, id, v as Record<string, string>, photo)
export const deleteBanner = (id: string) => client().collection(BANNERS).delete(id)

export function catalogError(e: unknown): string {
  const error = (e ?? {}) as { status?: number; response?: { data?: Record<string, { code?: string }> } }
  const data = error.response?.data ?? {}
  if (data.name?.code === 'validation_not_unique' || data.category?.code === 'validation_not_unique') return 'Is naam se pehle se maujood hai.'
  if (data.photo) return 'Photo JPG, PNG ya WebP honi chahiye, 8 MB tak.'
  if (data.price) return 'Sahi daam poore rupaye mein likhein, jaise 499.'
  if (data.name || data.title) return 'Naam sahi se bharein.'
  if (error.status === 401 || error.status === 403) return 'Owner login khatam ho gaya. Dobara login karein.'
  return 'Save nahi hua. Internet check karke dobara try karein.'
}
