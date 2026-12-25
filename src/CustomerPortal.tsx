import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ArrowRight, CalendarDays, ChevronRight, CircleUserRound, ClipboardList, Home, MapPin, Search, ShieldCheck, Wrench } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from './lib/pocketbase'
import { defaultHomepageConfig, loadPublicHomepageContent, type HomepageConfig } from './services/homepageContent'
import './CustomerPortal.css'

type ServiceRecord = RecordModel & {
  category: string
  serviceId: string
  name: string
  description?: string
  sortOrder?: number
  isActive: boolean
  photo?: string
  startingPricePaise?: number
  expand?: { category?: RecordModel & { name?: string } }
}

const navItems = [
  { label: 'Home', path: '/customer', icon: Home },
  { label: 'Services', path: '/customer/services', icon: Wrench },
  { label: 'My Bookings', path: '/customer/bookings', icon: CalendarDays },
  { label: 'Addresses', path: '/customer/addresses', icon: MapPin },
  { label: 'My Profile', path: '/customer/profile', icon: CircleUserRound },
]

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

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    let alive = true
    loadPublicHomepageContent().then(value => { if (alive && value) setHomepage(value) }).catch(() => {})
    if (pocketbase) pocketbase.collection('website_media').getFullList({ filter: 'isActive = true && mediaType = "banner"', sort: 'sortOrder,-created' }).then(items => { if (alive) setBanners(items as Array<RecordModel & {title:string;mediaType:string;image:string;sortOrder:number;targetPath?:string}>) }).catch(() => {})
    if (!pocketbase) {
      setError('Service catalogue is not connected yet. Please try again later.')
      setLoading(false)
      return
    }
    pocketbase.collection('services').getFullList<ServiceRecord>({
      filter: 'isActive = true',
      sort: 'sortOrder,name',
      expand: 'category',
    }).then(records => {
      if (alive) setServices(records.filter(record => record.isActive))
    }).catch(() => {
      if (alive) setError('Services abhi load nahi ho pa rahi hain. Please refresh karke dobara try karein.')
    }).finally(() => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const categories = useMemo(() => {
    const names = services.map(item => item.expand?.category?.name).filter((name): name is string => Boolean(name))
    return ['All services', ...Array.from(new Set(names))]
  }, [services])
  const visibleServices = useMemo(() => services.filter(item => {
    const matchesCategory = category === 'All services' || item.expand?.category?.name === category
    const text = (item.name + ' ' + (item.description || '') + ' ' + (item.expand?.category?.name || '')).toLowerCase()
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

  return <div className="customer-portal">
    <header className="cp-header">
      <a className="cp-brand" href="/customer" onClick={event => { event.preventDefault(); navigate('/customer') }}><span className="cp-brand-mark"><Wrench size={21}/></span><span>Fix<span>Karo</span><small>Your Home, Our Care</small></span></a>
      <div className="cp-header-right"><span><ShieldCheck size={15}/> Trusted home services</span><a href="/" onClick={event => { event.preventDefault(); window.location.href = '/' }}>Main website <ArrowRight size={15}/></a></div>
    </header>
    <div className="cp-layout">
      <aside className="cp-sidebar">
        <div className="cp-side-title">CUSTOMER PORTAL</div>
        {navItems.map(item => <button key={item.path} className={activePath === item.path ? 'active' : ''} onClick={() => navigate(item.path)}><item.icon size={18}/>{item.label}<ChevronRight size={15}/></button>)}
        <div className="cp-help"><b>Need help?</b><span>FixKaro support is here for you.</span><a href="tel:+910000000000">Contact support</a></div>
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
              const imageUrl = service.photo && pocketbase ? pocketbase.files.getURL(service, service.photo) : ''
              return <article className="cp-service-card" key={service.id}>
                <div className="cp-service-image">{imageUrl ? <img src={imageUrl} alt={service.name} loading="lazy"/> : <div className="cp-no-image"><Wrench size={30}/><span>Service photo not added</span></div>}<span className="cp-category-tag">{service.expand?.category?.name || 'Home service'}</span></div>
                <div className="cp-service-content"><h3>{service.name}</h3><p>{service.description || 'Professional home service from FixKaro.'}</p><div className="cp-service-bottom"><div><small>Starting price</small><b>{formatPrice(service.startingPricePaise)}</b></div><button onClick={() => navigate('/customer/bookings')} aria-label={'Book '+service.name}><ArrowRight size={18}/></button></div></div>
              </article>
            })}</div> : <div className="cp-empty"><span className="cp-empty-icon"><Wrench size={30}/></span><b>{services.length === 0 ? 'Abhi koi service available nahi hai' : 'No matching services found'}</b><p>{services.length === 0 ? 'Jab Owner ya authorised Employee service add karke active karega, woh yahan photo, details aur price ke saath automatically dikhne lagegi.' : 'Search ya category filter badal kar dekhein.'}</p>{services.length > 0 && <button onClick={() => { setSearch(''); setCategory('All services') }}>Clear filters</button>}</div>}
        </section> : activePath !== '/customer' && activePath !== '/customer/services' ? <section className="cp-empty cp-page-empty"><span className="cp-empty-icon">{activePath === '/customer/bookings' ? <CalendarDays size={30}/> : activePath === '/customer/addresses' ? <MapPin size={30}/> : <CircleUserRound size={30}/>}</span><b>{activeLabel}</b><p>{activePath === '/customer/bookings' ? 'Aapki bookings yahan dikhengi. Booking feature ko customer sign-in ke saath connect karna agla step hai.' : activePath === '/customer/addresses' ? 'Aapke saved addresses yahan dikhengi jab address-book feature connect hoga.' : 'Aapki profile details customer sign-in ke baad yahan dikhengi.'}</p></section> : null}
        {homepage.showHowItWorks && (activePath === '/customer' || activePath === '/customer/services') && <section style={{order:sectionOrder('how-it-works')}} className="cp-how"><div><span className="cp-eyebrow">SIMPLE PROCESS</span><h2>How FixKaro works</h2></div><div className="cp-how-grid"><article><b>01</b><strong>Choose a service</strong><p>Browse the services published by FixKaro.</p></article><article><b>02</b><strong>Book your visit</strong><p>Select your address and a convenient time.</p></article><article><b>03</b><strong>Get it fixed</strong><p>Track the job and confirm completion securely.</p></article></div></section>}
        <footer className="cp-footer">© {new Date().getFullYear()} FixKaro · Your Home, Our Care</footer>
      </main>
    </div>
  </div>
}
