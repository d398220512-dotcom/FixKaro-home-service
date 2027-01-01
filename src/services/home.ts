import { useCallback, useEffect, useState } from 'react'
import { pocketbase } from '../lib/pocketbase'
import { shrink } from './catalog'

type HomeRow = { id: string; collectionId: string; collectionName: string; titleTop: string; titleAccent: string; points: string; whatsapp: string; cities: string; photo: string }
export type HomeContent = { id: string; titleTop: string; titleAccent: string; points: string[]; whatsapp: string; cities: string[]; photo: string }

const lines = (text: string) => text.split('\n').map(l => l.trim()).filter(Boolean)
/** Empty text and photo mean "use the website's built-in version". */
const fallback: HomeContent = { id: '', titleTop: '', titleAccent: '', points: [], whatsapp: '+919570159633', cities: ['Hyderabad, Telangana'], photo: '' }

export function useHome() {
  const [home, setHome] = useState<HomeContent>(fallback)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const reload = useCallback(async () => {
    try {
      if (!pocketbase) throw new Error('no backend')
      const pb = pocketbase
      const row = (await pb.collection('site_home').getFullList<HomeRow>({ requestKey: null }))[0]
      if (!row) throw new Error('no homepage record')
      setHome({ id: row.id, titleTop: row.titleTop, titleAccent: row.titleAccent, points: lines(row.points), whatsapp: row.whatsapp || fallback.whatsapp, cities: lines(row.cities).length ? lines(row.cities) : fallback.cities, photo: row.photo ? pb.files.getURL(row, row.photo, { thumb: '1600x0' }) : '' })
      setState('ready')
    } catch (e) { console.error('Homepage settings load failed', e); setState('failed') }
  }, [])
  useEffect(() => { void reload() }, [reload])
  return { home, state, reload }
}

export async function saveHome(id: string, values: { titleTop: string; titleAccent: string; points: string; whatsapp: string; cities: string }, photo: File | null | 'remove') {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  const form = new FormData()
  for (const [key, value] of Object.entries(values)) form.append(key, value)
  if (photo === 'remove') form.append('photo', '')
  else if (photo) form.append('photo', await shrink(photo), 'photo.jpg')
  await pocketbase.collection('site_home').update(id, form)
}

export const whatsappLink = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
export const showPhone = (number: string) => number.replace(/^(\+91)(\d{10})$/, '$1 $2')
