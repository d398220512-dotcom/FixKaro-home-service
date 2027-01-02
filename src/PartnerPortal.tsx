import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { BriefcaseBusiness, Clock3, IndianRupee, LogOut, MapPin, Phone, RotateCcw, ShieldCheck } from 'lucide-react'
import BookedItems from './BookedItems'
import Logo from './Logo'
import { routeLink } from './services/geo'
import { requestPasswordReset } from './services/auth'
import { useCatalog } from './services/catalog'
import PartnerMoney from './PartnerMoney'
import QrCode from './QrCode'
import ShowPassword from './ShowPassword'
import { loadPaymentInfo, rupees, upiLink, type PayMethod, type PaymentInfo } from './services/money'
import PlaceFields from './PlaceFields'
import { parsePlace, townText, type Place } from './services/places'
import { authErrorMessage, normalizePhone } from './services/customerAuth'
import { showPhone, useHome, whatsappLink } from './services/home'
import { createPartnerAccount, isPartnerSignedIn, loadJobs, loadMyApplication, loginPartner, partnerError, saveApplication, signOutPartner, updateJob, type JobAction, type PartnerJob, type PartnerRecord } from './services/partner'
import './dashboards.css'
import './HomePage.css'
import './PartnerPortal.css'

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const statusText: Record<string, string> = { assigned: 'Nayi job', accepted: 'Accept ki', on_the_way: 'Raste mein', arrived: 'Pahunch gaye', work_started: 'Kaam chalu', completed: 'Poori', cancelled: 'Cancelled' }
const nextStep: Record<string, { action: JobAction; label: string }> = { assigned: { action: 'accept', label: 'Accept karein' }, accepted: { action: 'travel', label: 'Raste mein hoon' }, on_the_way: { action: 'arrive', label: 'Customer ke ghar pahunch gaya' }, arrived: { action: 'start', label: 'Kaam shuru karein' }, work_started: { action: 'complete', label: 'Kaam poora' } }

function Login({ onDone, flash }: { onDone: () => void; flash: (t: string) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const work = async (job: () => Promise<void>) => { setBusy(true); flash(''); try { await job() } catch (e) { flash(authErrorMessage(e, 'login')) } finally { setBusy(false) } }
  const submit = (e: FormEvent) => { e.preventDefault(); void work(async () => { await loginPartner(email, password); onDone() }) }
  const reset = () => { if (!email.trim()) { flash('Pehle apna email likhein.'); return } void work(async () => { await requestPasswordReset(email.trim().toLowerCase()); flash('Agar is email se account hai, to password badalne ka link bheja gaya hai. Spam folder bhi dekhein.') }) }
  return <form className="oc-form" onSubmit={submit}>
    <label>Email<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>Password<input type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
    <ShowPassword on={show} onChange={setShow} />
    <button className="d-primary" disabled={busy}>{busy ? 'Please wait…' : 'Login'}</button><button type="button" className="d-link" disabled={busy} onClick={reset}>Password bhool gaye?</button>
  </form>
}

function Application({ current, signedIn, onDone, flash }: { current: PartnerRecord | null; signedIn: boolean; onDone: () => void; flash: (t: string) => void }) {
  const { catalog } = useCatalog()
  const [name, setName] = useState(current?.fullName ?? '')
  const [phone, setPhone] = useState(current?.phone ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [place, setPlace] = useState<Place>(() => parsePlace(current?.city ?? ''))
  const [skills, setSkills] = useState<string[]>(current ? current.skills.split(', ').filter(Boolean) : [])
  const [years, setYears] = useState(current ? String(current.experienceYears) : '')
  const [kind, setKind] = useState<string>(current?.documentType ?? 'aadhaar')
  const [file, setFile] = useState<File | null>(null)
  const [agree, setAgree] = useState(Boolean(current))
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const options = [...new Set([...catalog.categories.map(c => c.name), ...skills])]
  const submit = async (e: FormEvent) => {
    e.preventDefault(); flash('')
    if (!skills.length) { flash('Kam se kam ek kaam chunein.'); return }
    if (!place.town.trim()) { flash('Gaon ya shehar ka naam likhein.'); return }
    if (!normalizePhone(phone)) { flash('Sahi mobile number likhein, jaise 98765 43210.'); return }
    setBusy(true)
    try {
      if (!signedIn && !isPartnerSignedIn()) { try { await createPartnerAccount(email, password, name) } catch (error) { flash(authErrorMessage(error, 'signup')); return } }
      await saveApplication(current?.id ?? null, { fullName: name, phone, city: townText(place) + ', ' + place.state, skills, experienceYears: Number(years), documentType: kind }, file)
      onDone()
    } catch (error) { flash(partnerError(error)) } finally { setBusy(false) }
  }
  return <form className="oc-form" onSubmit={submit}>
    <label>Poora naam<input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
    <label>Mobile number<input required type="tel" autoComplete="tel" placeholder="98765 43210" value={phone} onChange={e => setPhone(e.target.value)} /></label>
    {!signedIn && <><label>Email<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label><label>Naya password (kam se kam 8 characters)<input required type={show ? 'text' : 'password'} minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label><ShowPassword on={show} onChange={setShow} /></>}
    <PlaceFields value={place} onChange={setPlace} />
    <fieldset><legend>Aap kaunsa kaam karte hain?</legend><div className="pp-skills">{options.map(s => <label key={s}><input type="checkbox" checked={skills.includes(s)} onChange={e => setSkills(e.target.checked ? [...skills, s] : skills.filter(x => x !== s))} />{s}</label>)}</div></fieldset>
    <label>Kitne saal ka anubhav hai?<input required type="number" inputMode="numeric" min={0} max={60} step={1} value={years} onChange={e => setYears(e.target.value)} /></label>
    <label>Kaunsa document dena chahte hain?<select value={kind} onChange={e => setKind(e.target.value)}><option value="aadhaar">Aadhaar Card</option><option value="pan">PAN Card</option></select></label>
    <label>Document ki photo ya PDF<input type="file" required={!current} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
    <p>{kind === 'aadhaar' ? 'Aadhaar ke pehle 8 ank chhupi hui (masked) copy lagayein. ' : ''}{current ? 'Nayi photo na chunein to purani hi rahegi. ' : ''}Yeh document sirf FixKaro Owner jaanch ke liye dekhega.</p>
    {!current && <label className="pp-check"><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)} />Main apni pehchaan ki jaanch ke liye yeh jaankari dene ko sehmat hoon.</label>}
    <button className="d-primary" disabled={busy}>{busy ? 'Bhej rahe hain…' : current ? 'Theek karke dobara bhejein' : 'Partner request bhejein'}</button>
  </form>
}

function JobCard({ job: j, info, onAct }: { job: PartnerJob; info: PaymentInfo | null; onAct: (j: PartnerJob, a: JobAction, reason?: string, payment?: string, pin?: string) => Promise<void> }) {
  const [pin, setPin] = useState('')
  const [pay, setPay] = useState<PayMethod | ''>('')
  const [declining, setDeclining] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const step = nextStep[j.status]
  const run = async (action: JobAction, why = '', payment = '', code = '') => { setBusy(true); await onAct(j, action, why, payment, code); setPin(''); setBusy(false); setDeclining(false); setConfirming(false) }
  return <article className="slip"><div className="slip-main"><span className={'op-status op-' + (j.status === 'completed' || j.status === 'cancelled' ? j.status : j.status === 'assigned' ? 'requested' : 'assigned')}>{statusText[j.status] ?? j.status}</span><h3>{j.serviceId}</h3>
    <p className="pp-line"><Clock3 size={16} /> {when(j.scheduledAt)}</p><p className="pp-line"><MapPin size={16} /> {j.addressText || j.area}</p><BookedItems items={j.items} />{j.customerIssue && <p>Problem: {j.customerIssue}</p>}{!!j.rating && <p>Customer ki rating: <b>{j.rating} / 5</b>{j.review && ' · ' + j.review}</p>}
    {j.status === 'assigned' && <p>Poora pata aur customer ka number Accept ke baad dikhega.</p>}
    {j.contactPhone && <div className="d-row"><span className="pp-name">{j.contactName}</span><a href={'tel:' + j.contactPhone}><Phone size={16} /> Call</a><a href={routeLink(j.geo, j.addressText)} target="_blank" rel="noreferrer"><MapPin size={16} /> {j.geo ? 'Rasta dekhein' : 'Map'}</a></div>}
    {j.status === 'arrived' && <form className="op-form" onSubmit={e => { e.preventDefault(); void run('start', '', '', pin) }}><label>Customer se PIN poochkar likhein<input className="pin-box" required inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" title="4 ank ka PIN" maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="0000" /></label><p>PIN customer ke FixKaro account mein Bookings ke andar dikh raha hai.</p><button className="d-primary" disabled={busy || pin.length !== 4}>{busy ? 'Please wait…' : step.label}</button></form>}
    {step && j.status !== 'arrived' && !confirming && <div className="d-row"><button className="d-primary" disabled={busy} onClick={() => step.action === 'complete' ? setConfirming(true) : void run(step.action)}>{busy ? 'Please wait…' : step.label}</button>{j.status === 'assigned' && <button className="d-danger" disabled={busy} onClick={() => setDeclining(!declining)}>Nahi kar sakta</button>}</div>}
    {confirming && <form className="op-form" onSubmit={e => { e.preventDefault(); void run('complete', '', pay) }}><fieldset><legend>Customer ne {rupees(j.amountPaise)} kaise diye?</legend><div className="mo-pay">
      <label><input type="radio" required name={'pay-' + j.id} checked={pay === 'cash'} onChange={() => setPay('cash')} /><span>Cash mujhe mila{j.sharePaise !== undefined && <small>{rupees(j.sharePaise)} aapke. {rupees(j.amountPaise - j.sharePaise)} FixKaro ko dene honge.</small>}</span></label>
      {info?.upiId && <label><input type="radio" required name={'pay-' + j.id} checked={pay === 'upi'} onChange={() => setPay('upi')} /><span>Online diya (FixKaro ka scanner)<small>UPI ID: <span className="mo-id">{info.upiId}</span>{j.sharePaise !== undefined && <>. Owner ki jaanch ke baad {rupees(j.sharePaise)} aapke hisaab mein judenge.</>}</small></span></label>}
      {info && !info.upiId && <p>Online payment ka scanner abhi chalu nahi hai. FixKaro ne UPI ID nahi jodi hai.</p>}
    </div></fieldset>{pay === 'upi' && info && <div className="mo-scan"><QrCode text={upiLink(info, j.amountPaise, j.bookingCode)} label="Customer ke payment ka QR code" /><div><p><b>Customer ko FixKaro ka yeh QR dikhayein</b></p><p>Scan karte hi {rupees(j.amountPaise)} apne aap bhar jaayega. Payment hone ke baad hi neeche ka button dabayein.</p></div></div>}<p>Iske baad job band ho jaayegi.</p><div className="d-row"><button className="d-primary" disabled={busy}>Haan, kaam poora</button><button type="button" onClick={() => setConfirming(false)}>Abhi nahi</button></div></form>}
    {j.sharePaise !== undefined && j.status !== 'cancelled' && !confirming && <p>Aapka hissa: <b>{rupees(j.sharePaise)}</b>{j.status === 'completed' && (j.paymentStatus === 'paid' ? (j.paymentMethod === 'upi' ? ' · UPI mil gaya' : ' · Cash mila') : j.paymentStatus === 'pending' ? ' · UPI ki jaanch baaki' : ' · Payment darj hona baaki')}</p>}
    {declining && <form className="op-form" onSubmit={e => { e.preventDefault(); void run('decline', reason) }}><label>Karan likhein<input required maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label><button className="d-danger" disabled={busy}>Job wapas karein</button></form>}
  </div><div className="slip-stub"><span>{j.bookingCode}</span><b>₹{(j.amountPaise / 100).toLocaleString('en-IN')}</b></div></article>
}

function Jobs({ flash }: { flash: (t: string) => void }) {
  const [jobs, setJobs] = useState<PartnerJob[] | null>(null)
  const [tab, setTab] = useState<'new' | 'active' | 'done'>('new')
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  useEffect(() => { loadPaymentInfo().then(setInfo).catch(() => setInfo(null)) }, [])
  const load = useCallback(async () => { try { setJobs(await loadJobs()) } catch (e) { flash(partnerError(e)); setJobs(old => old ?? []) } }, [flash])
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 60000); return () => window.clearInterval(timer) }, [load])
  const group = (j: PartnerJob) => j.status === 'assigned' ? 'new' : j.status === 'completed' || j.status === 'cancelled' ? 'done' : 'active'
  const act = async (j: PartnerJob, action: JobAction, reason = '', payment = '', pin = '') => {
    try { await updateJob(j.id, action, reason, payment, pin); flash(action === 'decline' ? 'Job wapas kar di. Owner ko bata diya jaayega.' : action === 'complete' ? 'Bahut badhiya! Kaam poora darj ho gaya. Hisaab Kamai mein dekhein.' : action === 'arrive' ? 'Ab customer se PIN poochkar neeche likhein.' : action === 'start' ? 'PIN sahi hai. Kaam shuru karein.' : 'Status badal gaya.'); if (action === 'accept') setTab('active'); if (action === 'complete') setTab('done') } catch (e) { flash(partnerError(e)) }
    await load()
  }
  if (!jobs) return <p className="d-empty">Jobs load ho rahi hain…</p>
  const shown = jobs.filter(j => group(j) === tab)
  return <><div className="d-chips">{([['new', 'Nayi'], ['active', 'Chalu'], ['done', 'Purani']] as const).map(([key, label]) => <button key={key} className={tab === key ? 'active' : ''} aria-pressed={tab === key} onClick={() => setTab(key)}>{label} ({jobs.filter(j => group(j) === key).length})</button>)}<button onClick={() => void load()}><RotateCcw size={15} /> Refresh</button></div>
    <div>{shown.length ? shown.map(j => <JobCard key={j.id} job={j} info={info} onAct={act} />) : <p className="d-empty">{tab === 'new' ? 'Abhi koi nayi job nahi hai. Job aate hi aapko email milega.' : 'Yahan koi job nahi hai.'}</p>}</div></>
}

export default function PartnerPortal() {
  const { home } = useHome()
  const [signedIn, setSignedIn] = useState(isPartnerSignedIn())
  const [record, setRecord] = useState<PartnerRecord | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [mode, setMode] = useState<'join' | 'login'>(window.location.hash === '#login' ? 'login' : 'join')
  const [page, setPage] = useState<'jobs' | 'money'>('jobs')
  const [notice, setNotice] = useState('')
  const flash = useCallback((text: string) => { setNotice(text); if (text) window.scrollTo({ top: 0, behavior: 'smooth' }) }, [])
  const load = useCallback(async () => {
    const inNow = isPartnerSignedIn(); setSignedIn(inNow)
    if (!inNow) { setState('ready'); return }
    try { setRecord(await loadMyApplication()); setState('ready') } catch { setState('failed') }
  }, [])
  useEffect(() => { void load() }, [load])
  const logout = () => { signOutPartner(); setRecord(null); setPage('jobs'); setSignedIn(false); setMode('login'); setNotice('') }
  const sent = () => { setNotice(''); void load() }
  const help = <p className="pp-help">Madad chahiye? <a href={whatsappLink(home.whatsapp, 'Hello FixKaro, mujhe partner account mein madad chahiye.')} target="_blank" rel="noreferrer">WhatsApp karein: {showPhone(home.whatsapp)}</a></p>

  return <div className="dash dash-owner"><header className="d-top"><a className="d-brand" href="/" aria-label="FixKaro homepage"><Logo /></a>{signedIn && record?.status === 'approved' && <nav className="d-nav" aria-label="Partner">{([['jobs', 'Jobs', BriefcaseBusiness], ['money', 'Kamai', IndianRupee]] as const).map(([key, label, Icon]) => <button key={key} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} onClick={() => { setPage(key); setNotice('') }}><Icon size={20} /><span>{label}</span></button>)}</nav>}{signedIn ? <div className="d-row"><button onClick={logout}><LogOut size={16} /> Logout</button></div> : <span className="pp-tag">Service Partner</span>}</header>
    <main className={'d-main' + (signedIn && record?.status === 'approved' ? '' : ' pp-narrow')}>
      {notice && <div className="d-notice" role="status"><span>{notice}</span><button aria-label="Message band karein" onClick={() => setNotice('')}>×</button></div>}
      {state === 'loading' ? <p className="d-empty">Load ho raha hai…</p>
      : state === 'failed' ? <p className="d-empty">Partner ki jaankari load nahi hui. <button className="d-link" onClick={() => void load()}>Dobara try karein</button></p>
      : !signedIn ? <><div><h1>FixKaro ke saath kaam karein</h1><p>Form bharein, apna document lagayein. Jaanch ke baad aapko apne shehar ki jobs milengi.</p></div>
          <div className="d-chips"><button className={mode === 'join' ? 'active' : ''} aria-pressed={mode === 'join'} onClick={() => { setMode('join'); setNotice('') }}>Naya partner banein</button><button className={mode === 'login' ? 'active' : ''} aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setNotice('') }}>Partner login</button></div>
          {mode === 'join' ? <Application current={null} signedIn={false} onDone={sent} flash={flash} /> : <Login onDone={sent} flash={setNotice} />}{help}</>
      : !record ? <><div><h1>Apni request poori karein</h1><p>Aapka account ban gaya hai. Ab yeh jaankari bhejein.</p></div><Application current={null} signedIn onDone={sent} flash={flash} />{help}</>
      : record.status === 'pending' ? <><section className="pp-state"><ShieldCheck size={40} /><h1>Aapki request jaanch mein hai</h1><p>Namaste {record.fullName}. Aapki jaankari aur document mil gaye hain. Faisla hote hi aapko email aayega.</p></section>{help}</>
      : record.status === 'rejected' ? <><section className="pp-state"><h1>Request mein kuch theek karna hai</h1><p><b>Karan:</b> {record.reviewNote}</p></section><Application current={record} signedIn onDone={sent} flash={flash} />{help}</>
      : record.status === 'suspended' ? <><section className="pp-state"><h1>Aapka account abhi ruka hua hai</h1><p><b>Karan:</b> {record.reviewNote}</p></section>{help}</>
      : <><div><h1>Namaste, {record.fullName.split(' ')[0]}</h1><p>{record.skills}</p></div>{page === 'jobs' ? <Jobs flash={flash} /> : <PartnerMoney />}{help}</>}
    </main></div>
}
