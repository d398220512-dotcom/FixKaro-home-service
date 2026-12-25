import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, ChevronRight, CircleUserRound, ClipboardList, Home, MapPin, Search, ShieldCheck, Wrench, X, LockKeyhole, UserRound, Phone } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from './lib/pocketbase'
import { defaultHomepageConfig, loadPublicHomepageContent, type HomepageConfig } from './services/homepageContent'
import { loginWithPassword, registerCustomerWithEmail, saveCustomerContact } from './services/auth'
import { createCustomerBooking } from './services/bookings'
import CustomerAccountPages from './CustomerAccountPages'
import './CustomerPortal.css'

type ServiceRecord = RecordModel & {
  category: string | (RecordModel & { name?: string })
  serviceId?: string
  name: string
  description?: string
  sortOrder?: number
  isActive?: boolean
  photo?: string
  image_url?: string
  file?: string
  url?: string
  startingPricePaise?: number
  price?: number
  expand?: { category?: RecordModel & { name?: string } }
}

const navItems = [
  { label: 'Home', path: '/customer', icon: Home },
  { label: 'Services', path: '/customer/services', icon: Wrench },
  { label: 'My Bookings', path: '/customer/bookings', icon: CalendarDays },
  { label: 'Addresses', path: '/customer/addresses', icon: MapPin },
  { label: 'My Profile', path: '/customer/profile', icon: CircleUserRound },
]

function categoryName(item: ServiceRecord) {
  if (typeof item.category === 'string') return item.category
  return item.expand?.category?.name || ''
}
function servicePricePaise(item: ServiceRecord) {
  if (typeof item.startingPricePaise === 'number') return item.startingPricePaise
  if (typeof item.price === 'number') return item.price * 100
  return undefined
}
function serviceImageUrl(item: ServiceRecord, media: Array<RecordModel & {title:string;mediaType:string;image:string}> = []) {
  const name = item.name.trim().toLowerCase()
  const category = categoryName(item).trim().toLowerCase()
  const matchingMedia = media.find(m => m.mediaType === 'service' && m.title.trim().toLowerCase() === name)
    || media.find(m => m.mediaType === 'category' && m.title.trim().toLowerCase() === category)
  if (matchingMedia && pocketbase) return pocketbase.files.getURL(matchingMedia, matchingMedia.image)
  if (item.photo && pocketbase) return pocketbase.files.getURL(item, item.photo)
  if (item.file && pocketbase) return pocketbase.files.getURL(item, item.file)
  return item.image_url || item.url || ''
}
function formatPrice(paise?: number) {
  if (typeof paise !== 'number' || paise <= 0) return 'Price to be confirmed'
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export default function CustomerPortal() {
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All services')
  const [path, setPath] = useState(window.location.pathname)
  const [homepage, setHomepage] = useState<HomepageConfig>(defaultHomepageConfig)
  const [banners, setBanners] = useState<Array<RecordModel & {title:string;mediaType:string;image:string;sortOrder:number;targetPath?:string}>>([])
  const [servicePhotos, setServicePhotos] = useState<Array<RecordModel & {title:string;mediaType:string;image:string;isActive:boolean}>>([])
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register')
  const [showAuth, setShowAuth] = useState(false)
  const [showBooking, setShowBooking] = useState(false)
  const [bookingService, setBookingService] = useState<ServiceRecord | null>(null)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [bookingName, setBookingName] = useState('')
  const [bookingPhone, setBookingPhone] = useState('')
  const [bookingAddress, setBookingAddress] = useState('')
  const [bookingCity, setBookingCity] = useState('Hyderabad')
  const [bookingState, setBookingState] = useState('Telangana')
  const [bookingPincode, setBookingPincode] = useState('')
  const [bookingDateTime, setBookingDateTime] = useState('')
  const [bookingIssue, setBookingIssue] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [bookingBusy, setBookingBusy] = useState(false)
  const [bookingSuccess, setBookingSuccess] = useState('')

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    let alive = true
    loadPublicHomepageContent().then(value => { if (alive && value) setHomepage(value) }).catch(() => {})
    if (pocketbase) {
      pocketbase.collection('website_media').getFullList({ filter: 'isActive = true && mediaType = "banner"', sort: 'sortOrder,-created' }).then(items => { if (alive) setBanners(items as Array<RecordModel & {title:string;mediaType:string;image:string;sortOrder:number;targetPath?:string}>) }).catch(() => {})
      pocketbase.collection('website_media').getFullList({ filter: 'isActive = true && (mediaType = "service" || mediaType = "category")' }).then(items => { if (alive) setServicePhotos(items as Array<RecordModel & {title:string;mediaType:string;image:string;isActive:boolean}>) }).catch(() => {})
    }
    if (!pocketbase) {
      setError('Service catalogue is not connected yet. Please try again later.')
      setLoading(false)
      return
    }
    pocketbase.collection('services').getFullList<ServiceRecord>().then(records => {
      // Older live catalogues have no isActive flag; treat those published records as active.
      if (alive) setServices(records.filter(record => record.isActive !== false))
    }).catch(() => {
      if (alive) setError('Services abhi load nahi ho pa rahi hain. Please refresh karke dobara try karein.')
    }).finally(() => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const categories = useMemo(() => {
    const names = services.map(categoryName).filter(Boolean)
    return ['All services', ...Array.from(new Set(names))]
  }, [services])
  const visibleServices = useMemo(() => services.filter(item => {
    const matchesCategory = category === 'All services' || categoryName(item) === category
    const text = (item.name + ' ' + (item.description || '') + ' ' + categoryName(item)).toLowerCase()
    return matchesCategory && text.includes(search.toLowerCase())
  }), [services, category, search])

  const navigate = (nextPath: string) => {
    window.history.pushState({}, '', nextPath)
    setPath(nextPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const activePath = path === '/customer/dashboard' ? '/customer' : path
  const sectionOrder = (name:string) => { const index = homepage.sectionOrder.indexOf(name); return index < 0 ? 20 : index + 1 }
  const activeLabel = navItems.find(item => item.path === activePath)?.label || 'Home'
  const openBooking = (service: ServiceRecord) => {
    setBookingService(service)
    setBookingError('')
    if (pocketbase?.authStore.isValid && (pocketbase.authStore.model as { role?: string } | null)?.role === 'customer') setShowBooking(true)
    else { setAuthMode('register'); setAuthError(''); setShowAuth(true) }
  }
  const submitAuth = async (event: FormEvent) => {
    event.preventDefault()
    setAuthBusy(true); setAuthError('')
    try {
      if (!pocketbase) throw new Error('Customer account service is not connected yet.')
      const authResult = authMode === 'register'
        ? await registerCustomerWithEmail(authEmail, authPassword)
        : await loginWithPassword(authEmail, authPassword)
      if (authResult.record?.role !== 'customer') {
        pocketbase.authStore.clear()
        throw new Error('Please use a Customer account to book a service.')
      }
      setShowAuth(false)
      setShowBooking(true)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to sign in. Please try again.')
    } finally { setAuthBusy(false) }
  }
  const submitBooking = async (event: FormEvent) => {
    event.preventDefault()
    if (!bookingService) return
    setBookingBusy(true); setBookingError(''); setBookingSuccess('')
    try {
      await saveCustomerContact(bookingName, bookingPhone)
      const result = await createCustomerBooking({
        serviceId: bookingService.serviceId || bookingService.id,
        scheduledAt: bookingDateTime,
        address: bookingAddress,
        city: bookingCity,
        state: bookingState,
        pincode: bookingPincode,
        customerIssue: bookingIssue,
      })
      setBookingSuccess('Booking request submitted. Booking ID: ' + result.bookingCode)
      setShowBooking(false)
      navigate('/customer/bookings')
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Booking could not be submitted. Please try again.')
    } finally { setBookingBusy(false) }
  }

  return <div className="customer-portal">
    <header className="cp-header">
      <a className="cp-brand" href="/customer" onClick={event => { event.preventDefault(); navigate('/customer') }}><span className="cp-brand-mark"><Wrench size={21}/></span><span>Fix<span>Karo</span><small>Your Home, Our Care</small></span></a>
      <div className="cp-header-right"><span><ShieldCheck size={15}/> Trusted home services</span><a href="/" onClick={event => { event.preventDefault(); window.location.href = '/' }}>Main website <ArrowRight size={15}/></a></div>
    </header>
    <div className="cp-layout">
      <aside className="cp-sidebar">
        <div className="cp-side-title">CUSTOMER PORTAL</div>
        {navItems.map(item => <button key={item.path} className={activePath === item.path ? 'active' : ''} onClick={() => navigate(item.path)}><item.icon size={18}/>{item.label}<ChevronRight size={15}/></button>)}
        <div className="cp-help"><b>Need help?</b><span>FixKaro support is here for you.</span><span>Contact details will be published here soon.</span></div>
      </aside>
      <main className="cp-main" style={{'--cp-accent':homepage.primaryColor,'--cp-page-bg':homepage.backgroundColor} as CSSProperties}>
        <div className="cp-breadcrumb">FIXKARO <span>/</span> CUSTOMER <span>/</span> {activeLabel.toUpperCase()}</div>
        {homepage.showHero && <section style={{order:sectionOrder('hero')}} className={'cp-welcome cp-template-'+homepage.template}>
          <div><span className="cp-eyebrow">{homepage.heroEyebrow}</span><h1>{homepage.heroTitle}</h1><p>{homepage.heroSubtitle}</p></div>
          <div className="cp-welcome-art"><Home size={48}/><span>Care starts here</span></div>
        </section>}
        {banners.length > 0 && <section style={{order:sectionOrder('banners')}} className="cp-banner-grid">{banners.map(banner => <a className="cp-promo-banner" key={banner.id} href={banner.targetPath || '/customer/services'} onClick={event => {event.preventDefault();navigate(banner.targetPath || '/customer/services')}}><img src={pocketbase?.files.getURL(banner,banner.image)} alt={banner.title}/><span>{banner.title}</span></a>)}</section>}
        {homepage.showTrustStrip && <div style={{order:sectionOrder('trust')}} className="cp-trust-strip"><span><ShieldCheck size={16}/> Verified service professionals</span><span><ClipboardList size={16}/> Clear service details</span><span><MapPin size={16}/> Local home support</span></div>}
        {homepage.showOffers && (homepage.offers || []).filter(offer => offer.isActive && (!offer.validUntil || offer.validUntil >= new Date().toISOString().slice(0,10))).length > 0 && <section style={{order:sectionOrder('offers')}} className="cp-offer-grid"><div className="cp-offer-heading"><span className="cp-eyebrow">OWNER PUBLISHED OFFERS</span><h2>Special offers for you</h2></div>{homepage.offers.filter(offer => offer.isActive && (!offer.validUntil || offer.validUntil >= new Date().toISOString().slice(0,10))).map((offer,index)=><article className="cp-offer-card" key={offer.code+index}><span className="cp-offer-discount">{offer.discount}</span><div><b>{offer.title}</b><p>{offer.description}</p>{offer.code && <small>Use code: <strong>{offer.code}</strong></small>}{offer.validUntil && <small>Valid until {offer.validUntil}</small>}</div></article>)}</section>}

        {(activePath === '/customer' || activePath === '/customer/services') && homepage.showServiceCatalogue ? <section style={{order:sectionOrder('services')}} className="cp-services">
          <div className="cp-section-heading"><div><span className="cp-eyebrow">OUR SERVICE CATALOGUE</span><h2>{activePath === '/customer' ? 'Available services' : 'Explore all services'}</h2><p>Photos, service details and prices are shown from the live FixKaro catalogue.</p></div><label className="cp-search"><Search size={17}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search services"/></label></div>
          {!loading && services.length > 0 && <div className="cp-categories">{categories.map(name => <button key={name} className={category === name ? 'selected' : ''} onClick={() => setCategory(name)}>{name}</button>)}</div>}
          {loading ? <div className="cp-empty"><span className="cp-loader"/><b>Loading services…</b><p>FixKaro catalogue se latest services aa rahi hain.</p></div>
            : error ? <div className="cp-empty"><Wrench size={30}/><b>Catalogue unavailable</b><p>{error}</p><button onClick={() => window.location.reload()}>Try again</button></div>
            : visibleServices.length ? <div className="cp-service-grid">{visibleServices.map(service => {
              const imageUrl = serviceImageUrl(service, servicePhotos)
              return <article className="cp-service-card" key={service.id}>
                <div className="cp-service-image">{imageUrl ? <img src={imageUrl} alt={service.name} loading="lazy"/> : <div className="cp-no-image"><Wrench size={30}/><span>Service photo not added</span></div>}<span className="cp-category-tag">{categoryName(service) || 'Home service'}</span></div>
                <div className="cp-service-content"><h3>{service.name}</h3><p>{service.description || 'Professional home service from FixKaro.'}</p><div className="cp-service-bottom"><div><small>Starting price</small><b>{formatPrice(servicePricePaise(service))}</b></div><button onClick={() => openBooking(service)} aria-label={'Book '+service.name}><ArrowRight size={18}/></button></div></div>
              </article>
            })}</div> : <div className="cp-empty"><span className="cp-empty-icon"><Wrench size={30}/></span><b>{services.length === 0 ? 'Abhi koi service available nahi hai' : 'No matching services found'}</b><p>{services.length === 0 ? 'Jab Owner ya authorised Employee service add karke active karega, woh yahan photo, details aur price ke saath automatically dikhne lagegi.' : 'Search ya category filter badal kar dekhein.'}</p>{services.length > 0 && <button onClick={() => { setSearch(''); setCategory('All services') }}>Clear filters</button>}</div>}
        </section> : activePath !== '/customer' && activePath !== '/customer/services' ? <CustomerAccountPages page={activePath === '/customer/bookings' ? 'bookings' : activePath === '/customer/addresses' ? 'addresses' : 'profile'} onNotice={setBookingSuccess} /> : null}
        {homepage.showHowItWorks && (activePath === '/customer' || activePath === '/customer/services') && <section style={{order:sectionOrder('how-it-works')}} className="cp-how"><div><span className="cp-eyebrow">SIMPLE PROCESS</span><h2>How FixKaro works</h2></div><div className="cp-how-grid"><article><b>01</b><strong>Choose a service</strong><p>Browse the services published by FixKaro.</p></article><article><b>02</b><strong>Book your visit</strong><p>Select your address and a convenient time.</p></article><article><b>03</b><strong>Get it fixed</strong><p>Track the job and confirm completion securely.</p></article></div></section>}
        {bookingSuccess && <div className="cp-success-message" role="status">{bookingSuccess}</div>}
      <footer className="cp-footer">© {new Date().getFullYear()} FixKaro · Your Home, Our Care</footer>
      {showAuth && <div className="cp-modal-backdrop" role="presentation"><section className="cp-modal" role="dialog" aria-modal="true" aria-labelledby="cp-auth-title">
        <button className="cp-modal-close" type="button" onClick={() => setShowAuth(false)} aria-label="Close"><X size={20}/></button>
        <span className="cp-modal-icon"><LockKeyhole size={24}/></span><span className="cp-eyebrow">FIXKARO CUSTOMER ACCOUNT</span>
        <h2 id="cp-auth-title">{authMode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
        <p>Services dekhne ke liye login zaroori nahi. Booking continue karne ke liye account banayein ya login karein.</p>
        <form onSubmit={submitAuth} className="cp-form">
          <label>Email address<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com"/></label>
          <label>Password<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} autoComplete={authMode==='register'?'new-password':'current-password'} minLength={8} required placeholder="At least 8 characters"/></label>
          {authError && <div className="cp-form-error" role="alert">{authError}</div>}
          <button className="cp-primary-button" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'register' ? 'Register and continue' : 'Login and continue'}</button>
        </form>
        <button className="cp-text-button" type="button" onClick={()=>{setAuthMode(authMode==='register'?'login':'register');setAuthError('')}}>{authMode==='register'?'Already registered? Login':'New customer? Create account'}</button>
        <small className="cp-modal-note">Registration uses email and password only. Mobile number is requested in the booking form.</small>
      </section></div>}
      {showBooking && <div className="cp-modal-backdrop" role="presentation"><section className="cp-modal cp-booking-modal" role="dialog" aria-modal="true" aria-labelledby="cp-booking-title">
        <button className="cp-modal-close" type="button" onClick={()=>setShowBooking(false)} aria-label="Close"><X size={20}/></button>
        <span className="cp-eyebrow">BOOK YOUR SERVICE</span><h2 id="cp-booking-title">{bookingService?.name || 'Service booking'}</h2>
        <p>Ab apna contact aur service location bharein. Mechanic ko booking assign hone par ye details dikhengi.</p>
        <form className="cp-form" onSubmit={submitBooking}>
          <label><UserRound size={15}/> Full name<input value={bookingName} onChange={e=>setBookingName(e.target.value)} required autoComplete="name" placeholder="Your full name"/></label>
          <label><Phone size={15}/> Mobile number<input type="tel" value={bookingPhone} onChange={e=>setBookingPhone(e.target.value)} required autoComplete="tel" inputMode="tel" placeholder="10-digit mobile number"/></label>
          <label><MapPin size={15}/> Full address<input value={bookingAddress} onChange={e=>setBookingAddress(e.target.value)} required autoComplete="street-address" placeholder="House / flat, street, area"/></label>
          <div className="cp-form-row"><label>City<input value={bookingCity} onChange={e=>setBookingCity(e.target.value)} required/></label><label>State<input value={bookingState} onChange={e=>setBookingState(e.target.value)} required/></label></div>
          <label>PIN code<input value={bookingPincode} onChange={e=>setBookingPincode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6-digit PIN code"/></label>
          <label>Preferred date and time<input type="datetime-local" value={bookingDateTime} onChange={e=>setBookingDateTime(e.target.value)} required min={new Date(Date.now()+60000).toISOString().slice(0,16)}/></label>
          <label>Problem details (optional)<textarea value={bookingIssue} onChange={e=>setBookingIssue(e.target.value)} rows={3} placeholder="Tell us what needs to be repaired"/></label>
          {bookingError && <div className="cp-form-error" role="alert">{bookingError}</div>}
          <button className="cp-primary-button" disabled={bookingBusy}>{bookingBusy?'Submitting…':'Confirm booking request'}</button>
        </form>
      </section></div>}
      </main>
    </div>
  </div>
}
