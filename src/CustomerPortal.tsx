import { useEffect, useState } from 'react'
import type { RecordModel } from 'pocketbase'
import { ArrowRight, CalendarDays, MapPin, RefreshCw, ShieldCheck, Wrench } from 'lucide-react'
import { pocketbase } from './lib/pocketbase'
import { requestCustomerOtp, verifyCustomerOtp } from './services/auth'
import { loadMyCustomerBookings, type BookingSummary } from './services/bookings'

type PublishedService = { id: string; name: string; category?: string; description?: string; startingPrice?: number; price?: number; isActive?: boolean }
const money = (paise:number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100)

export default function CustomerPortal() {
  const [services,setServices] = useState<PublishedService[]>([])
  const [bookings,setBookings] = useState<BookingSummary[]>([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [phone,setPhone] = useState('+91')
  const [otp,setOtp] = useState('')
  const [otpSent,setOtpSent] = useState(false)
  const [busy,setBusy] = useState(false)
  const [tab,setTab] = useState<'services'|'bookings'|'profile'>('services')
  const [selected,setSelected] = useState<PublishedService|null>(null)
  const [address,setAddress] = useState('')
  const [city,setCity] = useState('Hyderabad')
  const [pincode,setPincode] = useState('')
  const [slot,setSlot] = useState('')
  const [issue,setIssue] = useState('')
  const [notice,setNotice] = useState('')

  const signedIn = Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as {role?:string}|null)?.role==='customer')
  const refresh = async () => {
    setLoading(true); setError('')
    try {
      if (!pocketbase) throw new Error('Customer services are not connected yet. FixKaro support is configuring the secure backend.')
      const rows = await pocketbase.collection('services').getFullList<PublishedService>({filter:'isActive = true',sort:'name'})
      setServices(rows.filter(row=>row.isActive===true))
      if (signedIn) setBookings(await loadMyCustomerBookings())
    } catch (e) {
      setServices([])
      setError(e instanceof Error ? e.message : 'Published services could not be loaded.')
    } finally { setLoading(false) }
  }
  useEffect(()=>{void refresh()},[])

  const sendOtp = async () => {
    setBusy(true);setNotice('')
    try { await requestCustomerOtp(phone);setOtpSent(true);setNotice('OTP request submitted. Check your registered mobile.'); }
    catch(e){setNotice(e instanceof Error?e.message:'OTP could not be sent.')}
    finally{setBusy(false)}
  }
  const verifyOtp = async () => {
    setBusy(true);setNotice('')
    try {
      const result = await verifyCustomerOtp(phone,otp)
      if (result && typeof result === 'object' && 'token' in result && 'record' in result) {
        pocketbase?.authStore.save(String((result as {token:string}).token),(result as {record:RecordModel}).record)
      }
      if (pocketbase?.authStore.isValid) { setOtpSent(false);setOtp('');setNotice('You are signed in.');await refresh() }
      else setNotice('OTP verified by the service, but no customer session was returned. Please contact FixKaro support; booking has not been enabled.')
    } catch(e){setNotice(e instanceof Error?e.message:'OTP verification failed.')}
    finally{setBusy(false)}
  }
  const book = async () => {
    if(!selected||!slot||!address.trim()||!pincode.trim()) {setNotice('Please complete the service date, address and PIN code.');return}
    setNotice('Customer booking API is not yet connected to this portal. Your request has not been submitted.')
  }

  return <div className="customer-portal">
    <header className="customer-header"><a href="/" className="customer-brand"><span className="customer-mark"><Wrench size={20}/></span><span>FixKaro<small>Your Home, Our Care</small></span></a><span className="customer-location"><MapPin size={15}/> Hyderabad</span><a className="customer-partner-link" href="/mechanic/login">Service Partner Login <ArrowRight size={15}/></a></header>
    <main className="customer-main">
      <section className="customer-welcome"><div><span className="customer-kicker">CUSTOMER PORTAL</span><h1>Your home care,<br/><em>made simple.</em></h1><p>Browse services published by FixKaro and keep your bookings in one place.</p></div><div className="customer-shield"><ShieldCheck size={34}/><b>Secure customer access</b><small>Mobile OTP sign-in</small></div></section>
      <nav className="customer-tabs"><button className={tab==='services'?'active':''} onClick={()=>setTab('services')}>Services</button><button className={tab==='bookings'?'active':''} onClick={()=>setTab('bookings')}>My Bookings</button><button className={tab==='profile'?'active':''} onClick={()=>setTab('profile')}>Sign in / Profile</button></nav>
      {notice&&<p className="customer-notice" role="status">{notice}</p>}
      {tab==='services'&&<section className="customer-panel"><div className="customer-panel-heading"><div><span className="customer-kicker">AVAILABLE NOW</span><h2>Services published by FixKaro</h2></div><button className="customer-refresh" onClick={()=>void refresh()}><RefreshCw size={16}/> Refresh</button></div>
        {loading?<p className="customer-empty">Loading published services…</p>:error?<div className="customer-empty"><b>Services are not available yet</b><p>{error}</p><small>Only active services published by the Owner or authorized Employee will appear here. No sample services are shown.</small></div>:services.length===0?<div className="customer-empty"><Wrench size={28}/><b>No active services published yet</b><p>When FixKaro Owner or an authorized Employee publishes a service, it will appear here automatically.</p></div>:<div className="customer-service-grid">{services.map(service=><article className="customer-service" key={service.id}><span className="customer-service-icon"><Wrench/></span><b>{service.name}</b><small>{service.category||'Home service'}</small><p>{service.description||'Service details will be provided before booking.'}</p>{typeof service.startingPrice==='number'&&<strong>Starting at {money(service.startingPrice)}</strong>}<button onClick={()=>{setSelected(service);setNotice(signedIn?'Selected '+service.name:'Please sign in or register with your mobile number to continue booking '+service.name+'.');if(!signedIn)setTab('profile');}}>View booking details <ArrowRight size={15}/></button></article>)}</div>}
      </section>}
      {tab==='bookings'&&<section className="customer-panel"><h2>My Bookings</h2>{!signedIn?<div className="customer-empty"><b>Sign in to see your bookings</b><p>Your booking history and live status will appear here after secure mobile OTP login.</p><button onClick={()=>setTab('profile')}>Sign in</button></div>:bookings.length===0?<p className="customer-empty">You do not have any bookings yet.</p>:bookings.map(b=><article className="customer-booking" key={b.id}><b>{b.bookingCode}</b><span>{b.status}</span><small>{new Date(b.scheduledAt).toLocaleString('en-IN')} · {money(b.amountPaise)}</small></article>)}</section>}
      {tab==='profile'&&<section className="customer-panel customer-auth-panel"><span className="customer-kicker">CUSTOMER ACCOUNT</span><h2>{signedIn?'Your account':'Login with mobile OTP'}</h2>{signedIn?<><p>You are signed in with your customer account.</p><button onClick={()=>{pocketbase?.authStore.clear();setBookings([]);setNotice('Signed out safely.')}}>Sign out</button></>:<><label>Mobile number<input value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" placeholder="+91XXXXXXXXXX"/></label>{otpSent&&<label>6-digit OTP<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" maxLength={6} placeholder="Enter OTP"/></label>}<button disabled={busy} onClick={()=>void(otpSent?verifyOtp():sendOtp())}>{busy?'Please wait…':otpSent?'Verify OTP':'Send OTP'}</button></>}</section>}
      {selected&&<section className="customer-panel customer-book-form"><div className="customer-panel-heading"><h2>Booking request · {selected.name}</h2><button className="customer-refresh" onClick={()=>setSelected(null)}>Close</button></div><p>Booking submission will be enabled after the verified customer session and booking API are connected.</p><label>Preferred date & time<input type="datetime-local" value={slot} onChange={e=>setSlot(e.target.value)}/></label><label>Full address<textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / flat, street, area"/></label><label>City<input value={city} onChange={e=>setCity(e.target.value)}/></label><label>PIN code<input value={pincode} onChange={e=>setPincode(e.target.value)} inputMode="numeric" maxLength={6}/></label><label>Describe the problem (optional)<textarea value={issue} onChange={e=>setIssue(e.target.value)}/></label><button onClick={()=>void book()}>Continue booking <ArrowRight size={16}/></button></section>}
      <p className="customer-footnote"><CalendarDays size={14}/> Normal booking flow only. No urgent or priority booking option.</p>
    </main>
  </div>
}
