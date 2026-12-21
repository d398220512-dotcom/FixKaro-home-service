import { useState } from 'react'
import Dashboard from './Dashboard'
import CustomerDashboard from './CustomerDashboard'
import MechanicDashboard from './MechanicDashboard'
import { pocketbase } from './lib/pocketbase'
import PublicPolicies from './PublicPolicies'
import { serviceCatalog } from './data/serviceCatalog'
import {
  ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, ChevronDown,
  Clock3, MapPin, Menu, Phone, ShieldCheck, Star, Wrench, X,
  Home, UserRound, BriefcaseBusiness, LayoutDashboard
} from 'lucide-react'

const services = serviceCatalog.map(service => ({...service, price: `₹${service.startingPrice}`}))

const portalInfo = [
  { id: 'customer', title: 'Customer Portal', desc: 'Book services, track visits and manage your home service requests.', icon: UserRound },
  { id: 'mechanic', title: 'Mechanic Portal', desc: 'View assigned jobs, update work status and manage earnings.', icon: Wrench },
  { id: 'owner', title: 'Owner Dashboard', desc: 'Manage services, pricing, bookings, mechanics and business settings.', icon: LayoutDashboard },
  { id: 'employee', title: 'Employee Dashboard', desc: 'Role-based tools for operations, support, finance and marketing.', icon: BriefcaseBusiness },
]

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedService, setSelectedService] = useState('')
  const [city, setCity] = useState('Hyderabad')
  const initialPath = window.location.pathname.replace(/\/$/, '')
  const initialPortal = initialPath === '/mechanic' ? 'mechanic' : 'customer'
  const [portal, setPortal] = useState(initialPortal)
  const [showPortal, setShowPortal] = useState(initialPath === '' || initialPath === '/customer' || initialPath === '/mechanic')
  const [showPolicies, setShowPolicies] = useState(false)
  const [authenticatedRole, setAuthenticatedRole] = useState<'customer' | 'mechanic' | null>(null)

  const startBooking = (service = '') => {
    setSelectedService(service)
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' })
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
          <a href="#portals" onClick={() => setMenuOpen(false)}>Portals</a>
        </nav>
        <div className="header-actions"><a className="phone-link" href="tel:+910000000000"><Phone size={16} /> Help</a><button className="btn btn-outline btn-small" onClick={() => { setPortal('customer'); setShowPortal(true) }}>Customer Login</button><button className="btn btn-outline btn-small" onClick={() => { setPortal('mechanic'); setShowPortal(true) }}>Mechanic Login</button><button className="btn btn-primary btn-small" onClick={() => startBooking()}>Book a service <ArrowRight size={16} /></button></div>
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
            <label className="select-wrap"><Wrench size={18} /><select value={selectedService} onChange={e => setSelectedService(e.target.value)}><option value="">Select a service</option>{services.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}</select><ChevronDown size={16} /></label>
            <label className="select-wrap"><MapPin size={18} /><select value={city} onChange={e => setCity(e.target.value)}><option>Hyderabad</option><option>Bengaluru</option><option>Chennai</option><option>Mumbai</option><option>Delhi NCR</option><option>Pune</option></select><ChevronDown size={16} /></label>
            <button className="btn btn-dark" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>Find services <ArrowRight size={17} /></button>
          </div>
        </section>

        <section className="section services-section" id="services">
          <div className="section-heading"><div><span className="eyebrow">OUR SERVICES</span><h2>Care for every corner<br />of your home.</h2></div><p>From quick fixes to essential maintenance, find the right professional for the job.</p></div>
          <div className="service-grid">{services.map(({ name, detail, price, icon: Icon }) => <button className="service-card" key={name} onClick={() => startBooking(name)}><span className="service-icon"><Icon size={25} /></span><span className="service-name">{name}</span><span className="service-detail">{detail}</span><span className="service-bottom"><span>Starting at <b>{price}</b></span><span className="circle-arrow"><ArrowRight size={16} /></span></span></button>)}</div>
          <p className="price-note">*Displayed prices are illustrative starting prices for the demo and can be edited from the Owner Dashboard in the next development phase.</p>
        </section>

        <section className="how-section" id="how"><div className="section"><div className="section-heading"><div><span className="eyebrow">SIMPLE PROCESS</span><h2>Help is just a few<br />steps away.</h2></div><p>A clear, convenient journey from choosing a service to getting the work done.</p></div><div className="steps-grid"><div className="step"><span>01</span><CalendarDays /><h3>Choose a service</h3><p>Find the service your home needs and share a few details.</p></div><div className="step"><span>02</span><UserRound /><h3>Get connected</h3><p>Connect with a service professional for your request.</p></div><div className="step"><span>03</span><CheckCircle2 /><h3>Get it done</h3><p>Track the job journey and review the service experience.</p></div></div></div></section>

        <section className="section why-section" id="why"><div className="why-panel"><div><span className="eyebrow">THE FIXKARO PROMISE</span><h2>Good service starts<br />with peace of mind.</h2><p>We are building a home-service experience focused on clarity, convenience and care at every step.</p><button className="btn btn-primary" onClick={() => startBooking()}>Get started <ArrowRight size={17} /></button></div><div className="promise-list"><div><ShieldCheck /><span><b>Trust-focused experience</b><small>Clear service details and job updates.</small></span></div><div><Clock3 /><span><b>Convenience that fits your day</b><small>A simple journey designed around you.</small></span></div><div><BadgeCheck /><span><b>Transparent service journey</b><small>Know what to expect at each step.</small></span></div></div></div></section>

        <section className="section portals-section" id="portals"><div className="section-heading"><div><span className="eyebrow">ONE PLATFORM, FOUR PORTALS</span><h2>Every role has<br />its own workspace.</h2></div><p>Separate experiences for customers, mechanics, owners and employees.</p></div><div className="portal-grid">{portalInfo.map(({ id, title, desc, icon: Icon }) => <button className="portal-card" key={id} onClick={() => { setPortal(id); setShowPortal(true) }}><span className="portal-icon"><Icon /></span><h3>{title}</h3><p>{desc}</p><span className="portal-link">Explore preview <ArrowRight size={16} /></span></button>)}</div></section>

        <section className="final-cta"><div><span className="eyebrow">YOUR HOME, OUR CARE</span><h2>Let's make home care<br />feel effortless.</h2><p>Start with the service you need today.</p><button className="btn btn-light" onClick={() => startBooking()}>Find a service <ArrowRight size={17} /></button></div><div className="cta-stamp"><Home size={42} /><span>FIXKARO</span><small>CARE STARTS HERE</small></div></section>
      </main>

      <footer className="footer"><a className="brand" href="#home"><span className="brand-mark"><Wrench size={20} /></span><span>Fix<span>Karo</span><small>Your Home, Our Care</small></span></a><p>Making home services simpler, one visit at a time.</p><button className="text-link" onClick={() => setShowPolicies(true)}>Policies & Legal Information</button><span>© {new Date().getFullYear()} FixKaro. All rights reserved.</span></footer>

      {authenticatedRole === 'customer' ? <CustomerDashboard onClose={() => { pocketbase?.authStore.clear(); setAuthenticatedRole(null) }} /> : authenticatedRole === 'mechanic' ? <MechanicDashboard onClose={() => { pocketbase?.authStore.clear(); setAuthenticatedRole(null) }} /> : showPortal && <div className="dash-backdrop"><Dashboard role={portal as 'customer'|'mechanic'|'owner'|'employee'} onClose={() => setShowPortal(false)} onAuthenticated={(role) => { setShowPortal(false); setAuthenticatedRole(role) }} /></div>}
      {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
    </div>
  )
}

export default App