import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronRight, Clock3, FileCheck2, IndianRupee, KeyRound, Search, ShoppingCart, Star, WalletCards, X } from 'lucide-react'
import CatalogPhoto from './CatalogPhoto'
import Qty from './Qty'
import type { Lang } from './homeText'
import { cartItems, cartTotal, useCart } from './services/cart'
import type { Catalog, CatalogCategory, CatalogService, Rating } from './services/catalog'
import './ServicePage.css'

const text = {
  en: { add: 'Add', back: 'Back', cart: 'Cart', search: 'Search in', details: 'View details', close: 'Close', included: 'Included', excluded: 'Not included', more: 'More services', start: 'Starts at', new: 'New service', how: 'How it works', why: 'Why book with FixKaro', reasons: [['Price before the work', 'Every service shows its price and what it covers.'], ['Checked partners', 'FixKaro checks documents before approving a partner.'], ['PIN at your door', 'Work starts only after you share your PIN.'], ['Pay after the work', 'UPI or cash, once the job is finished.']], other: 'Explore other services', view: 'View cart', item: 'service', items: 'services', none: 'No service found. Try another word.', ratings: 'ratings', min: 'min', hr: 'hr', day: 'day', days: 'days',
    steps: ['Add services and choose a date and time.', 'You see the partner\'s name and number once assigned.', 'Share the PIN when the partner reaches your home.', 'Pay by UPI or cash after the work is done.'], note: 'The price covers the work listed here. Parts and material cost extra, and only with your approval.' },
  hi: { add: 'जोड़ें', back: 'वापस', cart: 'कार्ट', search: 'यहाँ खोजें:', details: 'पूरी जानकारी', close: 'बंद करें', included: 'इसमें शामिल है', excluded: 'इसमें शामिल नहीं', more: 'और सर्विस', start: 'शुरू', new: 'नई सर्विस', how: 'कैसे काम करता है', why: 'FixKaro से क्यों बुक करें', reasons: [['काम से पहले दाम', 'हर सर्विस का दाम और उसमें क्या शामिल है, पहले से लिखा है।'], ['जांचे हुए पार्टनर', 'पार्टनर को मंज़ूरी से पहले FixKaro उनके कागज़ देखता है।'], ['दरवाज़े पर PIN', 'आपके PIN बताने के बाद ही काम शुरू होता है।'], ['काम के बाद पेमेंट', 'काम पूरा होने पर UPI या कैश।']], other: 'दूसरी सर्विस देखें', view: 'कार्ट देखें', item: 'सर्विस', items: 'सर्विस', none: 'कोई सर्विस नहीं मिली। दूसरा शब्द लिखें।', ratings: 'रेटिंग', min: 'मिनट', hr: 'घंटे', day: 'दिन', days: 'दिन',
    steps: ['सर्विस जोड़ें, फिर तारीख और समय चुनें।', 'पार्टनर तय होते ही उनका नाम और नंबर दिखेगा।', 'पार्टनर के घर पहुंचने पर उन्हें PIN बताएं।', 'काम पूरा होने के बाद UPI या कैश से पेमेंट करें।'], note: 'दाम यहाँ लिखे काम का है। पार्ट्स और सामान का पैसा अलग है, और आपकी मंज़ूरी से ही लगेगा।' },
}
type Words = typeof text.en
const reasonIcons = [IndianRupee, FileCheck2, KeyRound, WalletCards]
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
const lines = (value: string) => value.split('\n').map(l => l.trim()).filter(Boolean)
const duration = (m: number, t: Words) => m >= 1440 ? `${Math.round(m / 1440)} ${m >= 2880 ? t.days : t.day}` : m >= 60 ? `${Math.floor(m / 60)} ${t.hr}${m % 60 ? ` ${m % 60} ${t.min}` : ''}` : `${m} ${t.min}`

function Facts({ service: s, t }: { service: CatalogService; t: Words }) {
  if (!s.rating && !s.minutes) return null
  return <p className="sv-facts">{s.rating && <Stars rating={s.rating} />}{s.minutes > 0 && <span><Clock3 size={17} /> {duration(s.minutes, t)}</span>}</p>
}
const Stars = ({ rating: r, words = '' }: { rating: Rating; words?: string }) => <span className="sv-star"><Star size={17} /> {r.average.toFixed(1)} ({r.count}{words && ' ' + words})</span>

function Details({ category, service: s, t, onClose }: { category: string; service: CatalogService; t: Words; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal() }, [])
  const yes = lines(s.includes), no = lines(s.excludes)
  return <dialog ref={box} className="sv-sheet" aria-labelledby="sv-sheet-title" onClose={onClose} onClick={e => { if (e.target === box.current) box.current?.close() }}>
    <div><button type="button" className="sv-x" aria-label={t.close} onClick={() => box.current?.close()}><X size={22} /></button><CatalogPhoto src={s.photo} category={category} />
      <div className="sv-sheet-body"><h2 id="sv-sheet-title">{s.name}</h2><Facts service={s} t={t} />
        {yes.length > 0 && <><h3>{t.included}</h3><ul className="sv-yes">{yes.map(l => <li key={l}><Check size={19} /> {l}</li>)}</ul></>}
        {no.length > 0 && <><h3>{t.excluded}</h3><ul className="sv-no">{no.map(l => <li key={l}><X size={19} /> {l}</li>)}</ul></>}
        <h3>{t.how}</h3><ol>{t.steps.map(l => <li key={l}>{l}</li>)}</ol><p className="sv-note">{t.note}</p></div>
      <footer><strong>{rupees(s.price)}</strong><Qty category={category} service={s.name} add={t.add} /></footer></div>
  </dialog>
}

export default function ServicePage({ catalog, category: c, lang, service, onBack, onCategory, onCart }: { catalog: Catalog; category: CatalogCategory; lang: Lang; service: string; onBack: () => void; onCategory: (name: string) => void; onCart: () => void }) {
  const t = text[lang], cart = useCart()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(service)
  const [active, setActive] = useState(0)
  const page = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => { setOpen(service); setQuery('') }, [c.name, service])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [c.name])

  const sections = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean), found = new Map<string, CatalogService[]>()
    for (const s of c.services) if (words.every(w => (s.name + ' ' + s.section + ' ' + s.includes).toLowerCase().includes(w))) found.set(s.section, [...(found.get(s.section) ?? []), s])
    const all = [...found].filter(([name]) => name), rest = found.get('')
    return rest ? [...all, ['', rest] as [string, CatalogService[]]] : all
  }, [c, query])
  const titleOf = (name: string) => name || (sections.length > 1 ? t.more : c.name)

  // Marks the tab of the section on screen.
  useEffect(() => {
    const spy = () => {
      const all = [...page.current?.querySelectorAll<HTMLElement>('.sv-section') ?? []]
      let now = 0
      all.forEach((s, i) => { if (s.getBoundingClientRect().top < 230) now = i })
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      setActive(end ? Math.max(0, all.length - 1) : now)
    }
    spy(); window.addEventListener('scroll', spy, { passive: true })
    return () => window.removeEventListener('scroll', spy)
  }, [sections])
  useEffect(() => { const bar = tabs.current, tab = bar?.children[active] as HTMLElement | undefined; if (bar && tab) bar.scrollTo({ left: tab.offsetLeft - bar.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' }) }, [active])

  const items = cartItems(cart, catalog), count = items.reduce((n, i) => n + i.qty, 0), shown = c.services.find(s => s.name === open)
  return <div className={'sv' + (count ? ' sv-has-cart' : '')} ref={page} lang={lang}>
    <header className="sv-head"><button type="button" onClick={onBack} aria-label={t.back}><ArrowLeft size={23} /></button><b>{c.name}</b><button type="button" onClick={onCart} aria-label={`${t.cart}: ${count}`}><ShoppingCart size={22} />{count > 0 && <i>{count}</i>}</button></header>
    <div className="sv-hero"><div><CatalogPhoto src={c.hero} category={c.name} first preview={c.photo} /><div className="sv-hero-text"><h1>{c.name}</h1>{c.rating && <Stars rating={c.rating} words={t.ratings} />}</div></div></div>
    <div className="sv-wrap"><label className="sv-search"><Search size={20} /><input type="search" aria-label={`${t.search} ${c.name}`} placeholder={`${t.search} ${c.name}`} value={query} onChange={e => setQuery(e.target.value)} /></label></div>
    {sections.length > 1 && <nav className="sv-tabs" aria-label={c.name}><div ref={tabs}>{sections.map(([name, list], i) => <button type="button" key={name} className={i === active ? 'active' : ''} aria-current={i === active ? 'true' : undefined} onClick={() => page.current?.querySelectorAll('.sv-section')[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><CatalogPhoto src={list[0].sectionPhoto} category={c.name} small /><span>{titleOf(name)}</span></button>)}</div></nav>}
    <main className="sv-wrap">
      {!sections.length && <p className="sv-none">{t.none}</p>}
      {sections.map(([name, list]) => <section className="sv-section" key={name}><CatalogPhoto src={list[0].sectionPhoto} category={c.name} /><h2>{titleOf(name)}</h2>
        {list.map(s => <article key={s.id}><div><h3>{s.name}</h3><Facts service={s} t={t} /><strong>{rupees(s.price)}</strong>
          {s.includes && <ul>{lines(s.includes).slice(0, 3).map(l => <li key={l}>{l}</li>)}</ul>}<button type="button" className="sv-more" aria-label={`${t.details}: ${s.name}`} onClick={() => setOpen(s.name)}>{t.details} <ChevronRight size={18} /></button></div>
          <div className="sv-side"><CatalogPhoto src={s.photo} category={c.name} small /><Qty category={c.name} service={s.name} add={t.add} /></div></article>)}</section>)}
      <section className="sv-why"><h2>{t.why}</h2><ul>{t.reasons.map(([title, line], i) => { const Icon = reasonIcons[i]; return <li key={title}><Icon size={26} strokeWidth={1.6} /><h3>{title}</h3><p>{line}</p></li> })}</ul></section>
      <section className="sv-how"><h2>{t.how}</h2><ol>{t.steps.map(l => <li key={l}>{l}</li>)}</ol><p className="sv-note">{t.note}</p></section>
      <section className="sv-other"><h2>{t.other}</h2><div>{catalog.categories.filter(x => x.name !== c.name).map(x => <button type="button" key={x.id} onClick={() => onCategory(x.name)}><CatalogPhoto src={x.photo} category={x.name} small /><span>{x.name} <ArrowRight size={18} /></span></button>)}</div></section>
    </main>
    {count > 0 && <div className="sv-bar"><div className="sv-wrap"><span><b>{rupees(cartTotal(items))}</b>{count} {count > 1 ? t.items : t.item}</span><button type="button" onClick={onCart}>{t.view} <ArrowRight size={19} /></button></div></div>}
    {shown && <Details key={shown.id} category={c.name} service={shown} t={t} onClose={() => setOpen('')} />}
  </div>
}
