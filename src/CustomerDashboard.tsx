import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, Home, LocateFixed, LogOut, MapPin, Phone, ReceiptText, ShoppingCart, Star, UserRound } from 'lucide-react'
import Banners from './Banners'
import BookedItems from './BookedItems'
import CatalogPhoto from './CatalogPhoto'
import Logo from './Logo'
import Qty from './Qty'
import PlaceFields from './PlaceFields'
import { findMe, mapLink } from './services/geo'
import { parseAddress, parsePlace, townText, type Place } from './services/places'
import { loadPaymentInfo, upiLink, type PaymentInfo } from './services/money'
import PublicPolicies from './PublicPolicies'
import { cancelCustomerBooking, createCustomerBooking, loadMyCustomerBookings, submitBookingRating, type BookingSummary } from './services/bookings'
import { cartItems, cartTotal, clearCategory, useCart } from './services/cart'
import { useCatalog } from './services/catalog'
import { showPhone, useHome, whatsappLink } from './services/home'
import { isCustomerSignedIn, loadCustomerProfile, saveCustomerProfile } from './services/customerAuth'
import './dashboards.css'
import './money.css'

type Tab = 'home' | 'book' | 'bookings' | 'profile'
const tabs = [{ key: 'home', label: 'Home', icon: Home }, { key: 'book', label: 'Cart', icon: ShoppingCart }, { key: 'bookings', label: 'Bookings', icon: ReceiptText }, { key: 'profile', label: 'Profile', icon: UserRound }] as const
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

function RatingForm({ booking: b, onRate }: { booking: BookingSummary; onRate: (b: BookingSummary, score: number, comment: string) => Promise<boolean> }) {
  const [editing, setEditing] = useState(!b.rating)
  const [score, setScore] = useState(b.rating ?? 0)
  const [comment, setComment] = useState(b.review ?? '')
  const [busy, setBusy] = useState(false)
  if (!editing) return <p className="rate-done">Aapki rating: <b>{b.rating} / 5</b> <button className="d-link" onClick={() => setEditing(true)}>Badlein</button></p>
  return <form className="op-form" onSubmit={async e => { e.preventDefault(); setBusy(true); if (await onRate(b, score, comment)) setEditing(false); setBusy(false) }}>
    <fieldset className="rate"><legend>Kaam kaisa laga?</legend>{[1, 2, 3, 4, 5].map(n => <label key={n} className={n <= score ? 'on' : ''}><input type="radio" required name={'rate-' + b.id} checked={score === n} onChange={() => setScore(n)} /><Star size={32} /><span className="sr">{n} star</span></label>)}</fieldset>
    {score > 0 && <><label>Kuch kehna chahenge? (zaroori nahi)<textarea rows={2} maxLength={500} value={comment} onChange={e => setComment(e.target.value)} /></label><button className="d-primary" disabled={busy}>{busy ? 'Bhej rahe hain…' : 'Rating bhejein'}</button></>}
  </form>
}

/** A booking drawn as the job slip a technician would carry: details on top, number on the stub. */
function JobSlip({ booking: b, info, whatsapp, onCancel, onRate }: { booking: BookingSummary; info: PaymentInfo | null; whatsapp: string; onCancel: (b: BookingSummary, reason: string) => Promise<void>; onRate: (b: BookingSummary, score: number, comment: string) => Promise<boolean> }) {
  const [cancelling, setCancelling] = useState(false)
  const owing = b.paymentStatus === 'unpaid' && (b.status === 'work_started' || b.status === 'completed')
  const step = b.status === 'completed' ? 4 : b.status === 'work_started' ? 3 : b.status === 'requested' ? 1 : 2
  return <article className={'slip' + (b.status === 'cancelled' ? ' slip-off' : '')}>
    <div className="slip-main">
      <h3>{b.serviceId}</h3><BookedItems items={b.items} /><p>{when(b.scheduledAt)}</p>
      {b.addressText && <p className="slip-address">{b.addressText}</p>}
      {b.mechanicName && b.status !== 'cancelled' && <div className="slip-partner"><div><small>Aapke service partner</small><b>{b.mechanicName}</b>{b.mechanicPhone && isOpen(b) && <span>{showPhone(b.mechanicPhone)}</span>}</div>{b.mechanicPhone && isOpen(b) && <a href={'tel:' + b.mechanicPhone}><Phone size={17} /> Call karein</a>}</div>}
      {b.status === 'requested' && <p>Partner tay hote hi unka naam aur mobile number yahan dikhega.</p>}
      {b.status === 'arrived' && b.visitPin && <div className="slip-pin" role="status"><p><b>Partner aapke ghar pahunch gaye hain.</b> Unhe yeh PIN batayein, tabhi kaam shuru hoga.</p><strong aria-label={'PIN ' + b.visitPin.split('').join(' ')}>{b.visitPin}</strong><p>PIN phone par kisi ko na batayein. Sirf saamne khade partner ko batayein.</p></div>}
      {b.status === 'cancelled' ? <p className="slip-cancelled">Cancelled{b.cancellationReason ? ': ' + b.cancellationReason : ''}</p>
        : <ol className="slip-steps">{['Request mili', b.status === 'on_the_way' ? 'Raste mein' : b.status === 'arrived' ? 'Pahunch gaye' : 'Partner tay', 'Kaam chalu', 'Kaam poora'].map((label, i) => <li key={label} className={i < step ? 'done' : ''} aria-current={i === step - 1 ? 'step' : undefined}>{label}</li>)}</ol>}
      {b.status === 'completed' && b.paymentStatus === 'paid' && <p className="slip-paid">Payment mil gaya. Dhanyavaad!</p>}
      {b.paymentStatus === 'pending' && <p>UPI payment ki jaanch ho rahi hai.</p>}
      {owing && <div className="slip-pay"><p><b>Payment baaki: {rupees(b.amountPaise / 100)}</b></p>{info?.upiId ? <><a href={upiLink(info, b.amountPaise, b.bookingCode)}>UPI se dein</a><p>UPI ID: <b className="mo-id">{info.upiId}</b>. Ya partner ke phone par FixKaro ka QR scan karein. Cash dena ho to partner ko dein.</p></> : <p>Kaam dekhkar partner ko cash dein.</p>}</div>}
      {b.status === 'completed' && b.rating !== undefined && <RatingForm booking={b} onRate={onRate} />}
      {canCancel.includes(b.status) && !cancelling && <div className="d-row"><button className="d-danger" onClick={() => setCancelling(true)}>Booking cancel karein</button></div>}
      {canCancel.includes(b.status) && cancelling && <CancelForm booking={b} onCancel={onCancel} onBack={() => setCancelling(false)} />}
      {(b.status === 'arrived' || b.status === 'work_started') && <p>Koi dikkat hai? <a href={whatsappLink(whatsapp, `Hello FixKaro, booking ${b.bookingCode} mein madad chahiye.`)} target="_blank" rel="noreferrer">FixKaro ko WhatsApp karein</a></p>}
    </div>
    <div className="slip-stub"><span>{b.bookingCode}</span><b>{rupees(b.amountPaise / 100)}</b></div>
  </article>
}

export default function CustomerDashboard({ onClose, onSignOut, onOpen, initialTab = 'home', initialCity = '' }: { onClose: () => void; onSignOut: () => void; onOpen: (category: string, service?: string) => void; initialTab?: Tab; initialCity?: string }) {
  const { catalog, loading } = useCatalog()
  const { home } = useHome()
  const [tab, setTab] = useState<Tab>(initialTab)
  const cart = useCart()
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
  const [known, setKnown] = useState(false)
  const [geo, setGeo] = useState('')
  const [finding, setFinding] = useState(false)
  const [geoNote, setGeoNote] = useState('')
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
  // A customer writes the address once: the next booking starts with the one from the last booking, on any phone.
  const looked = useRef(false)
  useEffect(() => {
    if (looked.current || bookingState !== 'ready') return
    looked.current = true
    const from = bookings.find(b => parseAddress(b.addressText)), last = parseAddress(from?.addressText)
    if (!last || address.trim() || pincode) return
    setAddress(last.line); setPlace(last.place); setPincode(last.pincode); setArea(''); setKnown(true)
    // The location belongs to this address, so it comes along with it.
    setGeo(bookings.find(b => b.geo && b.addressText === from?.addressText)?.geo ?? '')
  }, [bookingState, bookings, address, pincode])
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
  const items = useMemo(() => cartItems(cart, catalog), [cart, catalog]), count = items.reduce((n, i) => n + i.qty, 0)
  const groups = useMemo(() => [...new Set(items.map(i => i.category))].map(name => ({ name, items: items.filter(i => i.category === name) })), [items])
  const active = bookings.filter(isOpen)

  const book = async (event: FormEvent) => {
    event.preventDefault()
    if (!groups.length) return
    if (!name.trim()) { setTab('profile'); setNotice('Booking se pehle apna naam aur mobile number save karein.'); return }
    if (!date || !address.trim() || !place.town.trim() || !place.district || !place.state || !/^\d{6}$/.test(pincode)) { setNotice('Date, poora address, rajya, zila, gaon/shehar aur 6-digit PIN code bharein.'); return }
    setBusy(true)
    const codes: string[] = []
    try {
      if (phone !== savedPhone) { const p = await saveCustomerProfile({ fullName: name, phone }); setPhone(p.phone); setSavedPhone(p.phone) }
      // Each kind of work goes to its own partner, so it becomes its own booking. What is saved leaves the cart at once.
      for (const g of groups) {
        const saved = await createCustomerBooking({ categoryId: g.name, items: g.items.map(i => ({ serviceId: i.service, qty: i.qty })), scheduledAt: date, address: area.trim() ? area.trim() + ', ' + address.trim() : address, city: townText(place), state: place.state, pincode, geo, customerIssue: issue })
        codes.push(saved.bookingCode); clearCategory(g.name)
      }
      setKnown(true); setIssue(''); setDate(''); setTab('bookings')
      await refresh()
      setNotice('Booking request save ho gayi. Booking number: ' + codes.join(', ') + '. Partner tay hote hi unka number yahan dikhega.')
    } catch (e) { setNotice((codes.length ? 'Yeh booking ho gayi: ' + codes.join(', ') + '. Baaki nahi hui: ' : '') + text(e, 'Booking save nahi hui. Dobara try karein.')); if (codes.length) void refresh() } finally { setBusy(false) }
  }
  const locate = async () => {
    setFinding(true); setGeoNote('')
    try { setGeo(await findMe()) } catch (e) { setGeoNote(text(e, 'Location nahi mili. Dobara dabayein.')) } finally { setFinding(false) }
  }
  const cancel = async (b: BookingSummary, reason: string) => {
    try { await cancelCustomerBooking(b.id, reason); setNotice(`Booking ${b.bookingCode} cancel ho gayi.`) } catch (e) { setNotice(text(e, 'Cancel nahi hui. Dobara try karein.')) }
    await refresh()
  }
  const rate = async (b: BookingSummary, score: number, comment: string) => {
    try { await submitBookingRating(b.id, score, comment); await refresh(); setNotice('Rating ke liye dhanyavaad!'); return true } catch (e) { setNotice(text(e, 'Rating save nahi hui. Dobara try karein.')); return false }
  }
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true)
    try { const p = await saveCustomerProfile({ fullName: name, phone }); setName(p.fullName); setPhone(p.phone); setSavedPhone(p.phone); setNotice('Profile save ho gayi.') } catch (e) { setNotice(text(e, 'Profile save nahi hui.')) } finally { setBusy(false) }
  }

  const slips = (rows: BookingSummary[], empty: string) => bookingState === 'loading' ? <p className="d-empty">Bookings load ho rahi hain…</p>
    : bookingState === 'failed' ? <p className="d-empty">Aapki bookings load nahi ho payi. <button className="d-link" onClick={() => void refresh()}>Dobara try karein</button></p>
    : rows.length ? rows.map(b => <JobSlip info={info} key={b.id} booking={b} whatsapp={home.whatsapp} onCancel={cancel} onRate={rate} />) : <p className="d-empty">{empty}</p>

  return <div className="dash" role="dialog" aria-modal="true" aria-label="Customer dashboard">
    <header className="d-top"><button className="d-brand" onClick={onClose} aria-label="Website par wapas"><ArrowLeft size={18} /> <Logo /></button>
      <nav className="d-nav" aria-label="Dashboard">{tabs.map(t => <button key={t.key} className={tab === t.key ? 'active' : ''} aria-current={tab === t.key ? 'page' : undefined} onClick={() => go(t.key)}><t.icon size={20} /><span>{t.label}{t.key === 'book' && count > 0 && ` (${count})`}</span></button>)}</nav></header>
    <main className="d-main">
      {notice && <div className="d-notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Message band karein">×</button></div>}

      {tab === 'home' && <>
        <section className="d-hero"><h1>{name ? `Namaste, ${name.split(' ')[0]}` : 'Namaste'}</h1><p>{active.length ? `Aapki ${active.length} booking chal rahi hai.` : 'Aaj ghar mein kya theek karna hai?'}</p></section>
        <Banners banners={catalog.banners} onOpen={t => onOpen(t.category, t.service)} />
        {active.length > 0 && <section><h2>Chalu booking</h2>{slips(active.slice(0, 2), '')}</section>}
        <section><h2>Services</h2><div className="d-cats">{catalog.categories.map(c => <button key={c.id} className="d-cat" onClick={() => onOpen(c.name)}><CatalogPhoto src={c.photo} category={c.name} /><span>{c.name}</span></button>)}</div></section>
      </>}

      {tab === 'book' && (loading || !items.length ? <><h1>Aapka cart</h1><p className="d-empty">{loading ? 'Cart load ho raha hai…' : 'Cart khali hai. Neeche se category kholein aur service jodein.'}</p><div className="d-cats">{catalog.categories.map(c => <button key={c.id} className="d-cat" onClick={() => onOpen(c.name)}><CatalogPhoto src={c.photo} category={c.name} /><span>{c.name}</span></button>)}</div></> : <><h1>Aapka cart</h1>
        <section className="cart">{groups.map(g => <div key={g.name}><h2>{g.name}<button className="d-link" onClick={() => onOpen(g.name)}>Aur jodein</button></h2>{g.items.map(i => <div className="cart-line" key={i.service}><CatalogPhoto src={i.item.photo} category={g.name} /><span><b>{i.service}</b><small>{rupees(i.item.price)}</small></span><Qty category={g.name} service={i.service} /></div>)}</div>)}
          <p className="cart-total"><span>Kul daam</span><strong>{rupees(cartTotal(items))}</strong></p>{groups.length > 1 && <p>Alag-alag kaam ke liye alag partner aayenge, isliye {groups.length} booking banengi.</p>}<p>Parts ya saamaan ka paisa alag lagta hai, aapse poochkar.</p></section>
        <form className="d-form" onSubmit={book}><h2>Kab aur kahan aana hai?</h2>
          {!catalog.live && <p className="d-warn">Abhi booking server se connection nahi hai. Thodi der baad dobara try karein.</p>}
          <label>Kab aana hai?<input type="datetime-local" required value={date} onChange={e => setDate(e.target.value)} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} /></label>
          {known ? <div className="d-address"><div><small>Aapka pata</small><b>{area.trim() && area.trim() + ', '}{address}, {townText(place)}, {place.state} - {pincode}</b></div><button type="button" onClick={() => { setKnown(false); setGeo(''); setGeoNote('') }}>Pata badlein</button></div>
            : bookingState === 'loading' ? <p>Aapka pata dekha ja raha hai…</p> : <>
          <PlaceFields value={place} onChange={setPlace} />
          <div className="place-fields"><label>Area / mohalla (zaroori nahi)<input maxLength={100} value={area} onChange={e => setArea(e.target.value)} placeholder="Colony, mohalla ya tola" /></label>
          <label>6-digit PIN code<input required inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pincode} onChange={e => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="PIN code" /></label></div>
          <label>Full address<textarea required rows={3} value={address} onChange={e => setAddress(e.target.value)} placeholder="Makaan / flat number, gali, landmark" /></label></>}
          {(known || bookingState !== 'loading') && <div className="d-geo" aria-live="polite">{geo
            ? <div className="d-geo-on"><span><MapPin size={20} /><b>Ghar ki location lag gayi</b></span><span><a href={mapLink(geo)} target="_blank" rel="noreferrer">Map par dekhein</a><button type="button" onClick={() => setGeo('')}>Hatayein</button></span></div>
            : <><button type="button" disabled={finding} onClick={() => void locate()}><LocateFixed size={20} /> {finding ? 'Location dhoondh rahe hain…' : 'Ghar ki location lagayein'}</button>
              <p>{geoNote || 'Yeh button kaam wale ghar par hokar hi dabayein. Location sirf FixKaro aur aane wale partner ko dikhegi.'}</p></>}</div>}
          <label>Mobile number<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" autoComplete="tel" /></label>
          <label>Kya dikkat hai? (zaroori nahi)<textarea rows={3} value={issue} onChange={e => setIssue(e.target.value)} placeholder="Jaise: AC thanda nahi kar raha" /></label>
          <button className="d-primary" disabled={busy || !catalog.live || (!known && bookingState === 'loading')}>{busy ? 'Save ho raha hai…' : 'Confirm booking request'}</button>
        </form></>)}

      {tab === 'bookings' && <><h1>Aapki bookings</h1>{slips(bookings, 'Abhi koi booking nahi hai. Home se pehli service chunein.')}</>}

      {tab === 'profile' && <><h1>Profile</h1><form className="d-form" onSubmit={saveProfile}>
        <label>Full name<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>
        <label>Mobile number<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" autoComplete="tel" /></label>
        <button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></form>
        <div className="d-row"><button onClick={() => setShowPolicies(true)}>Policies</button><button onClick={onSignOut}><LogOut size={16} /> Logout</button></div></>}
    </main>
    {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
  </div>
}
