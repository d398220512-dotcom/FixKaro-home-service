import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Home, Images, IndianRupee, LogOut, MessageCircle, Phone, ReceiptText, RotateCcw, ShieldCheck, UsersRound, Wrench } from 'lucide-react'
import BookedItems from './BookedItems'
import Logo from './Logo'
import { OwnerBanners, OwnerServices } from './OwnerCatalog'
import OwnerHome from './OwnerHome'
import OwnerMoney from './OwnerMoney'
import OwnerPartners from './OwnerPartners'
import ShowPassword from './ShowPassword'
import { mapLink } from './services/geo'
import { requestPasswordReset } from './services/auth'
import { authErrorMessage } from './services/customerAuth'
import { isOwnerSignedIn, loadOwnerBookings, loadOwnerMechanics, loginOwner, signOutOwner, updateOwnerBooking, type BookingAction, type OwnerBooking, type OwnerMechanic } from './services/owner'
import './Workspaces.css'
import './dashboards.css'
import './OwnerPanel.css'

const filters = [
  { key: 'requested', label: 'Nayi' }, { key: 'active', label: 'Assigned' }, { key: 'completed', label: 'Poori' }, { key: 'cancelled', label: 'Cancelled' }, { key: 'all', label: 'Sabhi' },
] as const
type Filter = typeof filters[number]['key']
const statusText: Record<string, string> = { requested: 'Nayi', assigned: 'Assigned', accepted: 'Partner ne accept ki', on_the_way: 'Raste mein', arrived: 'Pahunch gaye', work_started: 'Kaam chalu', completed: 'Poori', cancelled: 'Cancelled' }
const inGroup = (b: OwnerBooking, f: Filter) => f === 'all' || (f === 'active' ? !['requested', 'completed', 'cancelled'].includes(b.status) : b.status === f)
const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN')
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const message = (e: unknown) => e instanceof Error && e.message ? e.message : 'Kuch galat ho gaya. Dobara try karein.'

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [show, setShow] = useState(false)
  const reset = async () => {
    if (!email.trim()) { setNotice('Pehle apna email likhein.'); return }
    setBusy(true); setNotice('')
    try { await requestPasswordReset(email.trim().toLowerCase()); setNotice('Agar is email se account hai, to password badalne ka link bheja gaya hai. Spam folder bhi dekhein.') } catch (e) { setNotice(authErrorMessage(e, 'login')) } finally { setBusy(false) }
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setNotice('')
    try { await loginOwner(email, password); onDone() } catch (e) { setNotice(authErrorMessage(e, 'login')) } finally { setBusy(false) }
  }
  return <div className="mechanic-auth-page"><main className="mechanic-auth-card">
    <span className="mechanic-auth-mark"><ShieldCheck /></span><span className="mechanic-auth-kicker">FIXKARO</span><h1>Owner Login</h1>
    <form onSubmit={submit}>
      <label>Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <ShowPassword on={show} onChange={setShow} />
      {notice && <p className="mechanic-auth-notice" role="alert">{notice}</p>}
      <button className="mechanic-auth-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Login'}</button>
      <button type="button" disabled={busy} onClick={() => void reset()} style={{ minHeight: 44, border: 0, background: 'none', color: '#c94700', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>Password bhool gaye?</button>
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
      <div className="op-wide"><dt>Pata</dt><dd>{b.addressText}{mapLink(b.geo) && <> <a href={mapLink(b.geo)} target="_blank" rel="noreferrer">Map par dekhein</a></>}</dd></div>
      {b.declineNote && b.status === 'requested' && <div className="op-wide"><dt>Partner ne mana kiya</dt><dd>{b.declineNote}</dd></div>}
      {b.visitPin && <div className="op-wide"><dt>Kaam shuru karne ka PIN</dt><dd><b>{b.visitPin}</b>. Customer ko app mein PIN na dikhe to unhe phone par batayein.</dd></div>}
      {b.customerIssue && <div className="op-wide"><dt>Problem</dt><dd>{b.customerIssue}</dd></div>}
      {b.cancellationReason && <div className="op-wide"><dt>{b.cancelledBy === 'customer' ? 'Customer ne cancel kiya' : 'Cancel ka karan'}</dt><dd>{b.cancellationReason}</dd></div>}
      {!!b.rating && <div className="op-wide"><dt>Customer ki rating</dt><dd>{b.rating} / 5{b.review && ': ' + b.review}</dd></div>}
    </dl><BookedItems items={b.items} />
    <div className="op-actions">
      <a href={'tel:' + b.contactPhone}><Phone size={15} /> Call</a>
      <a href={'https://wa.me/' + b.contactPhone.replace(/\D/g, '')} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
      {!closed && <><button className="d-primary" onClick={() => setOpen(open === 'assign' ? '' : 'assign')}>{b.mechanicName ? 'Mechanic badlein' : 'Mechanic assign karein'}</button>
        {b.mechanicName && <button onClick={() => setOpen(open === 'complete' ? '' : 'complete')}>Kaam poora</button>}
        <button className="d-danger" onClick={() => setOpen(open === 'cancel' ? '' : 'cancel')}>Cancel</button></>}
    </div>
    {open === 'assign' && <form className="op-form" onSubmit={e => { e.preventDefault(); void run(mechanicId ? { action: 'assign', mechanicId } : { action: 'assign', mechanicName: name, mechanicPhone: phone }) }}>
      {mechanics.length > 0 && <label>Approved partner<select value={mechanicId} onChange={e => setMechanicId(e.target.value)}><option value="">Naam khud likhein</option>{mechanics.map(m => <option key={m.id} value={m.id}>{m.name} · {m.phone}{m.city ? ' · ' + m.city : ''}{m.skills?.split(', ').includes(b.categoryId) ? ' · yeh kaam karte hain' : ''}</option>)}</select></label>}
      {!mechanicId && <><label>Mechanic ka naam<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label><label>Mechanic ka mobile<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" /></label></>}
      <button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Assign karein'}</button>
    </form>}
    {open === 'complete' && <div className="op-form"><p>Kya kaam poora ho gaya? Iske baad booking badli nahi ja sakegi.</p><button className="d-primary" disabled={busy} onClick={() => void run({ action: 'complete' })}>Haan, kaam poora</button></div>}
    {open === 'cancel' && <form className="op-form" onSubmit={e => { e.preventDefault(); void run({ action: 'cancel', reason }) }}>
      <label>Cancel karne ka karan<input required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label><p>Cancel ke baad booking badli nahi ja sakegi.</p><button className="d-danger" disabled={busy}>Booking cancel karein</button>
    </form>}
  </article>
}

export default function OwnerPanel() {
  const [signedIn, setSignedIn] = useState(isOwnerSignedIn())
  const [tab, setTab] = useState<'bookings' | 'services' | 'banners' | 'home' | 'partners' | 'money'>('bookings')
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
    const timer = window.setInterval(() => void refresh(), 60000)
    return () => window.clearInterval(timer)
  }, [signedIn, refresh])
  useEffect(() => { if (signedIn && tab === 'bookings') loadOwnerMechanics().then(setMechanics).catch(() => setMechanics([])) }, [signedIn, tab])
  const shown = useMemo(() => bookings.filter(b => inGroup(b, filter) && `${b.bookingCode} ${b.contactName} ${b.contactPhone} ${b.serviceId} ${b.mechanicName}`.toLowerCase().includes(query.trim().toLowerCase())), [bookings, filter, query])
  const act = async (b: OwnerBooking, action: BookingAction) => {
    try {
      await updateOwnerBooking(b.id, action); await refresh()
      flash(`${b.bookingCode}: ` + (action.action === 'assign' ? 'mechanic assign ho gaya.' : action.action === 'complete' ? 'kaam poora. Payment Paisa tab mein darj karein.' : 'booking cancel ho gayi.'))
      return true
    } catch (e) { flash(message(e)); return false }
  }
  if (!signedIn) return <Login onDone={() => { setLoading(true); setSignedIn(true) }} />
  const open = (next: typeof tab) => { setTab(next); setNotice('') }
  const nav = [{ key: 'bookings', label: 'Bookings', icon: ReceiptText }, { key: 'partners', label: 'Partners', icon: UsersRound }, { key: 'money', label: 'Paisa', icon: IndianRupee }, { key: 'services', label: 'Services', icon: Wrench }, { key: 'banners', label: 'Banners', icon: Images }, { key: 'home', label: 'Homepage', icon: Home }] as const
  return <div className="dash dash-owner">
    <header className="d-top"><span className="d-brand"><Logo /></span><nav className="d-nav" aria-label="Owner panel">{nav.map(t => <button key={t.key} className={tab === t.key ? 'active' : ''} aria-current={tab === t.key ? 'page' : undefined} onClick={() => open(t.key)}><t.icon size={20} /><span>{t.label}</span></button>)}</nav></header>
    <main className="d-main">
    <div className="oc-bar"><h1>{tab === 'bookings' ? 'Bookings' : tab === 'services' ? 'Services aur daam' : tab === 'banners' ? 'Banners' : tab === 'partners' ? 'Service partners' : tab === 'money' ? 'Paisa aur hisaab' : 'Homepage'}</h1><button onClick={logout}><LogOut size={16} /> Logout</button></div>
    {notice && <div className="d-notice" role="status"><span>{notice}</span><button aria-label="Message band karein" onClick={() => setNotice('')}>×</button></div>}
    {tab === 'services' ? <OwnerServices flash={flash} /> : tab === 'banners' ? <OwnerBanners flash={flash} /> : tab === 'home' ? <OwnerHome flash={flash} /> : tab === 'partners' ? <OwnerPartners flash={flash} /> : tab === 'money' ? <OwnerMoney flash={flash} /> : <>
      <div className="d-chips">{filters.map(f => <button key={f.key} className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)}>{f.label} ({bookings.filter(b => inGroup(b, f.key)).length})</button>)}</div>
      <div className="op-search"><input aria-label="Booking khojein" value={query} onChange={e => setQuery(e.target.value)} placeholder="Naam, mobile ya booking number" /><button onClick={() => void refresh()}><RotateCcw size={15} /> Refresh</button></div>
      {loading ? <p className="d-empty">Load ho raha hai…</p> : shown.length ? shown.map(b => <BookingCard key={b.id} booking={b} mechanics={mechanics} onAction={act} />) : <p className="d-empty">Yahan koi booking nahi hai.</p>}
    </>}
    </main>
  </div>
}
