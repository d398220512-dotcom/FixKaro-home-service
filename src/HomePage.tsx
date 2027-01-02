import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BadgeCheck, Bell, CalendarDays, CheckCircle2, Clock3, Headphones, IndianRupee, MapPin, Menu, MessageCircle, Search, ShieldCheck, ShoppingCart, UserRound, UserRoundPlus } from 'lucide-react'
import heroPhoto from './assets/home/hero.webp'
import Banners from './Banners'
import CatalogPhoto from './CatalogPhoto'
import CustomerDashboard from './CustomerDashboard'
import Dashboard from './Dashboard'
import Logo from './Logo'
import PublicPolicies from './PublicPolicies'
import ServicePage from './ServicePage'
import { useCart } from './services/cart'
import { homeText, type Lang } from './homeText'
import { useCatalog, type CatalogCategory } from './services/catalog'
import { isCustomerSignedIn, signOutCustomer } from './services/customerAuth'
import { showPhone, useHome, whatsappLink } from './services/home'
import './dashboards.css'
import './HomePage.css'

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const slugInPath = () => /^\/service\/([^/]+)/.exec(window.location.pathname)?.[1] ?? ''
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
const savedLang = (): Lang => { try { return localStorage.getItem('fixkaro-lang') === 'hi' ? 'hi' : 'en' } catch { return 'en' } }
/** The first service of every section, so a row shows the whole range of a category. */
const sample = (c: CatalogCategory) => { const seen = new Set<string>(), first = c.services.filter(s => !seen.has(s.section) && seen.add(s.section)); return [...first, ...c.services.filter(s => !first.includes(s))].slice(0, 12) }
const benefitIcons = [ShieldCheck, IndianRupee, Clock3, Headphones, BadgeCheck]
const stepIcons = [CalendarDays, UserRound, CheckCircle2]

export default function HomePage() {
  const { catalog, loading } = useCatalog()
  const { home } = useHome()
  const [lang, setLang] = useState<Lang>(savedLang)
  const t = homeText[lang]
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [slug, setSlug] = useState(slugInPath)
  const [service, setService] = useState('')
  const cartCount = useCart().reduce((n, l) => n + l.qty, 0)
  const [all, setAll] = useState(false)
  const [menu, setMenu] = useState(false)
  const [screen, setScreen] = useState<'' | 'login' | 'dashboard'>('')
  const [startTab, setStartTab] = useState<'home' | 'book' | 'bookings'>('home')
  const [showPolicies, setShowPolicies] = useState(false)
  const searchBox = useRef<HTMLInputElement>(null)
  const signedIn = isCustomerSignedIn()
  const cityNow = home.cities.includes(city) ? city : home.cities[0]

  // Signed-in customers go straight to their dashboard; everyone else signs in first.
  const open = (tab: 'home' | 'book' | 'bookings' = 'home') => { setStartTab(tab); setMenu(false); setScreen(isCustomerSignedIn() ? 'dashboard' : 'login') }
  const close = () => { setScreen(''); if (window.location.pathname.startsWith('/customer')) window.history.replaceState(null, '', '/') }
  useEffect(() => { if (window.location.pathname.startsWith('/customer')) open() }, [])
  const speak = (next: Lang) => { setLang(next); try { localStorage.setItem('fixkaro-lang', next) } catch { /* the choice just lasts for this visit */ } }

  const category = catalog.categories.find(c => slugOf(c.name) === slug)
  const scrollTo = (id: string) => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  // Every category has its own address, so the phone's back button and shared links work.
  const show = (name: string, wanted = '') => { const next = slugOf(name); if (slugInPath() !== next) window.history.pushState({ fromSite: true }, '', '/service/' + next); setSlug(next); setService(wanted); setMenu(false); setQuery(''); setScreen('') }
  const leave = () => { if (window.history.state?.fromSite) window.history.back(); else { window.history.replaceState(null, '', '/'); setSlug('') } }
  useEffect(() => { const back = () => { setSlug(slugInPath()); setService('') }; window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back) }, [])
  const title = category?.name
  useEffect(() => { document.title = title ? `${title} | FixKaro` : 'FixKaro — Your Home, Our Care' }, [title])
  const matches = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return catalog.categories.flatMap(c => c.services.map(s => ({ ...s, category: c.name }))).filter(s => { const text = (s.name + ' ' + s.category).toLowerCase(); return words.every(w => text.includes(w)) }).slice(0, 7)
  }, [catalog, query])
  const points = home.points.length ? home.points : t.points

  return <>{slug && category && !loading ? <ServicePage catalog={catalog} category={category} lang={lang} service={service} onBack={leave} onCategory={name => show(name)} onCart={() => open('book')} />
  : slug && loading ? <p className="h-wait" role="status">…</p>
  : <div className="home" lang={lang}>
    <header className="h-head">
      <div className="h-wrap h-row1"><a href="/" aria-label="FixKaro"><Logo tagline /></a>
        <label className="h-city"><MapPin size={19} /><span className="sr">{t.city}</span>{home.cities.length > 1 ? <select value={cityNow} onChange={e => setCity(e.target.value)}>{home.cities.map(c => <option key={c}>{c}</option>)}</select> : <b>{cityNow}</b>}</label>
        <form className="h-search" role="search" onSubmit={e => { e.preventDefault(); if (matches[0]) show(matches[0].category, matches[0].name); else searchBox.current?.focus() }}>
          <Search size={20} /><input ref={searchBox} type="search" aria-label={t.search} placeholder={t.search} value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" /><button aria-label={t.search}><Search size={21} /></button>
          {query.trim() && <ul className="h-results">{matches.map(s => <li key={s.id}><button type="button" onClick={() => show(s.category, s.name)}><span><b>{s.name}</b><small>{s.category}</small></span><strong>{rupees(s.price)}</strong></button></li>)}{!matches.length && <li className="h-none">{t.none}</li>}</ul>}
        </form>
        <div className="h-lang" role="group" aria-label="Language"><button aria-pressed={lang === 'en'} onClick={() => speak('en')}>En</button><button aria-pressed={lang === 'hi'} lang="hi" onClick={() => speak('hi')}>हिन्दी</button></div>
        <button className="h-bell" aria-label={t.updates} title={t.updates} onClick={() => open('bookings')}><Bell size={22} /></button>
        <button className="h-bell" aria-label={`Cart: ${cartCount}`} title="Cart" onClick={() => open('book')}><ShoppingCart size={22} />{cartCount > 0 && <i>{cartCount}</i>}</button>
        <button className="h-login" onClick={() => open()}><UserRound size={20} /> <span>{signedIn ? t.bookings : t.login}</span></button></div>
      <div className="h-row2"><div className="h-wrap"><div className="h-menu"><button className="h-all" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={19} /> {t.all}</button>{menu && <ul>{catalog.categories.map(c => <li key={c.id}><button onClick={() => show(c.name)}>{c.name}</button></li>)}</ul>}</div>
        <nav aria-label="Main"><a className="active" href="/" aria-current="page">{t.home}</a><a href="#how">{t.how}</a><a href="/partner">{t.partner}</a><a href={whatsappLink(home.whatsapp, t.businessMessage)} target="_blank" rel="noreferrer">{t.business}</a></nav>
        <a className="h-wa" href={whatsappLink(home.whatsapp, t.supportMessage)} target="_blank" rel="noreferrer"><span><MessageCircle size={21} /></span><span><small>{t.support}</small><b>{showPhone(home.whatsapp)}</b></span></a></div></div>
    </header>

    <main>
      <section className="h-hero"><img className={home.photo ? 'custom' : ''} src={home.photo || heroPhoto} alt="" />
        <div className="h-wrap"><h1>{home.titleTop || t.titleTop}<em>{home.titleAccent || t.titleAccent}</em></h1><ul>{points.map(p => <li key={p}><CheckCircle2 size={24} /> {p}</li>)}</ul>
          <div className="h-cta"><button className="h-book" onClick={() => scrollTo('services')}><CalendarDays size={28} /> {t.book} <ArrowRight size={20} /></button><a className="h-join" href="/partner"><UserRoundPlus size={32} /><span>{t.partnerTop}<b>{t.partnerBottom}</b></span></a></div></div></section>
      <div className="h-wrap"><ul className="h-benefits">{t.benefits.map((b, i) => { const Icon = benefitIcons[i]; return <li key={b}><Icon size={34} strokeWidth={1.7} /><span>{b}</span></li> })}</ul></div>

      {catalog.banners.length > 0 && <section className="h-wrap h-banners"><Banners banners={catalog.banners} onOpen={t => show(t.category, t.service)} /></section>}

      <section className="h-wrap h-services" id="services"><div className="h-title"><div><h2>{t.our} <em>{t.services}</em></h2><p>{t.range}</p></div><button onClick={() => setAll(!all)}>{all ? t.viewLess : t.viewAll} <ArrowRight size={17} /></button></div>
        <div className="h-slider"><div className={all ? 'h-cards h-cards-all' : 'h-cards'}>{catalog.categories.map(c => <button key={c.id} className="h-card" onClick={() => show(c.name)}><CatalogPhoto src={c.photo} category={c.name} /><b>{c.name}</b>{!loading && <small>{c.services.length} {t.count}</small>}<span>{lang === 'hi' ? `${rupees(Math.min(...c.services.map(s => s.price)))} से ${t.from}` : `${t.from} ${rupees(Math.min(...c.services.map(s => s.price)))}`}<ArrowRight size={18} /></span></button>)}</div></div>
      </section>

      {!loading && catalog.categories.map(c => <section className="h-wrap h-row" key={c.id} aria-label={c.name}>
        <div className="h-row-head"><h2>{c.name}</h2><button onClick={() => show(c.name)} aria-label={`${t.seeAll}: ${c.name}`}>{t.seeAll} {c.services.length} <ArrowRight size={17} /></button></div>
        <div className="h-row-list">{sample(c).map(s => <button key={s.id} className="h-svc" onClick={() => show(c.name, s.name)}><CatalogPhoto src={s.photo} category={c.name} /><span>{s.name}</span><strong>{rupees(s.price)}</strong></button>)}</div>
      </section>)}

      <section className="h-wrap" id="how"><div className="h-how"><h2>{t.works}</h2><ol>{t.steps.map(([title, text], i) => { const Icon = stepIcons[i]; return <li key={title}><Icon size={42} strokeWidth={1.6} /><span><b>{i + 1}. {title}</b>{text}</span></li> })}</ol></div></section>
    </main>

    <footer className="h-foot"><div className="h-wrap"><Logo /><a href="mailto:support@fixkaro.store">support@fixkaro.store</a><a href="/partner">{t.mechanic}</a><button onClick={() => setShowPolicies(true)}>{t.policies}</button><small>© {new Date().getFullYear()} FixKaro</small></div></footer>
  </div>}
    {showPolicies && <PublicPolicies onClose={() => setShowPolicies(false)} />}
    {screen === 'login' && <div className="h-modal"><Dashboard role="customer" onClose={close} onCustomerSignedIn={() => setScreen('dashboard')} /></div>}
    {screen === 'dashboard' && <CustomerDashboard onOpen={(name, wanted) => show(name, wanted)} initialTab={startTab} initialCity={cityNow} onClose={close} onSignOut={() => { signOutCustomer(); close() }} />}
  </>
}
