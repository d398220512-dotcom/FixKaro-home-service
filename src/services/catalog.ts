import { useEffect, useState } from 'react'
import ac from '../assets/home/ac.webp'
import carpenter from '../assets/home/carpenter.webp'
import cleaning from '../assets/home/cleaning.webp'
import electrician from '../assets/home/electrician.webp'
import fridge from '../assets/home/fridge.webp'
import painting from '../assets/home/painting.webp'
import plumbing from '../assets/home/plumbing.webp'
import washing from '../assets/home/washing.webp'
import { cardPhotos, heroPhoto, sectionPhoto, servicePhoto, listPhoto } from '../data/servicePhotos'
import { serviceCatalog } from '../data/serviceCatalog'
import { pocketbase } from '../lib/pocketbase'

type Row = { id: string; collectionId: string; collectionName: string; photo: string; sortOrder: number; hidden: boolean; created: string }
export type CategoryRow = Row & { name: string }
export type ServiceRow = Row & { category: string; name: string; price: number; section?: string; minutes?: number; includes?: string; excludes?: string }
export type BannerRow = Row & { title: string; subtitle: string; service: string }
export type Rating = { average: number; count: number }
/** includes and excludes hold one point per line. */
export type CatalogService = { id: string; name: string; price: number; photo: string; section: string; sectionPhoto: string; minutes: number; includes: string; excludes: string; rating?: Rating }
export type CatalogCategory = { id: string; name: string; photo: string; hero: string; rating?: Rating; services: CatalogService[] }
export type Banner = { id: string; title: string; subtitle: string; photo: string; target: { category: string; service: string } | null }
export type Catalog = { categories: CatalogCategory[]; banners: Banner[]; live: boolean }

const CATEGORIES = 'catalog_categories', SERVICES = 'catalog_services', BANNERS = 'catalog_banners'

function client() {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase
}

/** The Owner's photo, or the built-in one for that category. */
export const categoryPhoto = (c: CategoryRow) => photoUrl(c) || stockPhotos[c.name] || ''
/** The Owner's photo for a service, or a built-in one for it, its section or its category. */
export const serviceRowPhoto = (s: ServiceRow, c: CategoryRow) => photoUrl(s) || listPhoto(c.name, s.name) || servicePhoto(s.name) || sectionPhoto(c.name, s.section ?? '') || categoryPhoto(c)
export const photoUrl = (row: Row, thumb = '600x400') => row.photo ? client().files.getURL(row, row.photo, { thumb }) : ''
/** Records added in the PocketBase dashboard have no order yet, so they go last. */
const inOrder = <T extends Row>(rows: T[]) => [...rows].sort((a, b) => (a.sortOrder || 1e9) - (b.sortOrder || 1e9) || a.created.localeCompare(b.created))

/** Photos from the approved design, used until the Owner uploads one. Other categories show an icon tile. */
const stockPhotos: Record<string, string> = {
  ...cardPhotos,
  'Home Cleaning': cleaning, 'AC Repair & Service': ac, 'Refrigerator Repair': fridge, 'Washing Machine Repair': washing,
  Electrician: electrician, Plumbing: plumbing, Carpenter: carpenter, Painting: painting,
}

/** Shown until the live catalog loads, or if it cannot be reached. Booking stays off in that case. */
const builtIn: Catalog = {
  live: false, banners: [],
  categories: serviceCatalog.map(c => ({ id: c.name, name: c.name, photo: stockPhotos[c.name] ?? '', hero: heroPhoto(c.name) || (stockPhotos[c.name] ?? ''), services: c.subcategories.map(s => ({ id: c.name + '|' + s.name, name: s.name, price: s.startingPrice, photo: servicePhoto(s.name) || (stockPhotos[c.name] ?? ''), section: '', sectionPhoto: stockPhotos[c.name] ?? '', minutes: 0, includes: '', excludes: '' })) })),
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
  // Ratings are an extra: the catalog also works without them.
  const [rows, ratings] = await Promise.all([loadCatalogRows(), client().send<{ services: Record<string, Rating>; categories: Record<string, Rating> }>('/api/fixkaro/ratings', { method: 'GET', requestKey: null }).catch(() => ({ services: {}, categories: {} } as { services: Record<string, Rating>; categories: Record<string, Rating> }))])
  const categories = rows.categories.filter(c => !c.hidden).map(c => ({
    id: c.id, name: c.name, photo: categoryPhoto(c), hero: photoUrl(c) || heroPhoto(c.name) || categoryPhoto(c), rating: ratings.categories[c.name],
    services: rows.services.filter(s => s.category === c.id && !s.hidden).map(s => ({ id: s.id, name: s.name, price: s.price, photo: serviceRowPhoto(s, c), section: s.section ?? '', sectionPhoto: sectionPhoto(c.name, s.section ?? '') || categoryPhoto(c), minutes: s.minutes ?? 0, includes: s.includes ?? '', excludes: s.excludes ?? '', rating: ratings.services[c.name + '|' + s.name] })),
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
export async function shrink(file: File): Promise<Blob> {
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
export const saveService = (id: string | null, v: { category?: string; name?: string; price?: number; section?: string; minutes?: number; includes?: string; excludes?: string; hidden?: boolean; sortOrder?: number }, photo?: File | null) => save(SERVICES, id, v as Record<string, string>, photo)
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
