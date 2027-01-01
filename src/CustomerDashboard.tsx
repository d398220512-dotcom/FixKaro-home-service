import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CalendarPlus, Home, LogOut, Phone, ReceiptText, UserRound } from 'lucide-react'
import Banners from './Banners'
import CatalogPhoto from './CatalogPhoto'
import Logo from './Logo'
import PlaceFields from './PlaceFields'
import { parsePlace, townText, type Place } from './services/places'
import { loadPaymentInfo, upiLink, type PaymentInfo } from './services/money'
import PublicPolicies from './PublicPolicies'
import { cancelCustomerBooking, createCustomerBooking, loadMyCustomerBookings, type BookingSummary } from './services/bookings'
import { useCatalog } from './services/catalog'
import { showPhone, useHome, whatsappLink } from './services/home'
import { isCustomerSignedIn, loadCustomerProfile, saveCustomerProfile } from './services/customerAuth'
import './dashboards.css'
import './money.css'

type Tab = 'home' | 'book' | 'bookings' | 'profile'
type Choice = { category: string; service: string }
const tabs = [{ key: 'home', label: 'Home', icon: Home }, { key: 'book', label: 'Book karein', icon: CalendarPlus }, { key: 'bookings', label: 'Bookings', icon: ReceiptText }, { key: 'profile', label: 'Profile', icon: UserRound }] as const
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const text = (e: unknown, fallback: string) => e instanceof Error && e.message ? e.message : fallback
const isOpen = (b: BookingSummary) => b.status !== 'completed' && b.status !== 'cancelled'

const canCancel = ['requested', 'assigned', 'accepted', 'on_the_way']
const cancelReasons = ['Ab zaroorat nahi hai', 'Samay theek nahi hai', 'Galat service book ho gayi', 'Kaam kahin aur se karwa liya', 'Partner late hai', 'Koi aur karan']

function CancelForm({ booking: b, onCancel, onBack }: { booking: BookingSummary; onCancel: (b: BookingSummary, reason: string) => Promise<void>; onBack: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  return <form className="op-form" onSubmit={async e => { e.preventDefault(); setBusy(true); await onCancel(b, reason); setBusy(false) }}>
    <label>Cancel karne ka karan<select required value={reason} onChange={e => setReason(e.target.value)}><option value="">Karan chunein</option>{cancelReasons.map(r => <option key={r}>{r}</option>)}</select></label>
    <p>Cancel hone ke baad yeh booking wapas chalu nahi hogi. Nayi booking karni padegi.</p>
    <div className="d-row"><button className="d-danger" disabled={busy}>{busy ? 'Cancel ho rahi hai…' : 'Haan, booking cancel karein'}</button><button type="button" onClick={onBack}>Nahi, rehne dein</button></div>
  </form>
}

/** A booking drawn as the job slip a technician would carry: details on top, number on the stub. */
function JobSlip({ booking: b, info, whatsapp, onCancel }: { booking: BookingSummary; info: PaymentInfo | null; whatsapp: string; onCancel: (b: BookingSummary, reason: string) => Promise<void> }) {
  const [cancelling, setCancelling] = useState(false)
  const owing = b.paymentStatus === 'unpaid' && (b.status === 'work_started' || b.status === 'completed')
  const step = b.status === 'completed' ? 4 : b.status === 'work_started' ? 3 : b.status === 'requested' ? 1 : 2
  return <article className={'slip' + (b.status === 'cancelled' ? ' slip-off' : '')}>
    <div className="slip-main">
      <h3>{b.serviceId}</h3><p>{when(b.scheduledAt)}</p>
      {b.addressText && <p className="slip-address">{b.addressText}</p>}
      {b.mechanicName && b.status !== 'cancelled' && <div className="slip-partner"><div><small>Aapke service partner</small><b>{b.mechanicName}</b>{b.mechanicPhone && isOpen(b) && <span>{showPhone(b.mechanicPhone)}</span>}</div>{b.mechanicPhone && isOpen(b) && <a href={'tel:' + b.mechanicPhone}><Phone size={17} /> Call karein</a>}</div>}
      {b.status === 'requested' && <p>Partner tay hote hi unka naam aur mobile number yahan dikhega.</p>}
      {b.status === 'arrived' && b.visitPin && <div className="slip-pin" role="status"><p><b>Partner aapke ghar pahunch gaye hain.</b> Unhe yeh PIN batayein, tabhi kaam shuru hoga.</p><strong aria-label={'PIN ' + b.visitPin.split('').join(' ')}>{b.visitPin}</strong><p>PIN phone par kisi ko na batayein. Sirf saamne khade partner ko batayein.</p></div>}
      {b.status === 'cancelled' ? <p className="slip-cancelled">Cancelled{b.cancellationReason ? ': ' + b.cancellationReason : ''}</p>
        : <ol className="slip-steps">{['Request mili', b.status === 'on_the_way' ? 'Raste mein' : b.status === 'arrived' ? 'Pahunch gaye' : 'Partner tay', 'Kaam chalu', 'Kaam poora'].map((label, i) => <li key={label} className={i < step ? 'done' : ''} aria-current={i === step - 1 ? 'step' : undefined}>{label}</li>)}</ol>}
      {b.status === 'completed' && b.paymentStatus === 'paid' && <p className="slip-paid">Payment mil gaya. Dhanyavaad!</p>}
      {b.paymentStatus === 'pending' && <p>UPI payment ki jaanch ho rahi hai.</p>}
      {owing && <div className="slip-pay"><p><b>Payment baaki: {rupees(b.amountPaise / 100)}</b></p>{info?.upiId ? <><a href={upiLink(info, b.amountPaise, b.bookingCode)}>UPI se dein</a><p>UPI ID: <b className="mo-id">{info.upiId}</b>. Ya partner ke phone par FixKaro ka QR scan karein. Cash dena ho to partner ko dein.</p></> : <p>Kaam dekhkar partner ko cash dein.</p>}</div>}
      {canCancel.includes(b.status) && !cancelling && <div className="d-row"><button className="d-danger" onClick={() => setCancelling(true)}>Booking cancel karein</button></div>}
      {canCancel.includes(b.status) && cancelling && <CancelForm booking={b} onCancel={onCancel} onBack={() => setCancelling(false)} />}
      {(b.status === 'arrived' || b.status === 'work_started') && <p>Koi dikkat hai? <a href={whatsappLink(whatsapp, `Hello FixKaro, booking ${b.bookingCode} mein madad chahiye.`)} target="_blank" rel="noreferrer">FixKaro ko WhatsApp karein</a></p>}
    </div>
    <div className="slip-stub"><span>{b.bookingCode}</span><b>{rupees(b.amountPaise / 100)}</b></div>
  </article>
}

export default function CustomerDashboard({ onClose, onSignOut, initialChoice, initialTab = 'home', initialCity = '' }: { onClose: () => void; onSignOut: () => void; initialChoice?: Choice | null; initialTab?: Tab; initialCity?: string }) {
  const { catalog, loading } = useCatalog()
  const { home } = useHome()
  const [tab, setTab] = useState<Tab>(initialChoice ? 'book' : initialTab)
  const [choice, setChoice] = useState<Choice | null>(initialChoice ?? null)
  const [category, setCategory] = useState(initialChoice?.category ?? '')
  const [bookings, setBookings] = useState<BookingSummary[]>([])
  const [bookingState, setBookingState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [notice, setNotice] = useState('')
  const [showPolicies, setShowPolicies] = useState(false)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [savedPhone, setSavedPhone] = useState<string | null>(null)
  const [date, setDate] = useState('')
  const [address, setAddress] = useState('')
  const [place, setPlace] = useState<Place>(() => parsePlace(initialCity))
  const [area, setArea] = useState('')
  const [pincode, setPincode] = useState('')
  const [issue, setIssue] = useState('')
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  const signedIn = isCustomerSignedIn()

  const refresh = useCallback(async () => {
    try { setBookings(await loadMyCustomerBookings()); setBookingState('ready') } catch (e) { console.error('Bookings load failed', e); setBookingState('failed') }
  }, [])
  useEffect(() => {
    if (!signedIn) return
    void refresh()
    loadPaymentInfo().then(setInfo).catch(() => setInfo(null))
    loadCustomerProfile().then(p => { setName(p?.fullName ?? ''); setPhone(p?.phone ?? ''); setSavedPhone(p?.phone ?? '') }).catch(() => setNotice('Profile load nahi ho paya. Dobara login karke dekhein.'))
  }, [signedIn, refresh])
  // The PIN appears when the partner arrives, so an open booking is checked often. A failed check keeps what is on screen.
  const watching = signedIn && bookings.some(isOpen)
  useEffect(() => {
    if (!watching) return
    const check = () => { if (!document.hidden) loadMyCustomerBookings().then(setBookings).catch(() => {}) }
    const timer = window.setInterval(check, 15000)
    document.addEventListener('visibilitychange', check)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [watching])
  useEffect(() => {
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = before }
  }, [])

  const go = (next: Tab) => { setTab(next); setNotice('') }
  const pick = (next: Choice) => { setCategory(next.category); setChoice(next); go('book') }
  const current = catalog.categories.find(c => c.name === category) ?? catalog.categories[0]
  const chosen = useMemo(() => choice ? catalog.categories.find(c => c.name === choice.category)?.services.find(s => s.name === choice.service) ?? null : null, [catalog, choice])
  const active = bookings.filter(isOpen)

  const book = async (event: FormEvent) => {
    event.preventDefault()
    if (!choice || !chosen) return
    if (!savedPhone) { setTab('profile'); setNotice('Booking se pehle apna naam aur mobile number save karein.'); return }
    if (!date || !address.trim() || !place.town.trim() || !place.district || !place.state || !/^\d{6}$/.test(pincode)) { setNotice('Date, poora address, rajya, zila, gaon/shehar aur 6-digit PIN code bharein.'); return }
    setBusy(true)
    try {
      const saved = await createCustomerBooking({ categoryId: choice.category, serviceId: choice.service, scheduledAt: date, address: area.trim() ? area.trim() + ', ' + address.trim() : address, city: townText(place), state: place.state, pincode, customerIssue: issue })
      setChoice(null); setIssue(''); setDate(''); setTab('bookings')
      await refresh()
      setNotice('Booking request save ho gayi. Booking number: ' + saved.bookingCode + '. Partner tay hote hi unka number yahan dikhega.')
    } catch (e) { setNotice(text(e, 'Booking save nahi hui. Dobara try karein.')) } finally { setBusy(false) }
  }
  const cancel = async (b: BookingSummary, reason: string) => {
    try { await cancelCustomerBooking(b.id, reason); setNotice(`Booking ${b.bookingCode} cancel ho gayi.`) } catch (e) { setNotice(text(e, 'Cancel nahi hui. Dobara try karein.')) }
    await refresh()
  }
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true)
    try { const p = await saveCustomerProfile({ fullName: name, phone }); setName(p.fullName); setPhone(p.phone); setSavedPhone(p.phone); setNotice('Profile save ho gayi.') } catch (e) { setNotice(text(e, 'Profile save nahi hui.')) } finally { setBusy(false) }
  }

  const slips = (rows: BookingSummary[], empty: string) => bookingState === 'loading' ? <p className="d-empty">Bookings load ho rahi hain…</p>
    : bookingState === 'failed' ? <p className="d-empty">Aapki bookings load nahi ho payi. <button className="d-link" onClick={() => void refresh()}>Dobara try karein</button></p>
    : rows.length ? rows.map(b => <JobSlip info={info} key={b.id} booking={b} whatsapp={home.whatsapp} onCancel={cancel} />) : <p className="d-empty">{empty}</p>

  return <div className="dash" role="dialog" aria-modal="true" aria-label="Customer dashboard">
    <header className="d-top"><button className="d-brand" onClick={onClose} aria-label="Website par wapas"><ArrowLeft size={18} /> <Logo /></button>
      <nav className="d-nav" aria-label="Dashboard">{tabs.map(t => <button key={t.key} className={tab === t.key ? 'active' : ''} aria-current={tab === t.key ? 'page' : undefined} onClick={() => go(t.key)}><t.icon size={20} /><span>{t.label}</span></button>)}</nav></header>
    <main className="d-main">
      {notice && <div className="d-notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Message band karein">×</button></div>}

      {tab === 'home' && <>
        <section className="d-hero"><h1>{name ? `Namaste, ${name.split(' ')[0]}` : 'Namaste'}</h1><p>{active.length ? `Aapki ${active.length} booking chal rahi hai.` : 'Aaj ghar mein kya theek karna hai?'}</p></section>
        <Banners banners={catalog.banners} onOpen={pick} />
        {active.length > 0 && <section><h2>Chalu booking</h2>{slips(active.slice(0, 2), '')}</section>}
        <section><h2>Services</h2><div className="d-cats">{catalog.categories.map(c => <button key={c.id} className="d-cat" onClick={() => { setCategory(c.name); setChoice(null); go('book') }}><CatalogPhoto src={c.photo} category={c.name} /><span>{c.name}</span></button>)}</div></section>
      </>}

      {tab === 'book' && !choice && current && <>
        <h1>Service chunein</h1>
        <div className="d-chips" role="group" aria-label="Category">{catalog.categories.map(c => <button key={c.id} className={c.name === current.name ? 'active' : ''} aria-pressed={c.name === current.name} onClick={() => setCategory(c.name)}>{c.name}</button>)}</div>
        <div className="d-services">{current.services.map(s => <button key={s.id} className="d-service" onClick={() => setChoice({ category: current.name, service: s.name })}><CatalogPhoto src={s.photo} category={current.name} /><span><b>{s.name}</b><small>{rupees(s.price)} se shuru</small></span></button>)}</div>
      </>}

      {tab === 'book' && choice && <>
        <button className="d-link d-back" onClick={() => setChoice(null)}><ArrowLeft size={16} /> Doosri service chunein</button>
        {loading ? <p className="d-empty">Service load ho rahi hai…</p> : !chosen ? <p className="d-empty">Yeh service abhi uplabdh nahi hai. Koi doosri service chunein.</p> : <form className="d-form" onSubmit={book}>
          <div className="d-chosen"><CatalogPhoto src={chosen.photo} category={choice.category} /><div><h1>{chosen.name}</h1><p>{choice.category}</p></div><strong>{rupees(chosen.price)}</strong></div>
          {!catalog.live && <p className="d-warn">Abhi booking server se connection nahi hai. Thodi der baad dobara try karein.</p>}
          <label>Kab aana hai?<input type="datetime-local" required value={date} onChange={e => setDate(e.target.value)} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} /></label>
          <PlaceFields value={place} onChange={setPlace} />
          <div className="place-fields"><label>Area / mohalla (zaroori nahi)<input maxLength={100} value={area} onChange={e => setArea(e.target.value)} placeholder="Colony, mohalla ya tola" /></label>
          <label>6-digit PIN code<input required inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pincode} onChange={e => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="PIN code" /></label></div>
          <label>Full address<textarea required rows={3} value={address} onChange={e => setAddress(e.target.value)} placeholder="Makaan / flat number, gali, landmark" /></label>
          <label>Kya dikkat hai? (zaroori nahi)<textarea rows={3} value={issue} onChange={e => setIssue(e.target.value)} placeholder="Jaise: AC thanda nahi kar raha" /></label>
          <button className="d-primary" disabled={busy || !catalog.live}>{busy ? 'Save ho raha hai…' : 'Confirm booking request'}</button>
        </form>}
      </>}

      {tab === 'bookings' && <><h1>Aapki bookings</h1>{slips(bookings, 'Abhi koi booking nahi hai. Book karein se pehli service chunein.')}</>}

      {tab === 'profile' && <><h1>Profile</h1><form className="d-form" onSubmit={saveProfile}>
        <label>Full name<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>
        <label>Mobile number<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" autoComplete="tel" /></label>
        <button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></form>
        <div className="d-row"><button onClick={() => setShowPolicies(true)}>Policies</button><button onClick={onSignOut}><LogOut size={16} /> Logout</button></div></>}
    </main>
    {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
  </div>
}
