import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, MapPin, UserRound, Home, ClipboardList, Plus, X, Search, CheckCircle2 } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'
import { loadApprovedPrices, type PersistedPrice } from './services/pricing'
import './CustomerDashboard.css'

type Booking = { id:string; service:string; subcategory:string; date:string; address:string; status:string }
const initialBookings:Booking[] = [
  {id:'FK-DEMO-1002',service:'AC Repair & Service',subcategory:'AC Service and Cleaning',date:'Sample appointment · Today, 4:00 PM',address:'Demo address · Hyderabad',status:'Requested'},
  {id:'FK-DEMO-1001',service:'Plumbing',subcategory:'Pipe Leakage',date:'Sample appointment · Yesterday',address:'Demo address · Hyderabad',status:'Completed'}
]
export default function CustomerDashboard({onClose}:{onClose:()=>void}) {
  const [tab,setTab]=useState('Overview')
  const [bookings,setBookings]=useState(initialBookings)
  const [service,setService]=useState(serviceCatalog[0].name)
  const [subcategory,setSubcategory]=useState(serviceCatalog[0].subcategories[0].name)
  const [date,setDate]=useState('')
  const [address,setAddress]=useState('')
  const [area,setArea]=useState('Hyderabad')
  const [query,setQuery]=useState('')
  const [notice,setNotice]=useState('')
  const [approvedPrices,setApprovedPrices]=useState<PersistedPrice[]>([])
  const [priceLoading,setPriceLoading]=useState(true)
  useEffect(()=>{let active=true;loadApprovedPrices().then(records=>{if(active)setApprovedPrices(records)}).catch(()=>{if(active)setApprovedPrices([])}).finally(()=>{if(active)setPriceLoading(false)});return()=>{active=false}},[])
  const activeCatalogPrice=approvedPrices.filter(p=>p.categoryId===service&&p.serviceId===subcategory&&!p.mechanic&&p.status==='approved'&&p.effectiveAt&&Date.parse(p.effectiveAt)<=Date.now()).sort((a,b)=>Date.parse(b.effectiveAt||'')-Date.parse(a.effectiveAt||''))[0]
  const [savedAddresses,setSavedAddresses]=useState(['Home · Sample address, Hyderabad'])
  const [newAddress,setNewAddress]=useState('')
  const selected=serviceCatalog.find(s=>s.name===service) ?? serviceCatalog[0]
  const filtered=useMemo(()=>bookings.filter(b=>(b.service+' '+b.id+' '+b.status).toLowerCase().includes(query.toLowerCase())),[bookings,query])
  const flash=(message:string)=>{setNotice(message);window.setTimeout(()=>setNotice(''),3000)}
  const chooseService=(name:string)=>{const item=serviceCatalog.find(s=>s.name===name)??serviceCatalog[0];setService(item.name);setSubcategory(item.subcategories[0]?.name??'General service')}
  const submitBooking=()=>{
    if(!date||!address.trim()){flash('Please enter appointment date and complete address.');return}
    const id='FK-DEMO-'+(1003+bookings.length)
    setBookings([{id,service,subcategory,date:new Date(date).toLocaleString('en-IN'),address:address.trim()+', '+area,status:'Local demo request'},...bookings])
    setTab('My Bookings');flash('Demo request added on this screen only. No mechanic has been assigned and no booking is confirmed.')
  }
  return <div className="customer-shell">
    <aside className="customer-sidebar"><div className="customer-brand"><span>FK</span><b>FixKaro<small>Customer portal</small></b></div><p className="customer-nav-label">MY ACCOUNT</p>
      {([{name:'Overview',icon:Home},{name:'Book a Service',icon:Plus},{name:'My Bookings',icon:CalendarDays},{name:'Saved Addresses',icon:MapPin},{name:'Profile',icon:UserRound}] as const).map(item=><button key={item.name} className={tab===item.name?'selected':''} onClick={()=>setTab(item.name)}><item.icon size={18}/>{item.name}</button>)}
      <button className="customer-back" onClick={onClose}><X size={18}/>Back to website</button>
    </aside>
    <main className="customer-main"><header className="customer-top"><div><small>FIXKARO / CUSTOMER</small><h1>{tab}</h1></div><span className="customer-avatar">C</span></header>
      <div className="customer-demo-note">Preview mode · Requests and profile changes are stored only in this browser session. No live booking, OTP, payment or mechanic tracking is connected.</div>
      {notice&&<div className="customer-notice" role="status">{notice}</div>}
      {tab==='Overview'&&<><section className="customer-welcome"><div><small>YOUR HOME, OUR CARE</small><h2>Welcome to FixKaro</h2><p>Book a home service and keep your requests in one place.</p><button onClick={()=>setTab('Book a Service')}>Book a service <Plus size={17}/></button></div><div className="customer-welcome-art"><Home size={54}/></div></section>
        <div className="customer-metrics"><article><span>Total requests</span><b>{bookings.length}</b></article><article><span>In progress / requested</span><b>{bookings.filter(b=>b.status!=='Completed').length}</b></article><article><span>Completed</span><b>{bookings.filter(b=>b.status==='Completed').length}</b></article></div>
        <section className="customer-panel"><div className="customer-panel-head"><h3>Recent requests</h3><button onClick={()=>setTab('My Bookings')}>View all</button></div>{bookings.slice(0,3).map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service}</b><small>{b.subcategory} · {b.id}</small><small>{b.date}</small></div><em>{b.status}</em></div>)}</section>
      </>}
      {tab==='Book a Service'&&<section className="customer-panel customer-form"><h3>Book a home service</h3><p>Choose the service and share the visit details.</p><label>Service category<select value={service} onChange={e=>chooseService(e.target.value)}>{serviceCatalog.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label>What do you need help with?<select value={subcategory} onChange={e=>setSubcategory(e.target.value)}>{selected.subcategories.map(s=><option key={s.name}>{s.name}</option>)}</select></label><div className="customer-price">{priceLoading?'Loading approved price…':activeCatalogPrice?<><span>Current approved starting price: </span><b>₹{(activeCatalogPrice.amountPaise/100).toLocaleString('en-IN')}</b><small>Owner-approved price · effective for new bookings. A mechanic-specific approved price may apply after assignment.</small></>:<><b>Approved price currently unavailable</b><small>FixKaro has not published an effective Owner-approved price for this service yet. Please check again later.</small></>}</div><label>Preferred date and time<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)} min={new Date().toISOString().slice(0,16)}/></label><label>City / service area<input value={area} onChange={e=>setArea(e.target.value)} placeholder="Enter city or area"/></label><label>Full address<textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / flat, street, area and PIN code"/></label><button className="customer-primary" onClick={submitBooking}>Add demo request <CheckCircle2 size={17}/></button></section>}
      {tab==='My Bookings'&&<section className="customer-panel"><div className="customer-panel-head"><h3>My service requests</h3><label className="customer-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search requests"/></label></div>{filtered.length?filtered.map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service} · {b.subcategory}</b><small>{b.id}</small><small>{b.date}</small><small>{b.address}</small></div><em>{b.status}</em></div>):<p>No matching requests.</p>}</section>}
      {tab==='Saved Addresses'&&<section className="customer-panel customer-form"><h3>Saved addresses</h3>{savedAddresses.map(a=><div className="customer-address" key={a}><MapPin/><span>{a}</span></div>)}<label>Add another address<textarea value={newAddress} onChange={e=>setNewAddress(e.target.value)} placeholder="Enter full address"/></label><button className="customer-primary" onClick={()=>{if(!newAddress.trim()){flash('Enter an address first.');return}setSavedAddresses([...savedAddresses,newAddress.trim()]);setNewAddress('');flash('Address added to this demo session.')}}>Save address</button></section>}
      {tab==='Profile'&&<section className="customer-panel customer-form"><h3>Customer profile</h3><label>Full name<input defaultValue="Demo Customer"/></label><label>Mobile number<input placeholder="Mobile number will be verified during real account setup" disabled/></label><label>Email<input type="email" placeholder="Email address"/></label><p className="customer-hint">Real profile editing and secure mobile verification will be enabled in the backend phase.</p></section>}
    </main>
  </div>
}
