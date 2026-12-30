import { useState } from 'react'
import PublicPolicies from './PublicPolicies'
import MechanicPortal from './MechanicPortal'
import CustomerPortal from './CustomerPortal'
import CustomerBookService from './CustomerBookService'
import { useEffect } from 'react'
import { pocketbase } from './lib/pocketbase'
import { loadApprovedPrices, type PersistedPrice } from './services/pricing'
import { serviceCatalog } from './data/serviceCatalog'
import {
  ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, ChevronDown,
  Clock3, MapPin, Menu, Phone, ShieldCheck, Star, Wrench, X,
  Home, UserRound
} from 'lucide-react'

type PublicService = { id:string; serviceId?:string; name:string; description?:string; category?:string | {id?:string;name?:string}; photo?:string; image?:string; image_url?:string; file?:string; url?:string; isActive?:boolean; startingPricePaise?:number; price?:number; sortOrder?:number; expand?:{category?:{id?:string;name?:string}}; priceLabel?:string } & Record<string, any>
type PublicMedia = { id:string; title:string; mediaType:string; image:string; isActive:boolean }
type PublicCategory = { id:string; name:string; categoryId?:string; description?:string; photo?:string; sortOrder?:number; isActive?:boolean }


function PublicApp() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedService, setSelectedService] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [city, setCity] = useState('Hyderabad')
  const [showPolicies, setShowPolicies] = useState(false)
  const [services, setServices] = useState<PublicService[]>([])
  const [catalogCategories, setCatalogCategories] = useState<PublicCategory[]>([])
  const [servicePhotos, setServicePhotos] = useState<PublicMedia[]>([])
  const [servicesLoading, setServicesLoading] = useState(true)
  const [servicesError, setServicesError] = useState('')

  useEffect(() => {
    let active = true
    async function loadServices() {
      try {
        if (!pocketbase) throw new Error('Service catalogue abhi PocketBase se connect nahi hai.')
        // The public catalogue must not disappear when the optional price API or media collection is unavailable.
        const rows = await pocketbase.collection('services').getFullList<PublicService>({ sort: 'name', expand: 'category' })
        if (!active) return
        const [approvedResult, mediaResult, categoriesResult] = await Promise.allSettled([
          loadApprovedPrices(),
          pocketbase.collection('website_media').getFullList<PublicMedia>({ sort: '-created' }),
          pocketbase.collection('service_categories').getFullList<PublicCategory>({ sort: 'sortOrder,name' }),
        ])
        if (!active) return
        const approvedPrices = approvedResult.status === 'fulfilled' ? approvedResult.value as PersistedPrice[] : []
        const media = mediaResult.status === 'fulfilled' ? mediaResult.value.filter(item => item.isActive === true) : []
        const categoryRows = categoriesResult.status === 'fulfilled' ? categoriesResult.value.filter(item => item.isActive !== false) : []
        setCatalogCategories(categoryRows)
        const publishedRows = rows.filter(service => service.isActive !== false && !['draft','inactive','archived','pending'].includes(String(service.status || '').toLowerCase()))
        const liveRows = publishedRows.map(service => {
          const price = approvedPrices.filter(item => item.serviceId === (service.serviceId || service.id) && item.status === 'approved' && item.source === 'catalog' && !item.mechanic && item.effectiveAt && Date.parse(item.effectiveAt) <= Date.now()).sort((a,b) => Date.parse(b.effectiveAt || '') - Date.parse(a.effectiveAt || ''))[0]
          const directPrice = typeof service.price === 'number' ? service.price * 100 : typeof service.startingPricePaise === 'number' ? service.startingPricePaise : undefined
          return { ...service, priceLabel: price ? '₹' + (price.amountPaise / 100).toLocaleString('en-IN') : directPrice ? '₹' + (directPrice / 100).toLocaleString('en-IN') : 'Price not published' }
        })
        setServices(liveRows)
        setServicePhotos(media)
        if (approvedResult.status === 'rejected') console.warn('FixKaro approved-price API unavailable; catalogue services still shown.', approvedResult.reason)
        if (mediaResult.status === 'rejected') console.warn('FixKaro website_media unavailable; catalogue services will show without uploaded photos.', mediaResult.reason)
        if (categoriesResult.status === 'rejected') console.warn('FixKaro categories collection unavailable; using category names stored on services.', categoriesResult.reason)
      } catch (error) {
        if (active) setServicesError(error instanceof Error ? error.message : 'Services load nahi ho paayi.')
      } finally {
        if (active) setServicesLoading(false)
      }
    }
    void loadServices()
    return () => { active = false }
  }, [])

  const startBooking = (service?: PublicService | string) => {
    const serviceId = typeof service === 'string' ? '' : service ? (service.serviceId || service.id) : ''
    const serviceName = typeof service === 'string' ? service : service?.name || ''
    const params = new URLSearchParams()
    if (serviceId) params.set('serviceId', serviceId)
    if (serviceName) params.set('service', serviceName)
    window.location.href = '/book-service' + (params.toString() ? '?' + params.toString() : '')
  }
  const categoryLabel = (service: PublicService) => {
    const value = service.category
    const expandedName = service.expand?.category?.name
    const raw = (expandedName?.trim() || (typeof value === 'string'
      ? catalogCategories.find(item => item.id === value)?.name?.trim() || value
      : value?.name?.trim() || catalogCategories.find(item => item.id === value?.id)?.name?.trim() || 'Other services'))
    const key = raw.toLocaleLowerCase('en-IN').replace(/[^a-z0-9]+/g, ' ').trim()
    // Collapse legacy/alternate PocketBase category labels into one customer-facing card.
    if (/\b(ac|air conditioner|air conditioning)\b/.test(key)) return 'AC Repair & Service'
    if (/\b(ro|water purifier|water filter)\b/.test(key)) return 'RO & Water Purifier'
    if (/washing machine|washer/.test(key)) return 'Washing Machine'
    if (/refrigerator|fridge/.test(key)) return 'Refrigerator Repair'
    if (/home cleaning|cleaning|deep clean/.test(key)) return 'Home Cleaning'
    if (/plumb/.test(key)) return 'Plumbing'
    if (/electric/.test(key)) return 'Electrician'
    if (/carpent/.test(key)) return 'Carpenter'
    if (/paint/.test(key)) return 'Painting'
    return raw.replace(/\s+/g, ' ').trim()
  }
  const categoryPhoto = (category: string, rows: PublicService[]) => {
    const categoryRecord = catalogCategories.find(item => normalizeCategory(item.name) === normalizeCategory(category))
    if (categoryRecord?.photo && pocketbase) return pocketbase.files.getURL(categoryRecord, categoryRecord.photo)
    const media = servicePhotos.find(item => item.mediaType === 'category' && item.title.trim().toLowerCase() === category.trim().toLowerCase())
    if (media && pocketbase) return pocketbase.files.getURL(media, media.image)
    // Use a category-specific fallback before service uploads: one broken
    // service image must not leave the whole category card without a photo.
    const name = category.toLowerCase()
    if (name.includes('ac')) return 'https://www.aerocooljaipur.in/technician.png'
    if (name.includes('refrigerator')) return 'https://new-super-cool-sales-service-bopal.odoo.com/web/image/707-08f9a1c8/WhatsApp%20Image%202026-02-20%20at%202.59.42%20PM.webp'
    if (name.includes('washing')) return 'https://egiteknik.com/assets/images/teknisi-asia-2.png'
    if (name.includes('electric')) return 'https://images.squarespace-cdn.com/content/v1/68b4a8ac9f50c3175b2b4594/7c3a260b-8431-4801-8e98-a045f04d9d2a/light%2Bswitch%2Binstallation'
    if (name.includes('plumb')) return 'https://tranquilidadencasa.com/_next/image?q=75&url=%2Fimages%2Fjobs%2Ffontaneria-1.webp&w=3840'
    if (name.includes('ro') || name.includes('water purifier')) return 'https://unclejoyrepairteam.in/img/ro-water-purifier-complete-service.webp'
    if (name.includes('carpent')) return 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=900&q=85'
    if (name.includes('paint')) return 'https://www.prodestravaux.com/public/assets/uploads/peinture-salon.jpg'
    if (name.includes('clean')) return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85'
    if (name.includes('carpent')) return 'https://keydoorframerepair.com/photo/keydoorframerepair-com/interior-door-repair-lg-936d1d-7.jpg'
    if (name.includes('other home repairs')) return 'https://multiserwis.pro/assets/img/home-repair-human-service.png'
    const firstServicePhoto = rows.map(imageFor).find(Boolean)
    if (firstServicePhoto) return firstServicePhoto
    return 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85'
  }
  const normalizeCategory = (value: string) => value.normalize('NFKC').replace(/\\s+/g, ' ').trim().toLocaleLowerCase('en-IN')
  const categoryEntries = (() => {
    const grouped = new Map<string, { name: string; services: PublicService[] }>()
    // Show the complete standard category set once, then append any extra Owner-managed categories.
    for (const item of serviceCatalog) {
      const name = item.name.trim()
      const key = normalizeCategory(categoryLabel({id:'',name,category:name}))
      if (key && !grouped.has(key)) grouped.set(key, { name: item.name, services: [] })
    }
    for (const item of catalogCategories) {
      const name = categoryLabel({id:'',name:item.name,category:item.name}).trim()
      const key = normalizeCategory(name)
      if (key && !grouped.has(key)) grouped.set(key, { name, services: [] })
    }
    for (const service of services) {
      const name = categoryLabel(service).trim()
      const key = normalizeCategory(name)
      if (!key) continue
      const entry = grouped.get(key) || { name, services: [] as PublicService[] }
      entry.services.push(service)
      grouped.set(key, entry)
    }
    return Array.from(grouped.values()).sort((a,b) => a.name.localeCompare(b.name))
  })()
  const selectedServices = services.filter(service => normalizeCategory(categoryLabel(service)) === normalizeCategory(selectedCategory))

  const imageFor = (service: PublicService) => {
    const name = service.name.trim().toLowerCase()
    const category = categoryLabel(service).trim().toLowerCase()
    const media = servicePhotos.find(item => item.mediaType === 'service' && item.title.trim().toLowerCase() === name) || servicePhotos.find(item => item.mediaType === 'category' && item.title.trim().toLowerCase() === category)
    if (media && pocketbase) return pocketbase.files.getURL(media, media.image)
    if (pocketbase && service.file) return pocketbase.files.getURL(service, service.file)
    return service.image_url || service.url || service.image || service.photo || ''
  }

  return (
    <div className="site-shell">
      <div className="top-strip"><span><ShieldCheck size={14} /> Trusted home services, made simple</span><span>Serving Hyderabad · Expanding across India</span></div>
      <header className="header">
        <a className="brand" href="#home" aria-label="FixKaro home"><span className="brand-mark"><Wrench size={22} /></span><span>Fix<span>Karo</span><small>Your Home, Our Care</small></span></a>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <a href="#services" onClick={() => setMenuOpen(false)}>Services</a>
          <a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#why" onClick={() => setMenuOpen(false)}>Why FixKaro</a>
        </nav>
        <div className="header-actions"><a className="partner-join-card" href="/mechanic/login" aria-label="Join as a Service Partner"><img src="https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=120&h=120&q=85" alt="Service Partner professional" /><span><strong>Service Partner</strong><small>Join our team</small></span><ArrowRight size={16} /></a><a className="phone-link" href="tel:+910000000000"><Phone size={16} /> Help</a><button className="btn btn-primary btn-small" onClick={() => startBooking()}>Book a service <ArrowRight size={16} /></button></div>
        <button className="menu-toggle" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> HOME SERVICES, DONE RIGHT</div>
            <h1>Your home deserves<br /><em>the best care.</em></h1>
            <p className="hero-lead">Reliable professionals for repairs, maintenance and everyday home needs. Book with confidence, right from your phone.</p>
            <div className="hero-actions"><button className="btn btn-primary" onClick={() => startBooking()}>Explore services <ArrowRight size={18} /></button><a className="text-link" href="#how">How FixKaro works <ArrowRight size={16} /></a></div>
            <div className="hero-proof"><div className="avatar-stack"><i>F</i><i>K</i><i>+</i></div><div><strong>Care you can count on</strong><small>Transparent service experience</small></div><div className="proof-rating"><Star size={15} fill="currentColor" /> 4.8 <small>service promise</small></div></div>
          </div>
          <div className="hero-art">
            <div className="hero-image"><img src="https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=1100&q=85" alt="Professional technician working on a home repair" /></div>
            <div className="floating-card float-top"><span className="float-icon"><BadgeCheck size={19} /></span><div><strong>Professional care</strong><small>Service-first experience</small></div></div>
            <div className="floating-card float-bottom"><span className="float-icon orange"><CalendarDays size={19} /></span><div><strong>Easy booking</strong><small>Choose a service to get started</small></div></div>
            <div className="hero-orbit" />
          </div>
        </section>

        <section className="booking-band" id="booking">
          <div><span className="booking-kicker">GET STARTED</span><h2>What does your home need?</h2><p>Choose a service and your city to begin.</p></div>
          <div className="booking-controls">
            <label className="select-wrap"><Wrench size={18} /><select value={selectedService} onChange={e => setSelectedService(e.target.value)}><option value="">Select a service</option>{services.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select><ChevronDown size={16} /></label>
            <label className="select-wrap"><MapPin size={18} /><select value={city} onChange={e => setCity(e.target.value)}><option>Hyderabad</option><option>Bengaluru</option><option>Chennai</option><option>Mumbai</option><option>Delhi NCR</option><option>Pune</option></select><ChevronDown size={16} /></label>
            <button className="btn btn-dark" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>Find services <ArrowRight size={17} /></button>
          </div>
        </section>

        <section className="section services-section" id="services">
          <div className="section-heading"><div><span className="eyebrow">OUR SERVICES</span><h2>Care for every corner<br />of your home.</h2></div><p>From quick fixes to essential maintenance, find the right professional for the job.</p></div>
          {servicesLoading ? <p>Loading published services…</p> : servicesError ? <p role="alert">{servicesError}</p> : services.length === 0 ? <p>No services are currently published. Owner/Employee active karega to yahan dikhegi.</p> : !selectedCategory ? <div className="service-category-grid" aria-label="Published service categories">{categoryEntries.map(({name:category,services:rows}) => <button type="button" className="service-category-card" key={normalizeCategory(category)} onClick={() => setSelectedCategory(category)}><img src={categoryPhoto(category, rows)} alt={category} loading="lazy" /><span className="service-category-overlay"><strong>{category}</strong><small>{rows.length} services · View all <ArrowRight size={14}/></small></span></button>)}</div> : <><div className="selected-category-heading"><div><span className="eyebrow">SERVICE CATEGORY</span><h3>{selectedCategory}</h3><p>{selectedServices.length} available services</p></div><button type="button" className="service-category-back" onClick={() => setSelectedCategory('')}>← All categories</button></div><div className="service-grid">{selectedServices.map(service => { const photo = imageFor(service); return <button className="service-card" key={service.id} onClick={() => startBooking(service)}><span className="service-icon">{photo ? <img src={photo} alt={service.name} loading="lazy" /> : <Wrench size={25} />}</span><span className="service-name">{service.name}</span><span className="service-detail">{service.description || selectedCategory}</span><span className="service-bottom"><span>{service.priceLabel === 'Price not published' ? 'Price not published' : <>Starting at <b>{service.priceLabel}</b></>}</span><span className="circle-arrow"><ArrowRight size={16} /></span></span></button>})}</div></>}
        </section>

        <section className="how-section" id="how"><div className="section"><div className="section-heading"><div><span className="eyebrow">SIMPLE PROCESS</span><h2>Help is just a few<br />steps away.</h2></div><p>A clear, convenient journey from choosing a service to getting the work done.</p></div><div className="steps-grid"><div className="step"><span>01</span><CalendarDays /><h3>Choose a service</h3><p>Find the service your home needs and share a few details.</p></div><div className="step"><span>02</span><UserRound /><h3>Get connected</h3><p>Connect with a service professional for your request.</p></div><div className="step"><span>03</span><CheckCircle2 /><h3>Get it done</h3><p>Track the job journey and review the service experience.</p></div></div></div></section>

        <section className="section why-section" id="why"><div className="why-panel"><div><span className="eyebrow">THE FIXKARO PROMISE</span><h2>Good service starts<br />with peace of mind.</h2><p>We are building a home-service experience focused on clarity, convenience and care at every step.</p><button className="btn btn-primary" onClick={() => startBooking()}>Get started <ArrowRight size={17} /></button></div><div className="promise-list"><div><ShieldCheck /><span><b>Trust-focused experience</b><small>Clear service details and job updates.</small></span></div><div><Clock3 /><span><b>Convenience that fits your day</b><small>A simple journey designed around you.</small></span></div><div><BadgeCheck /><span><b>Transparent service journey</b><small>Know what to expect at each step.</small></span></div></div></div></section>

        <section className="final-cta"><div><span className="eyebrow">YOUR HOME, OUR CARE</span><h2>Let's make home care<br />feel effortless.</h2><p>Start with the service you need today.</p><button className="btn btn-light" onClick={() => startBooking()}>Find a service <ArrowRight size={17} /></button></div><div className="cta-stamp"><Home size={42} /><span>FIXKARO</span><small>CARE STARTS HERE</small></div></section>
      </main>

      <footer className="footer"><a className="brand" href="#home"><span className="brand-mark"><Wrench size={20} /></span><span>Fix<span>Karo</span><small>Your Home, Our Care</small></span></a><p>Making home services simpler, one visit at a time.</p><a className="text-link" href="/mechanic/login">Join as a Service Partner</a><button className="text-link" onClick={() => setShowPolicies(true)}>Policies & Legal Information</button><span>© {new Date().getFullYear()} FixKaro. All rights reserved.</span></footer>

      {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
    </div>
  )
}

export default function App() { const path = window.location.pathname; if (path.startsWith('/mechanic') || path.startsWith('/service-partner')) return <MechanicPortal />; if (path === '/customer' || path.startsWith('/customer/')) return <CustomerPortal />; if (path === '/book-service' || path.startsWith('/book-service/')) return <CustomerBookService />; return <PublicApp /> }