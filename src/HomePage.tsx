import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarCheck, Mail, Search, UserRound } from 'lucide-react'
import Banners from './Banners'
import CatalogPhoto from './CatalogPhoto'
import CustomerDashboard from './CustomerDashboard'
import Dashboard from './Dashboard'
import PublicPolicies from './PublicPolicies'
import { useCatalog } from './services/catalog'
import { isCustomerSignedIn, signOutCustomer } from './services/customerAuth'
import './dashboards.css'
import './HomePage.css'

type Choice = { category: string; service: string }
const SUPPORT_EMAIL = 'support@fixkaro.store'
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')

export default function HomePage() {
  const { catalog } = useCatalog()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [choice, setChoice] = useState<Choice | null>(null)
  const [screen, setScreen] = useState<'' | 'login' | 'dashboard'>('')
  const [showPolicies, setShowPolicies] = useState(false)
  const signedIn = isCustomerSignedIn()

  // Signed-in customers go straight to their dashboard; everyone else signs in first.
  const open = (next: Choice | null = null) => { setChoice(next); setScreen(isCustomerSignedIn() ? 'dashboard' : 'login') }
  const close = () => { setScreen(''); if (window.location.pathname !== '/') window.history.replaceState(null, '', '/') }
  useEffect(() => { if (window.location.pathname.startsWith('/customer')) open() }, [])

  const category = catalog.categories.find(c => c.name === selected)
  const show = (name: string) => { setSelected(name); window.setTimeout(() => document.getElementById('service-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0) }
  const matches = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return catalog.categories.flatMap(c => c.services.map(s => ({ ...s, category: c.name }))).filter(s => { const text = (s.name + ' ' + s.category).toLowerCase(); return words.every(w => text.includes(w)) }).slice(0, 6)
  }, [catalog, query])

  return <><div className="home">
    <header className="h-top"><div className="h-wrap"><a className="h-brand" href="/">Fix<b>Karo</b></a>
      <nav className="h-nav" aria-label="Main"><a href="#services">Services</a><a href="#how">How it works</a></nav>
      <button className="h-login" onClick={() => open()}>{signedIn ? <CalendarCheck size={18} /> : <UserRound size={18} />}{signedIn ? 'My bookings' : 'Login'}</button></div></header>

    <main>
      <section className="h-hero"><div className="h-wrap">
        <div className="h-pitch"><h1>Something broken at home? We’ll fix it.</h1><p>AC, plumbing, electrical, cleaning and more in Hyderabad. See the starting price before you book.</p>
          <div className="h-search"><label htmlFor="h-query">What needs fixing?</label><div className="h-field"><Search size={20} /><input id="h-query" value={query} onChange={e => setQuery(e.target.value)} placeholder="AC gas, tap, fan, cleaning" autoComplete="off" /></div>
            {query.trim() && <ul className="h-results">{matches.map(s => <li key={s.id}><button onClick={() => open({ category: s.category, service: s.name })}><span><b>{s.name}</b><small>{s.category}</small></span><strong>{rupees(s.price)}</strong></button></li>)}{!matches.length && <li className="h-none">No service found. Try another word, or pick a category below.</li>}</ul>}</div></div>
        <div className="h-photo"><img src="https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=1000&q=80" alt="Technician repairing an electrical panel at home" /></div>
      </div></section>

      {catalog.banners.length > 0 && <section className="h-wrap h-banners"><Banners banners={catalog.banners} onOpen={open} /></section>}

      <section className="h-wrap h-block" id="services"><h2>Choose a service</h2>
        <div className="h-cats">{catalog.categories.map(c => <button key={c.id} className={'h-cat' + (c.name === selected ? ' active' : '')} aria-pressed={c.name === selected} onClick={() => show(c.name)}><CatalogPhoto src={c.photo} category={c.name} /><span><b>{c.name}</b><small>From {rupees(Math.min(...c.services.map(s => s.price)))}</small></span></button>)}</div>
        {category && <div className="h-list" id="service-list"><h3>{category.name}</h3><div className="h-services">{category.services.map(s => <button key={s.id} className="h-service" onClick={() => open({ category: category.name, service: s.name })}>{s.photo && <CatalogPhoto src={s.photo} category={category.name} />}<span><b>{s.name}</b><small>From {rupees(s.price)}</small></span><em>Book <ArrowRight size={16} /></em></button>)}</div></div>}
      </section>

      <section className="h-how" id="how"><div className="h-wrap"><div><h2>Every booking gets a job slip</h2><p>Follow it from your dashboard until the work is done.</p>
          <ol><li><b>Book</b>Pick a service, a time and your address.</li><li><b>Mechanic confirmed</b>Their name and phone number appear on your slip.</li><li><b>Work done</b>The price you booked at stays on the slip.</li></ol></div>
        <article className="slip" aria-label="Example job slip"><div className="slip-main"><h3>Tap / Mixer Repair</h3><p>Example booking</p><p className="slip-mechanic"><span>Mechanic: <b>Name and number here</b></span></p><ol className="slip-steps"><li className="done">Request mili</li><li className="done">Mechanic tay</li><li>Kaam poora</li></ol></div><div className="slip-stub"><span>FK-EXAMPLE</span><b>₹199</b></div></article></div></section>
    </main>

    <footer className="h-foot"><div className="h-wrap"><span className="h-brand">Fix<b>Karo</b></span><a href={'mailto:' + SUPPORT_EMAIL}><Mail size={16} /> {SUPPORT_EMAIL}</a><a href="/mechanic/login">Mechanic login</a><button onClick={() => setShowPolicies(true)}>Policies</button><small>© {new Date().getFullYear()} FixKaro</small></div></footer>

    </div>
    {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
    {screen === 'login' && <div className="h-modal"><Dashboard role="customer" onClose={close} onCustomerSignedIn={() => setScreen('dashboard')} /></div>}
    {screen === 'dashboard' && <CustomerDashboard initialChoice={choice} onClose={close} onSignOut={() => { signOutCustomer(); close() }} />}
  </>
}
