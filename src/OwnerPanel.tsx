import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { LogOut, MessageCircle, Phone, RotateCcw, ShieldCheck } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'
import { authErrorMessage } from './services/customerAuth'
import { changeOwnerPrice, loadApprovedPrices, type PersistedPrice } from './services/pricing'
import { isOwnerSignedIn, loadOwnerBookings, loadOwnerMechanics, loginOwner, signOutOwner, updateOwnerBooking, type BookingAction, type OwnerBooking, type OwnerMechanic } from './services/owner'
import './Workspaces.css'
import './OwnerPanel.css'

const filters = [
  { key: 'requested', label: 'Nayi' }, { key: 'active', label: 'Assigned' }, { key: 'completed', label: 'Poori' }, { key: 'cancelled', label: 'Cancelled' }, { key: 'all', label: 'Sabhi' },
] as const
type Filter = typeof filters[number]['key']
const statusText: Record<string, string> = { requested: 'Nayi', assigned: 'Assigned', completed: 'Poori', cancelled: 'Cancelled' }
const inGroup = (b: OwnerBooking, f: Filter) => f === 'all' || (f === 'active' ? !['requested', 'completed', 'cancelled'].includes(b.status) : b.status === f)
const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN')
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const message = (e: unknown) => e instanceof Error && e.message ? e.message : 'Kuch galat ho gaya. Dobara try karein.'

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setNotice('')
    try { await loginOwner(email, password); onDone() } catch (e) { setNotice(authErrorMessage(e, 'login')) } finally { setBusy(false) }
  }
  return <div className="mechanic-auth-page"><main className="mechanic-auth-card">
    <span className="mechanic-auth-mark"><ShieldCheck /></span><span className="mechanic-auth-kicker">FIXKARO</span><h1>Owner Login</h1>
    <form onSubmit={submit}>
      <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      {notice && <p className="mechanic-auth-notice" role="alert">{notice}</p>}
      <button className="mechanic-auth-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Login'}</button>
    </form>
  </main></div>
}

function BookingCard({ booking: b, mechanics, onAction }: { booking: OwnerBooking; mechanics: OwnerMechanic[]; onAction: (b: OwnerBooking, a: BookingAction) => Promise<boolean> }) {
  const [open, setOpen] = useState<'' | 'assign' | 'complete' | 'cancel'>('')
  const [mechanicId, setMechanicId] = useState('')
  const [name, setName] = useState(b.mechanicName)
  const [phone, setPhone] = useState(b.mechanicPhone)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const closed = b.status === 'completed' || b.status === 'cancelled'
  const run = async (action: BookingAction) => { setBusy(true); if (await onAction(b, action)) setOpen(''); setBusy(false) }
  return <article className="op-card">
    <header><div><b>{b.serviceId}</b><small>{b.categoryId} · {b.bookingCode}</small></div><span className={'op-status op-' + b.status}>{statusText[b.status] || b.status}</span></header>
    <dl>
      <div><dt>Samay</dt><dd>{when(b.scheduledAt)}</dd></div><div><dt>Daam</dt><dd>{rupees(b.amountPaise)}</dd></div>
      <div><dt>Customer</dt><dd>{b.contactName} · {b.contactPhone}</dd></div><div><dt>Mechanic</dt><dd>{b.mechanicName ? `${b.mechanicName} · ${b.mechanicPhone}` : 'Abhi nahi'}</dd></div>
      <div className="op-wide"><dt>Pata</dt><dd>{b.addressText}</dd></div>
      {b.customerIssue && <div className="op-wide"><dt>Problem</dt><dd>{b.customerIssue}</dd></div>}
      {b.cancellationReason && <div className="op-wide"><dt>Cancel ka karan</dt><dd>{b.cancellationReason}</dd></div>}
    </dl>
    <div className="op-actions">
      <a href={'tel:' + b.contactPhone}><Phone size={15} /> Call</a>
      <a href={'https://wa.me/' + b.contactPhone.replace(/\D/g, '')} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
      {!closed && <><button className="op-main" onClick={() => setOpen(open === 'assign' ? '' : 'assign')}>{b.mechanicName ? 'Mechanic badlein' : 'Mechanic assign karein'}</button>
        {b.mechanicName && <button onClick={() => setOpen(open === 'complete' ? '' : 'complete')}>Kaam poora</button>}
        <button className="op-danger" onClick={() => setOpen(open === 'cancel' ? '' : 'cancel')}>Cancel</button></>}
    </div>
    {open === 'assign' && <form className="op-form" onSubmit={e => { e.preventDefault(); void run(mechanicId ? { action: 'assign', mechanicId } : { action: 'assign', mechanicName: name, mechanicPhone: phone }) }}>
      {mechanics.length > 0 && <label>Registered mechanic<select value={mechanicId} onChange={e => setMechanicId(e.target.value)}><option value="">Naam khud likhein</option>{mechanics.map(m => <option key={m.id} value={m.id}>{m.name} · {m.phone}</option>)}</select></label>}
      {!mechanicId && <><label>Mechanic ka naam<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label><label>Mechanic ka mobile<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" /></label></>}
      <button className="op-main" disabled={busy}>{busy ? 'Saving…' : 'Assign karein'}</button>
    </form>}
    {open === 'complete' && <div className="op-form"><p>Kya kaam poora ho gaya? Iske baad booking badli nahi ja sakegi.</p><button className="op-main" disabled={busy} onClick={() => void run({ action: 'complete' })}>Haan, kaam poora</button></div>}
    {open === 'cancel' && <form className="op-form" onSubmit={e => { e.preventDefault(); void run({ action: 'cancel', reason }) }}>
      <label>Cancel karne ka karan<input required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label><p>Cancel ke baad booking badli nahi ja sakegi.</p><button className="op-danger" disabled={busy}>Booking cancel karein</button>
    </form>}
  </article>
}

function Prices({ flash }: { flash: (text: string) => void }) {
  const [prices, setPrices] = useState<PersistedPrice[]>([])
  const [category, setCategory] = useState(serviceCatalog[0].name)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const load = useCallback(() => loadApprovedPrices().then(setPrices), [])
  useEffect(() => { load().catch(e => flash(message(e))) }, [load, flash])
  const rows = prices.filter(p => p.categoryId === category).sort((a, b) => a.serviceId.localeCompare(b.serviceId))
  const save = async (p: PersistedPrice) => {
    const rupee = Number(draft[p.id])
    if (!Number.isInteger(rupee) || rupee <= 0) { flash('Sahi daam poore rupaye mein likhein, jaise 499.'); return }
    setBusy(p.id)
    try { await changeOwnerPrice({ categoryId: p.categoryId, serviceId: p.serviceId, amountPaise: rupee * 100 }); await load(); setDraft({}); flash(`${p.serviceId} ka daam ab ${rupees(rupee * 100)} hai.`) } catch (e) { flash(message(e)) } finally { setBusy('') }
  }
  return <section className="op-prices"><label>Category<select value={category} onChange={e => { setCategory(e.target.value); setDraft({}) }}>{serviceCatalog.map(c => <option key={c.name}>{c.name}</option>)}</select></label>
    <p>Naya daam sirf aage ki bookings par lagega. Purani bookings ka daam wahi rahega.</p>
    {rows.map(p => <div className="op-price" key={p.id}><div><b>{p.serviceId}</b><small>Abhi {rupees(p.amountPaise)}</small></div><input type="number" inputMode="numeric" min={1} step={1} aria-label={p.serviceId + ' ka naya daam'} placeholder={String(p.amountPaise / 100)} value={draft[p.id] ?? ''} onChange={e => setDraft({ ...draft, [p.id]: e.target.value })} /><button className="op-main" disabled={!draft[p.id] || busy === p.id} onClick={() => void save(p)}>Save</button></div>)}
  </section>
}

export default function OwnerPanel() {
  const [signedIn, setSignedIn] = useState(isOwnerSignedIn())
  const [tab, setTab] = useState<'bookings' | 'prices'>('bookings')
  const [filter, setFilter] = useState<Filter>('requested')
  const [query, setQuery] = useState('')
  const [bookings, setBookings] = useState<OwnerBooking[]>([])
  const [mechanics, setMechanics] = useState<OwnerMechanic[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const flash = useCallback((text: string) => setNotice(text), [])
  const logout = useCallback(() => { signOutOwner(); setBookings([]); setSignedIn(false) }, [])
  const refresh = useCallback(async () => {
    try { setBookings(await loadOwnerBookings()) } catch (e) {
      const status = (e as { status?: number }).status
      if (status === 401 || status === 403) logout()
      else flash(status === 404 ? 'Owner panel ka backend abhi laga nahi hai.' : 'Bookings load nahi hui. Internet check karein.')
    } finally { setLoading(false) }
  }, [flash, logout])
  useEffect(() => {
    if (!signedIn) return
    void refresh()
    loadOwnerMechanics().then(setMechanics).catch(() => setMechanics([]))
    const timer = window.setInterval(() => void refresh(), 60000)
    return () => window.clearInterval(timer)
  }, [signedIn, refresh])
  const shown = useMemo(() => bookings.filter(b => inGroup(b, filter) && `${b.bookingCode} ${b.contactName} ${b.contactPhone} ${b.serviceId} ${b.mechanicName}`.toLowerCase().includes(query.trim().toLowerCase())), [bookings, filter, query])
  const act = async (b: OwnerBooking, action: BookingAction) => {
    try {
      await updateOwnerBooking(b.id, action); await refresh()
      flash(`${b.bookingCode}: ` + (action.action === 'assign' ? 'mechanic assign ho gaya.' : action.action === 'complete' ? 'kaam poora.' : 'booking cancel ho gayi.'))
      return true
    } catch (e) { flash(message(e)); return false }
  }
  if (!signedIn) return <Login onDone={() => { setLoading(true); setSignedIn(true) }} />
  return <div className="op-shell">
    <header className="op-top"><div><small>FIXKARO</small><h1>Owner panel</h1></div><button onClick={logout}><LogOut size={16} /> Logout</button></header>
    <nav className="op-tabs"><button className={tab === 'bookings' ? 'active' : ''} onClick={() => setTab('bookings')}>Bookings</button><button className={tab === 'prices' ? 'active' : ''} onClick={() => setTab('prices')}>Daam</button></nav>
    {notice && <div className="op-notice" role="status"><span>{notice}</span><button aria-label="Message band karein" onClick={() => setNotice('')}>×</button></div>}
    {tab === 'prices' ? <Prices flash={flash} /> : <>
      <div className="op-filters">{filters.map(f => <button key={f.key} className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)}>{f.label} ({bookings.filter(b => inGroup(b, f.key)).length})</button>)}</div>
      <div className="op-search"><input aria-label="Booking khojein" value={query} onChange={e => setQuery(e.target.value)} placeholder="Naam, mobile ya booking number" /><button onClick={() => void refresh()}><RotateCcw size={15} /> Refresh</button></div>
      {loading ? <p className="op-empty">Load ho raha hai…</p> : shown.length ? shown.map(b => <BookingCard key={b.id} booking={b} mechanics={mechanics} onAction={act} />) : <p className="op-empty">Yahan koi booking nahi hai.</p>}
    </>}
  </div>
}
