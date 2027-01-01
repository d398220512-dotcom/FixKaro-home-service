import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, MapPin, UserRound, Home, ClipboardList, Plus, X, Search, CheckCircle2, LogOut } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'
import { loadApprovedPrices, type PersistedPrice } from './services/pricing'
import { createCustomerBooking, loadMyCustomerBookings, confirmCashPayment, submitBookingRating, submitBookingComplaint, type BookingSummary } from './services/bookings'
import { isCustomerSignedIn, loadCustomerProfile, saveCustomerProfile } from './services/customerAuth'
import IndiaLocationFields from './IndiaLocationFields'
import CustomerMechanicTracking from './CustomerMechanicTracking'
import './CustomerDashboard.css'
import PublicPolicies from './PublicPolicies'

type Booking = { id:string; code:string; service:string; subcategory:string; date:string; address:string; status:string; amountPaise?:number; paymentStatus?:string }
export default function CustomerDashboard({onClose,onSignOut,initialChoice}:{onClose:()=>void;onSignOut:()=>void;initialChoice?:{category:string;service:string}|null}) {
  const [tab,setTab]=useState(initialChoice?'Book a Service':'Overview')
  const [showPolicies,setShowPolicies]=useState(false)
  const [bookings,setBookings]=useState<Booking[]>([])
  const [service,setService]=useState(initialChoice?.category??serviceCatalog[0].name)
  const [subcategory,setSubcategory]=useState(initialChoice?.service??serviceCatalog[0].subcategories[0].name)
  const [date,setDate]=useState('')
  const [address,setAddress]=useState('')
  const [area,setArea]=useState('Hyderabad')
  const [locality,setLocality]=useState('')
  const [stateName,setStateName]=useState('Telangana')
  const [pincode,setPincode]=useState('')
  const [issue,setIssue]=useState('')
  const [query,setQuery]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [approvedPrices,setApprovedPrices]=useState<PersistedPrice[]>([])
  const [priceLoading,setPriceLoading]=useState(true)
  const [ratingBooking,setRatingBooking]=useState('')
  const [rating,setRating]=useState('5')
  const [ratingComment,setRatingComment]=useState('')
  const [complaintBooking,setComplaintBooking]=useState('')
  const [complaintCategory,setComplaintCategory]=useState('service_quality')
  const [complaintText,setComplaintText]=useState('')
  const [profileName,setProfileName]=useState('')
  const [profilePhone,setProfilePhone]=useState('')
  const [profileBusy,setProfileBusy]=useState(false)
  const signedIn=isCustomerSignedIn()
  const selected=serviceCatalog.find(s=>s.name===service) ?? serviceCatalog[0]
  const flash=(message:string)=>setNotice(message)
  const refresh=async()=>{
    if(!signedIn)return
    const rows=await loadMyCustomerBookings()
    setBookings(rows.map((b:BookingSummary)=>({id:b.id,code:b.bookingCode,service:b.serviceId,subcategory:b.serviceId,date:new Date(b.scheduledAt).toLocaleString('en-IN'),address:b.addressText||'Saved booking address',status:b.status,amountPaise:b.amountPaise,paymentStatus:b.paymentStatus})))
  }
  useEffect(()=>{let active=true;loadApprovedPrices().then(records=>{if(active)setApprovedPrices(records)}).catch(()=>{if(active)setApprovedPrices([])}).finally(()=>{if(active)setPriceLoading(false)});return()=>{active=false}},[])
  useEffect(()=>{let active=true;if(signedIn)loadCustomerProfile().then(p=>{if(active&&p){setProfileName(p.fullName);setProfilePhone(p.phone)}}).catch(()=>{if(active)flash('Profile load nahi ho paya. Dobara login karke dekhein.')});return()=>{active=false}},[signedIn])
  const saveProfile=async()=>{setProfileBusy(true);try{const p=await saveCustomerProfile({fullName:profileName,phone:profilePhone});setProfileName(p.fullName);setProfilePhone(p.phone);flash('Profile save ho gayi.')}catch(e){flash(e instanceof Error?e.message:'Profile save nahi hui.')}finally{setProfileBusy(false)}}
  useEffect(()=>{if(signedIn)refresh().catch(e=>{console.error('Bookings load failed',e);flash('Aapki bookings abhi load nahi ho payi. Thodi der baad dobara dekhein.')})},[signedIn])
  const activeCatalogPrice=approvedPrices.filter(p=>p.categoryId===service&&p.serviceId===subcategory&&!p.mechanic&&p.status==='approved'&&p.effectiveAt&&Date.parse(p.effectiveAt)<=Date.now()).sort((a,b)=>Date.parse(b.effectiveAt||'')-Date.parse(a.effectiveAt||''))[0]
  const filtered=useMemo(()=>bookings.filter(b=>(b.service+' '+b.code+' '+b.status).toLowerCase().includes(query.toLowerCase())),[bookings,query])
  const chooseService=(name:string)=>{const item=serviceCatalog.find(s=>s.name===name)??serviceCatalog[0];setService(item.name);setSubcategory(item.subcategories[0]?.name??'General service')}
  const submitBooking=async()=>{
    if(!signedIn){flash('Customer account se secure login karein.');return}
    if(!date||!address.trim()||!pincode.trim()||!/^\d{6}$/.test(pincode)||!area.trim()||!stateName.trim()){flash('Appointment date, full address, city, state aur PIN code bharein.');return}
    setBusy(true)
    try{
      const saved=await createCustomerBooking({categoryId:service,serviceId:subcategory,scheduledAt:date,address:locality.trim()?locality.trim()+', '+address:address,city:area,state:stateName,pincode,customerIssue:issue})
      setAddress('');setIssue('');setTab('My Bookings')
      await refresh().catch(()=>null)
      flash('Booking request save ho gayi. Booking number: '+saved.bookingCode+'. Mechanic milne par FixKaro aapse sampark karega.')
    }catch(e){flash(e instanceof Error?e.message:'Booking request save nahi hui.')}
    finally{setBusy(false)}
  }
  const submitRating=async()=>{try{await submitBookingRating(ratingBooking,Number(rating),ratingComment);setRatingBooking('');setRatingComment('');flash('Rating submit ho gayi.')}catch(e){flash(e instanceof Error?e.message:'Rating submit nahi hui.')}}
  const submitComplaint=async()=>{try{await submitBookingComplaint(complaintBooking,complaintCategory,complaintText);setComplaintBooking('');setComplaintText('');flash('Complaint register ho gayi.')}catch(e){flash(e instanceof Error?e.message:'Complaint register nahi hui.')}}
  return <div className="customer-shell">
    <aside className="customer-sidebar"><div className="customer-brand"><span>FK</span><b>FixKaro<small>Customer portal</small></b></div><p className="customer-nav-label">MY ACCOUNT</p>
      {([{name:'Overview',icon:Home},{name:'Book a Service',icon:Plus},{name:'My Bookings',icon:CalendarDays},{name:'Saved Addresses',icon:MapPin},{name:'Profile',icon:UserRound}] as const).map(item=><button key={item.name} className={tab===item.name?'selected':''} onClick={()=>setTab(item.name)}><item.icon size={18}/>{item.name}</button>)}
      <button className="customer-back" onClick={onClose}><X size={18}/>Back to website</button>
      <button onClick={onSignOut}><LogOut size={18}/>Logout</button>
    </aside>
    <main className="customer-main"><header className="customer-top"><div><small>FIXKARO / CUSTOMER</small><h1>{tab}</h1></div><button className="customer-primary" onClick={()=>setShowPolicies(true)}>Policies</button><span className="customer-avatar">C</span></header>
      {showPolicies&&<PublicPolicies onClose={()=>setShowPolicies(false)}/>}<div className="customer-demo-note">{signedIn?'Connected to customer account · bookings load from FixKaro backend.':'Login required · live bookings are available only after Customer sign-in.'}</div>
      {notice&&<div className="customer-notice" role="status">{notice}</div>}
      {tab==='Overview'&&<><section className="customer-welcome"><div><small>YOUR HOME, OUR CARE</small><h2>Welcome to FixKaro</h2><p>Book a home service and keep your requests in one place.</p><button onClick={()=>setTab('Book a Service')}>Book a service <Plus size={17}/></button></div><div className="customer-welcome-art"><Home size={54}/></div></section>
        <div className="customer-metrics"><article><span>Total bookings</span><b>{bookings.length}</b></article><article><span>In progress</span><b>{bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length}</b></article><article><span>Completed</span><b>{bookings.filter(b=>b.status==='completed').length}</b></article></div>
        <section className="customer-panel"><div className="customer-panel-head"><h3>Recent bookings</h3><button onClick={()=>setTab('My Bookings')}>View all</button></div>{bookings.slice(0,3).map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service}</b><small>{b.code} · {b.date}</small></div><em>{b.status}</em></div>)}</section>
      </>}
      {tab==='Book a Service'&&<section className="customer-panel customer-form"><h3>Book a home service</h3><p>Choose a service and provide the visit details.</p><label>Service category<select value={service} onChange={e=>chooseService(e.target.value)}>{serviceCatalog.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label>What do you need help with?<select value={subcategory} onChange={e=>setSubcategory(e.target.value)}>{selected.subcategories.map(s=><option key={s.name}>{s.name}</option>)}</select></label><div className="customer-price">{priceLoading?'Loading approved price…':activeCatalogPrice?<><span>Owner-approved starting price: </span><b>₹{(activeCatalogPrice.amountPaise/100).toLocaleString('en-IN')}</b></>:<><b>Approved price unavailable</b><small>Owner-approved price ke bina booking submit nahi hogi.</small></>}</div><label>Preferred date and time<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)} min={new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16)}/></label><IndiaLocationFields stateName={stateName} city={area} area={locality} pincode={pincode} onStateChange={setStateName} onCityChange={setArea} onAreaChange={setLocality} onPincodeChange={setPincode}/><label>Full address<textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / flat, street, landmark"/></label><label>Problem details (optional)<textarea value={issue} onChange={e=>setIssue(e.target.value)} placeholder="Describe the issue"/></label><button className="customer-primary" disabled={busy||!activeCatalogPrice} onClick={submitBooking}>{busy?'Submitting…':'Confirm booking request'} <CheckCircle2 size={17}/></button></section>}
      {tab==='My Bookings'&&<section className="customer-panel"><div className="customer-panel-head"><h3>My bookings</h3><label className="customer-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search bookings"/></label></div>{filtered.length?filtered.map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service}</b><small>{b.code} · {b.date}</small><small>{b.address}</small>{['on_the_way','arrived','work_started'].includes(b.status)&&<CustomerMechanicTracking bookingId={b.id}/>}<small>{b.amountPaise!=null?'Agreed amount: ₹'+(b.amountPaise/100).toLocaleString('en-IN'):''} · Payment: {b.paymentStatus||'—'}</small>{b.status==='completion_pending'&&<button onClick={async()=>{try{await confirmCashPayment(b.id,b.amountPaise||0);flash('Cash payment confirmation saved. Completion OTP customer ke phone par bheja gaya hai.')}catch(e){flash(e instanceof Error?e.message:'Payment confirmation failed.')}}}>Confirm cash payment & send second OTP</button>}{b.status==='completed'&&<><button onClick={()=>setRatingBooking(b.id)}>Rate service</button><button onClick={()=>setComplaintBooking(b.id)}>Raise complaint</button></>}</div><em>{b.status}</em></div>):<p>No bookings found. Secure login aur backend setup check karein.</p>}{ratingBooking&&<div className="customer-form"><h3>Rate your service</h3><label>Stars<select value={rating} onChange={e=>setRating(e.target.value)}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Comment<textarea value={ratingComment} onChange={e=>setRatingComment(e.target.value)}/></label><button className="customer-primary" onClick={submitRating}>Submit rating</button></div>}{complaintBooking&&<div className="customer-form"><h3>Register a complaint</h3><label>Category<select value={complaintCategory} onChange={e=>setComplaintCategory(e.target.value)}><option value="service_quality">Service quality</option><option value="payment">Payment</option><option value="mechanic_behavior">Mechanic behaviour</option><option value="damage">Property damage</option><option value="other">Other</option></select></label><label>Details<textarea value={complaintText} onChange={e=>setComplaintText(e.target.value)}/></label><button className="customer-primary" onClick={submitComplaint}>Submit complaint</button></div>}</section>}
      {tab==='Saved Addresses'&&<section className="customer-panel"><h3>Saved addresses</h3><p>Booking form par diya gaya address booking ke saath securely save hota hai.</p></section>}
      {tab==='Profile'&&<section className="customer-panel customer-form"><h3>Customer profile</h3><label>Full name<input value={profileName} onChange={e=>setProfileName(e.target.value)} autoComplete="name"/></label><label>Mobile number<input type="tel" value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} placeholder="98765 43210" autoComplete="tel"/></label><p className="customer-hint">Booking ke liye naam aur mobile number zaroori hain.</p><button className="customer-primary" disabled={profileBusy} onClick={saveProfile}>{profileBusy?'Saving…':'Save profile'}</button></section>}
    </main>
  </div>
}
