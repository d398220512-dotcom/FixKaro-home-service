import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import heroPhoto from './assets/home/hero.webp'
import { PhotoField } from './OwnerCatalog'
import { catalogError } from './services/catalog'
import { saveHome, useHome } from './services/home'

export default function OwnerHome({ flash }: { flash: (text: string) => void }) {
  const { home, state, reload } = useHome()
  const [form, setForm] = useState({ titleTop: '', titleAccent: '', points: '', whatsapp: '', cities: '' })
  const [photo, setPhoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setForm({ titleTop: home.titleTop, titleAccent: home.titleAccent, points: home.points.join('\n'), whatsapp: home.whatsapp, cities: home.cities.join('\n') }) }, [home])
  if (state !== 'ready') return <p className="d-empty">{state === 'loading' ? 'Homepage load ho raha hai…' : 'Homepage ka backend abhi laga nahi hai, ya internet band hai.'}</p>
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  const save = async (file: File | null | 'remove') => {
    const digits = form.whatsapp.replace(/\D/g, '')
    if (!/^(91)?[6-9]\d{9}$/.test(digits)) { flash('WhatsApp ka sahi 10-digit number likhein.'); return }
    setBusy(true)
    try { await saveHome(home.id, { ...form, whatsapp: '+91' + digits.slice(-10) }, file); setPhoto(null); await reload(); flash('Homepage save ho gaya.') } catch (e) { flash(catalogError(e)) } finally { setBusy(false) }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void save(photo) }
  return <form className="oc-form" onSubmit={submit}>
    <div className="oc-wide"><PhotoField file={photo} current={home.photo || heroPhoto} category="" onPick={setPhoto} /></div>
    <p>Sabse upar wali badi photo. Chaudi photo lein, jisme vyakti beech mein ho.</p>
    {home.photo && <div className="d-row"><button type="button" disabled={busy} onClick={() => void save('remove')}>Pehle wali photo wapas lagayein</button></div>}
    <label>Heading ki pehli line<input maxLength={60} value={form.titleTop} onChange={set('titleTop')} placeholder="Home Services at" /></label>
    <label>Heading ki orange line<input maxLength={60} value={form.titleAccent} onChange={set('titleAccent')} placeholder="Your Doorstep" /></label>
    <label>Khaas baatein (har line mein ek)<textarea rows={3} maxLength={300} value={form.points} onChange={set('points')} placeholder={'Verified Service Partners\nTransparent Pricing\nOn-time Service'} /></label>
    <p>Heading aur khaas baatein khaali chhodenge to website ka apna text dikhega, English aur Hindi dono mein.</p>
    <label>WhatsApp number<input type="tel" required value={form.whatsapp} onChange={set('whatsapp')} /></label>
    <label>Kin shehron mein service hai (har line mein ek)<textarea rows={3} required maxLength={1000} value={form.cities} onChange={set('cities')} placeholder="Hyderabad, Telangana" /></label>
    <button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Save karein'}</button>
  </form>
}
