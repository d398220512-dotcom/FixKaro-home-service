import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, MapPin, UserRound, Home, ClipboardList, Plus, X, Search, CheckCircle2, Pencil, Trash2, Star } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'
import { loadApprovedPrices, type PersistedPrice } from './services/pricing'
import { createCustomerBooking, uploadCustomerBookingEvidence, loadMyCustomerBookings, confirmCashPayment, submitBookingRating, submitBookingComplaint, loadMyCustomerAddresses, loadPublishedCustomerServices, saveCustomerAddress, setDefaultCustomerAddress, deleteCustomerAddress, cancelCustomerBooking, rescheduleCustomerBooking, loadMyCustomerComplaints, loadCustomerInvoice, createOnlinePaymentOrder, loadCustomerProfile, updateCustomerProfile, type BookingSummary, type CustomerAddress, type CustomerComplaint } from './services/bookings'
import { pocketbase } from './lib/pocketbase'
import IndiaLocationFields from './IndiaLocationFields'
import './CustomerDashboard.css'
import PublicPolicies from './PublicPolicies'

type Booking = { id:string; service:string; subcategory:string; date:string; address:string; status:string; amountPaise?:number; paymentStatus?:string; bookingCode?:string; servicePartner?:{name?:string;phone?:string}|null; invoice?:{invoiceNumber?:string;issuedAt?:string}|null }
type OnlineOrder = { provider:string; providerOrderId:string; amountPaise:number; paymentSessionId:string; checkoutUrl:string; keyId?:string; mode?:string }
function loadPaymentScript(src:string) {
  return new Promise<void>((resolve,reject)=>{
    if(document.querySelector(`script[src="${src}"]`)){resolve();return}
    const script=document.createElement('script');script.src=src;script.async=true;script.onload=()=>resolve();script.onerror=()=>reject(new Error('Payment checkout SDK could not be loaded.'));document.body.appendChild(script)
  })
}
async function launchPaymentCheckout(order:OnlineOrder,onVerified:()=>Promise<void>) {
  const w=window as Window & {Cashfree?: (options:{mode:'sandbox'|'production'})=>{checkout:(options:{paymentSessionId:string;redirectTarget:'_self'|'_blank'})=>Promise<unknown>};Razorpay?:new(options:Record<string,unknown>)=>{open:()=>void}}
  if(order.provider==='cashfree'){
    if(!order.paymentSessionId)throw new Error('Cashfree payment session is missing.')
    await loadPaymentScript('https://sdk.cashfree.com/js/v3/cashfree.js')
    if(!w.Cashfree)throw new Error('Cashfree checkout SDK did not initialize.')
    const cf=w.Cashfree({mode:order.mode==='production'?'production':'sandbox'})
    await cf.checkout({paymentSessionId:order.paymentSessionId,redirectTarget:'_self'})
    await onVerified()
    return
  }
  if(!order.keyId)throw new Error('Razorpay public Key ID is missing from server response.')
  await loadPaymentScript('https://checkout.razorpay.com/v1/checkout.js')
  if(!w.Razorpay)throw new Error('Razorpay checkout SDK did not initialize.')
  const checkout=new w.Razorpay({key:order.keyId,amount:order.amountPaise,currency:'INR',name:'FixKaro',description:'Home service booking',order_id:order.providerOrderId,handler:async()=>{await onVerified()},modal:{ondismiss:()=>{}}})
  checkout.open()
}
const bookingStatusLabel = (status:string) => ({ requested:'Pending', assigned:'Assigned', accepted:'Assigned', on_the_way:'On the way', arrived:'Working', work_started:'Working', extra_work_pending:'Working', completion_pending:'Awaiting completion', confirmed:'Confirmed', completed:'Completed', cancelled:'Cancelled', disputed:'Under review' } as Record<string,string>)[status] ?? 'In progress'
const blankAddress = () => ({ label:'Home', recipientName:'', phone:'', line1:'', line2:'', landmark:'', city:'', district:'', state:'Telangana', pincode:'', isDefault:false })
export default function CustomerDashboard({onClose,initialServiceName='',openBooking=false}:{onClose:()=>void;initialServiceName?:string;openBooking?:boolean}) {
  const [tab,setTab]=useState('Overview')
  const [showPolicies,setShowPolicies]=useState(false)
  const [bookings,setBookings]=useState<Booking[]>([])
  const [addresses,setAddresses]=useState<CustomerAddress[]>([])
  const [selectedAddressId,setSelectedAddressId]=useState('')
  const [addressForm,setAddressForm]=useState(blankAddress())
  const [editingAddress,setEditingAddress]=useState('')
  const [showAddressForm,setShowAddressForm]=useState(false)
  const [addressLoading,setAddressLoading]=useState(false)
  const [service,setService]=useState(serviceCatalog[0].name)
  const [subcategory,setSubcategory]=useState(serviceCatalog[0].subcategories[0].name)
  const [date,setDate]=useState('')
  const [address,setAddress]=useState('')
  const [area,setArea]=useState('Hyderabad')
  const [locality,setLocality]=useState('')
  const [stateName,setStateName]=useState('Telangana')
  const [pincode,setPincode]=useState('')
  const [issue,setIssue]=useState('')
  const [issuePhoto,setIssuePhoto]=useState<File|null>(null)
  const [issueVoiceNote,setIssueVoiceNote]=useState<File|null>(null)
  const [query,setQuery]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [publishedServices,setPublishedServices]=useState<{id:string;serviceId:string;name:string;description:string;photo:string;categoryId:string;categoryName:string;categoryPhoto:string}[]>([])
  const [catalogLoading,setCatalogLoading]=useState(true)
  const [approvedPrices,setApprovedPrices]=useState<PersistedPrice[]>([])
  const [priceLoading,setPriceLoading]=useState(true)
  const [ratingBooking,setRatingBooking]=useState('')
  const [rating,setRating]=useState('5')
  const [ratingComment,setRatingComment]=useState('')
  const [complaintBooking,setComplaintBooking]=useState('')
  const [complaintCategory,setComplaintCategory]=useState('service_quality')
  const [complaintText,setComplaintText]=useState('')
  const [complaints,setComplaints]=useState<CustomerComplaint[]>([])
  const [rescheduleBooking,setRescheduleBooking]=useState('')
  const [rescheduleDate,setRescheduleDate]=useState('')
  const [paymentProvider,setPaymentProvider]=useState<'cashfree'|'razorpay'>('cashfree')
  const [profileName,setProfileName]=useState('')
  const [profilePhone,setProfilePhone]=useState('')
  const [profileLoading,setProfileLoading]=useState(false)
  const [invoiceView,setInvoiceView]=useState<{invoiceNumber:string;serviceName:string;amountPaise:number;paymentMethod:string;issuedAt:string}|null>(null)
  const signedIn=Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as {role?:string}|null)?.role==='customer')
  const authUser=pocketbase?.authStore.model as {name?:string;phone?:string}|null
  const visibleCatalog=Array.from(new Set(publishedServices.map(item=>item.categoryName))).map(categoryName=>{
    const configured=serviceCatalog.find(category=>category.name===categoryName)
    const services=publishedServices.filter(item=>item.categoryName===categoryName)
    return {
      name:categoryName,
      detail:configured?.detail || 'Owner-published home service',
      startingPrice:configured?.startingPrice || 0,
      icon:configured?.icon || Home,
      subcategories:services.map(item=>({
        name:item.name,
        startingPrice:configured?.subcategories.find(sub=>sub.name===item.name)?.startingPrice || 0,
      })),
    }
  })
  const selected=visibleCatalog.find(s=>s.name===service) ?? visibleCatalog[0] ?? {name:'',subcategories:[]}
  const selectedPublishedSubcategory=publishedServices.find(p=>p.categoryName===service&&p.serviceId===subcategory)

  const flash=(message:string)=>setNotice(message)
  const refresh=async()=>{
    if(!signedIn)return
    const rows=await loadMyCustomerBookings()
    setBookings(rows.map((b:BookingSummary)=>({id:b.id,service:b.serviceName||b.serviceId,subcategory:b.serviceId,date:new Date(b.scheduledAt).toLocaleString('en-IN'),address:[b.address,b.city,b.state,b.pincode].filter(Boolean).join(', '),status:b.status,amountPaise:b.amountPaise,paymentStatus:b.paymentStatus,bookingCode:b.bookingCode,servicePartner:b.servicePartner,invoice:b.invoice})))
  }
  const refreshComplaints=async()=>{if(!signedIn)return;try{setComplaints(await loadMyCustomerComplaints())}catch(e){flash(e instanceof Error?e.message:'Complaints load nahi ho paayi.')}}
  const refreshAddresses=async()=>{
    if(!signedIn)return
    setAddressLoading(true)
    try{setAddresses(await loadMyCustomerAddresses())}
    catch(e){flash(e instanceof Error?e.message:'Saved addresses load nahi ho paaye.')}
    finally{setAddressLoading(false)}
  }
  useEffect(()=>{let active=true;if(signedIn){loadPublishedCustomerServices().then(rows=>{if(active){setPublishedServices(rows);const requested=rows.find(item=>item.name.toLowerCase()===initialServiceName.trim().toLowerCase());const first=requested||rows[0];if(first){setService(first.categoryName);setSubcategory(first.serviceId)}if(openBooking)setTab('Book a Service')}}).catch(e=>{if(active)flash(e instanceof Error?e.message:'Published services load nahi ho paayi.')}).finally(()=>{if(active)setCatalogLoading(false)})}else{setCatalogLoading(false)}return()=>{active=false}},[signedIn])
  useEffect(()=>{let active=true;loadApprovedPrices().then(records=>{if(active)setApprovedPrices(records)}).catch(()=>{if(active)setApprovedPrices([])}).finally(()=>{if(active)setPriceLoading(false)});return()=>{active=false}},[])
  useEffect(()=>{if(signedIn)refresh().catch(e=>flash(e instanceof Error?e.message:'Could not load bookings.'))},[signedIn])
  useEffect(()=>{if(signedIn&&(tab==='Saved Addresses'||tab==='Book a Service'))refreshAddresses()},[signedIn,tab])
  useEffect(()=>{if(signedIn)refreshComplaints()},[signedIn])
  useEffect(()=>{if(signedIn&&tab==='Profile'){setProfileLoading(true);loadCustomerProfile().then(p=>{setProfileName(p.fullName||String(authUser?.name||''));setProfilePhone(p.phone||'')}).catch(e=>flash(e instanceof Error?e.message:'Profile load nahi hua.')).finally(()=>setProfileLoading(false))}},[signedIn,tab])
  const activeCatalogPrice=approvedPrices.filter(p=>p.categoryId===service&&p.serviceId===subcategory&&!p.mechanic&&p.status==='approved'&&p.effectiveAt&&Date.parse(p.effectiveAt)<=Date.now()).sort((a,b)=>Date.parse(b.effectiveAt||'')-Date.parse(a.effectiveAt||''))[0]
  const filtered=useMemo(()=>bookings.filter(b=>(b.service+' '+b.id+' '+b.status).toLowerCase().includes(query.toLowerCase())),[bookings,query])
  const chooseService=(name:string)=>{const item=visibleCatalog.find(s=>s.name===name);if(item){setService(item.name);setSubcategory(publishedServices.find(p=>p.categoryName===item.name)?.serviceId??'')}}
  const submitBooking=async()=>{
    if(!signedIn){flash('Customer account se secure login karein.');return}
    if(!date||!address.trim()||!pincode.trim()||!/^\d{6}$/.test(pincode)||!area.trim()||!stateName.trim()){flash('Appointment date, full address, city, state aur PIN code bharein.');return}
    setBusy(true)
    try{
      // Booking API requires a customer-owned saved address. Persist a new address first
      // so the booking always references an owned address record instead of dropping it.
      let bookingAddressId=selectedAddressId
      if(!bookingAddressId){
        const saved=await saveCustomerAddress({
          label:'Booking address',
          recipientName:String(authUser?.name||profileName||'Customer'),
          phone:String(authUser?.phone||profilePhone||''),
          line1:address.trim(),
          line2:'',
          landmark:'',
          city:area.trim(),
          district:'',
          state:stateName.trim(),
          pincode:pincode.trim(),
          isDefault:false,
        })
        bookingAddressId=saved.id
        setAddresses(previous=>[saved,...previous])
        setSelectedAddressId(saved.id)
      }
      const created=await createCustomerBooking({serviceId:subcategory,scheduledAt:date,address:locality.trim()?locality.trim()+', '+address:address,city:area,state:stateName,pincode,customerIssue:issue,addressId:bookingAddressId})
      let evidenceWarning=''
      if(issuePhoto||issueVoiceNote){
        try{
          await uploadCustomerBookingEvidence(created.id,issuePhoto,issueVoiceNote)
        }catch(e){
          evidenceWarning=e instanceof Error?e.message:'Photo/voice note upload nahi hua.'
        }
      }
      setAddress('');setIssue('');setIssuePhoto(null);setIssueVoiceNote(null);setTab('My Bookings')
      await refresh()
      flash(evidenceWarning
        ? `Booking save ho gayi (ID: ${created.bookingCode||created.id}), lekin attachment upload nahi hua: ${evidenceWarning} Aap booking ko dobara submit na karein.`
        : 'Booking request backend par save ho gayi. Service Partner assignment Owner dispatch ke baad hoga.')
    }catch(e){flash(e instanceof Error?e.message:'Booking request save nahi hui.')}
    finally{setBusy(false)}
  }
  const startAddressEdit=(item:CustomerAddress)=>{
    setEditingAddress(item.id);setShowAddressForm(true)
    setAddressForm({label:item.label||'Home',recipientName:item.recipientName,phone:item.phone,line1:item.line1,line2:item.line2||'',landmark:item.landmark||'',city:item.city,district:item.district||'',state:item.state,pincode:item.pincode,isDefault:item.isDefault})
  }
  const resetAddressForm=()=>{setEditingAddress('');setShowAddressForm(false);setAddressForm(blankAddress())}
  const updateAddressField=(field:keyof ReturnType<typeof blankAddress>,value:string|boolean)=>setAddressForm(prev=>({...prev,[field]:value}))
  const submitAddress=async()=>{
    if(!signedIn){flash('Saved address ke liye customer login karein.');return}
    setBusy(true)
    try{
      await saveCustomerAddress(addressForm,editingAddress||undefined)
      flash(editingAddress?'Address update ho gaya.':'Naya address save ho gaya.')
      resetAddressForm();await refreshAddresses()
    }catch(e){flash(e instanceof Error?e.message:'Address save nahi hua.')}
    finally{setBusy(false)}
  }
  const makeDefault=async(id:string)=>{setBusy(true);try{await setDefaultCustomerAddress(id);flash('Default address update ho gaya.');await refreshAddresses()}catch(e){flash(e instanceof Error?e.message:'Default address update nahi hua.')}finally{setBusy(false)}}
  const removeAddress=async(item:CustomerAddress)=>{if(!window.confirm('Is saved address ko delete karna hai?'))return;setBusy(true);try{await deleteCustomerAddress(item.id);flash('Address delete ho gaya.');await refreshAddresses()}catch(e){flash(e instanceof Error?e.message:'Address delete nahi hua.')}finally{setBusy(false)}}
  const submitRating=async()=>{try{await submitBookingRating(ratingBooking,Number(rating),ratingComment);setRatingBooking('');setRatingComment('');flash('Rating submit ho gayi.')}catch(e){flash(e instanceof Error?e.message:'Rating submit nahi hui.')}}
  const cancelBooking=async(id:string)=>{if(!window.confirm('Is booking ko cancel karna hai?'))return;setBusy(true);try{await cancelCustomerBooking(id);flash('Booking cancel ho gayi.');await refresh()}catch(e){flash(e instanceof Error?e.message:'Booking cancel nahi hui.')}finally{setBusy(false)}}
  const saveReschedule=async()=>{if(!rescheduleBooking||!rescheduleDate)return;setBusy(true);try{await rescheduleCustomerBooking(rescheduleBooking,rescheduleDate);setRescheduleBooking('');setRescheduleDate('');flash('Booking ka time update ho gaya.');await refresh()}catch(e){flash(e instanceof Error?e.message:'Booking reschedule nahi hui.')}finally{setBusy(false)}}
  const viewInvoice=async(id:string)=>{try{setInvoiceView(await loadCustomerInvoice(id))}catch(e){flash(e instanceof Error?e.message:'Invoice abhi available nahi hai.')}}
  const saveProfile=async()=>{setBusy(true);try{const p=await updateCustomerProfile({fullName:profileName,phone:profilePhone});setProfileName(p.fullName);setProfilePhone(p.phone);flash('Profile save ho gaya. Mobile number abhi OTP verified nahi hai.')}catch(e){flash(e instanceof Error?e.message:'Profile save nahi hua.')}finally{setBusy(false)}}
  const submitComplaint=async()=>{try{await submitBookingComplaint(complaintBooking,complaintCategory,complaintText);setComplaintBooking('');setComplaintText('');flash('Complaint register ho gayi.')}catch(e){flash(e instanceof Error?e.message:'Complaint register nahi hui.')}}
  return <div className="customer-shell">
    <aside className="customer-sidebar"><div className="customer-brand"><span>FK</span><b>FixKaro<small>Customer portal</small></b></div><p className="customer-nav-label">MY ACCOUNT</p>
      {([{name:'Overview',icon:Home},{name:'Book a Service',icon:Plus},{name:'My Bookings',icon:CalendarDays},{name:'Saved Addresses',icon:MapPin},{name:'Profile',icon:UserRound}] as const).map(item=><button key={item.name} className={tab===item.name?'selected':''} onClick={()=>setTab(item.name)}><item.icon size={18}/>{item.name}</button>)}
      <button className="customer-back" onClick={onClose}><X size={18}/>Back to website</button>
    </aside>
    <main className="customer-main"><header className="customer-top"><div><small>FIXKARO / CUSTOMER</small><h1>{tab}</h1></div><button className="customer-primary" onClick={()=>setShowPolicies(true)}>Policies</button><span className="customer-avatar">C</span></header>
      {showPolicies&&<PublicPolicies onClose={()=>setShowPolicies(false)}/>}<div className="customer-demo-note">{signedIn?'Connected to customer account · bookings load from FixKaro backend.':'Login required · live bookings are available only after Customer sign-in.'}</div>
      {notice&&<div className="customer-notice" role="status">{notice}</div>}
      {invoiceView&&<div className="customer-invoice-backdrop" role="presentation" onClick={()=>setInvoiceView(null)}><section className="customer-invoice" role="dialog" aria-modal="true" aria-label="FixKaro invoice" onClick={e=>e.stopPropagation()}><div className="customer-invoice-head"><div><small>FIXKARO · PAYMENT RECEIPT</small><h2>Invoice</h2></div><button className="customer-secondary" onClick={()=>setInvoiceView(null)}>Close</button></div><p><b>Invoice number:</b> {invoiceView.invoiceNumber}</p><p><b>Service:</b> {invoiceView.serviceName}</p><p><b>Payment method:</b> {invoiceView.paymentMethod||'—'}</p><p><b>Issued:</b> {invoiceView.issuedAt?new Date(invoiceView.issuedAt).toLocaleString('en-IN'):'—'}</p><div className="customer-invoice-total"><span>Amount paid</span><b>₹{(invoiceView.amountPaise/100).toLocaleString('en-IN')}</b></div><button className="customer-primary" onClick={()=>window.print()}>Print / Save as PDF</button></section></div>}
      {tab==='Overview'&&<><section className="customer-welcome"><div><small>YOUR HOME, OUR CARE</small><h2>Welcome to FixKaro</h2><p>Book a home service and keep your requests in one place.</p><button onClick={()=>setTab('Book a Service')}>Book a service <Plus size={17}/></button></div><div className="customer-welcome-art"><Home size={54}/></div></section>
        <div className="customer-metrics"><article><span>Total bookings</span><b>{bookings.length}</b></article><article><span>In progress</span><b>{bookings.filter(b=>!['completed','cancelled'].includes(b.status)).length}</b></article><article><span>Completed</span><b>{bookings.filter(b=>b.status==='completed').length}</b></article></div>
        <section className="customer-panel"><div className="customer-panel-head"><h3>Recent bookings</h3><button onClick={()=>setTab('My Bookings')}>View all</button></div>{bookings.slice(0,3).map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service}</b><small>{b.id} · {b.date}</small></div><em>{bookingStatusLabel(b.status)}</em></div>)}</section>
      </>}
      {tab==='Book a Service'&&<section className="customer-panel customer-form"><h3>Book a home service</h3><p>Choose a service and provide the visit details.</p>{selectedPublishedSubcategory&&(()=>{const item=publishedServices.find(p=>p.serviceId===subcategory);const image=item?.photo? pocketbase?.files.getURL({id:item.id,collectionName:'services'},item.photo) || '':'';return image?<img className="customer-service-photo" src={image} alt={item?.name||'Selected service'} loading="lazy"/>:null})()}<label>Service category{catalogLoading?'Loading Owner-published services…':visibleCatalog.length===0?'No active services are currently published.':null}<select value={service} onChange={e=>chooseService(e.target.value)}>{visibleCatalog.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label>What do you need help with?<select value={subcategory} onChange={e=>setSubcategory(e.target.value)}>{selected.subcategories.map(s=>{const published=publishedServices.find(p=>p.categoryName===service&&p.name===s.name);return published?<option key={published.serviceId} value={published.serviceId}>{s.name}</option>:null})}</select></label><div className="customer-price">{priceLoading?'Loading approved price…':activeCatalogPrice?<><span>Owner-approved starting price: </span><b>₹{(activeCatalogPrice.amountPaise/100).toLocaleString('en-IN')}</b></>:<><b>Approved price unavailable</b><small>Owner-approved price ke bina booking submit nahi hogi.</small></>}</div><label>Preferred date and time<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)} min={new Date().toISOString().slice(0,16)}/></label>{addresses.length>0&&<label>Use a saved address<select value={selectedAddressId} onChange={e=>{const id=e.target.value;setSelectedAddressId(id);const item=addresses.find(a=>a.id===id);if(item){setAddress([item.line1,item.line2,item.landmark].filter(Boolean).join(', '));setArea(item.city);setStateName(item.state);setPincode(item.pincode);setLocality('')}}}><option value="">Enter a new address</option>{addresses.map(item=><option key={item.id} value={item.id}>{item.label} · {item.line1}, {item.city} · {item.pincode}</option>)}</select></label>}<IndiaLocationFields stateName={stateName} city={area} area={locality} pincode={pincode} onStateChange={setStateName} onCityChange={setArea} onAreaChange={setLocality} onPincodeChange={setPincode}/><label>Full address<textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / flat, street, landmark"/></label><label>Problem details (optional)<textarea value={issue} onChange={e=>setIssue(e.target.value)} placeholder="Describe the issue"/></label><label>Problem photo (JPG, PNG, WebP · max 10 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setIssuePhoto(e.target.files?.[0]||null)}/></label><label>Voice note (MP3, M4A, AAC, WAV, WebM, OGG · max 20 MB)<input type="file" accept="audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/x-wav,audio/webm,audio/ogg" onChange={e=>setIssueVoiceNote(e.target.files?.[0]||null)}/></label><button className="customer-primary" disabled={busy||catalogLoading||!selectedPublishedSubcategory||!activeCatalogPrice} onClick={submitBooking}>{busy?'Submitting…':'Confirm booking request'} <CheckCircle2 size={17}/></button></section>}
      {tab==='My Bookings'&&<section className="customer-panel"><div className="customer-panel-head"><h3>My bookings</h3><button disabled={busy} onClick={async()=>{setBusy(true);try{await refresh();await refreshComplaints();flash("Bookings and complaints refreshed.")}catch(e){flash(e instanceof Error?e.message:"Refresh failed.")}finally{setBusy(false)}}}>Refresh status</button><label className="customer-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search bookings"/></label></div>{filtered.length?filtered.map(b=><div className="customer-booking-row" key={b.id}><span className="customer-row-icon"><ClipboardList/></span><div><b>{b.service}</b><small>{b.bookingCode||b.id} · {b.date}</small><small>{b.address||'Address details unavailable'}</small><small>{b.amountPaise!=null?'Agreed amount: ₹'+(b.amountPaise/100).toLocaleString('en-IN'):''} · Payment: {b.paymentStatus||'—'}</small>{b.servicePartner&&<small>Service Partner: {b.servicePartner.name||'Assigned'}{b.servicePartner.phone?' · '+b.servicePartner.phone:''}</small>}<button onClick={()=>setComplaintBooking(b.id)}>Raise complaint</button>{b.status==='completion_pending'&&<><button disabled={busy} onClick={async()=>{setBusy(true);try{await confirmCashPayment(b.id,b.amountPaise||0);flash('Cash payment confirmation saved. Service Partner can now complete the job.');await refresh()}catch(e){flash(e instanceof Error?e.message:'Payment confirmation failed.')}finally{setBusy(false)}}}>Confirm cash payment</button><label className="customer-payment-choice">Online payment provider<select value={paymentProvider} onChange={e=>setPaymentProvider(e.target.value as 'cashfree'|'razorpay')}><option value="cashfree">Cashfree</option><option value="razorpay">Razorpay</option></select></label><button disabled={busy} onClick={async()=>{setBusy(true);try{const order=await createOnlinePaymentOrder(b.id,paymentProvider);await launchPaymentCheckout(order as OnlineOrder,async()=>{const {verifyOnlinePayment}=await import('./services/bookings');const result=await verifyOnlinePayment(b.id,order.providerOrderId);flash(result.verified?'Online payment verified successfully.':'Payment is not confirmed yet. Refresh booking status after provider confirmation.');await refresh()})}catch(e){flash(e instanceof Error?e.message:'Online payment could not be started. Check provider configuration.')}finally{setBusy(false)}}}>Pay online</button></>}{b.status==='completed'&&<><button onClick={()=>setRatingBooking(b.id)}>Rate service</button><button onClick={()=>viewInvoice(b.id)}>View invoice</button></>}{['requested','assigned'].includes(b.status)&&<><button disabled={busy} onClick={()=>cancelBooking(b.id)}>Cancel booking</button><button disabled={busy} onClick={()=>{setRescheduleBooking(b.id);setRescheduleDate('')}}>Reschedule</button></>}</div><em>{bookingStatusLabel(b.status)}</em></div>):<p>No bookings found. Secure login aur backend setup check karein.</p>}{ratingBooking&&<div className="customer-form"><h3>Rate your service</h3><label>Stars<select value={rating} onChange={e=>setRating(e.target.value)}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Comment<textarea value={ratingComment} onChange={e=>setRatingComment(e.target.value)}/></label><button className="customer-primary" onClick={submitRating}>Submit rating</button></div>}{complaintBooking&&<div className="customer-form"><h3>Register a complaint</h3><label>Category<select value={complaintCategory} onChange={e=>setComplaintCategory(e.target.value)}><option value="service_quality">Service quality</option><option value="payment">Payment</option><option value="mechanic_behavior">Service Partner behaviour</option><option value="damage">Property damage</option><option value="other">Other</option></select></label><label>Details<textarea value={complaintText} onChange={e=>setComplaintText(e.target.value)}/></label><button className="customer-primary" onClick={async()=>{await submitComplaint();await refreshComplaints()}}>Submit complaint</button></div>}{rescheduleBooking&&<div className="customer-form"><h3>Reschedule booking</h3><label>New date and time<input type="datetime-local" min={new Date().toISOString().slice(0,16)} value={rescheduleDate} onChange={e=>setRescheduleDate(e.target.value)}/></label><button className="customer-primary" disabled={busy||!rescheduleDate} onClick={saveReschedule}>Save new time</button><button className="customer-secondary" onClick={()=>setRescheduleBooking('')}>Cancel</button></div>}<div className="customer-form"><h3>My complaints</h3>{complaints.length?complaints.map(item=><article className="customer-address-card" key={item.id}><b>{item.category.replace(/_/g,' ')}</b><p>{item.description}</p><small>Status: {item.status} · {new Date(item.created).toLocaleDateString('en-IN')}</small></article>):<p>No complaints registered.</p>}</div></section>}
      {tab==='Saved Addresses'&&<section className="customer-panel customer-form"><div className="customer-panel-head"><div><h3>Saved addresses</h3><p>Add and manage the addresses used for your bookings.</p></div><button className="customer-primary" onClick={()=>{setEditingAddress('');setShowAddressForm(true);setAddressForm({...blankAddress(),recipientName:String(authUser?.name||''),phone:String(authUser?.phone||'')})}}><Plus size={16}/>Add address</button></div>
        {addressLoading?<p>Loading saved addresses…</p>:addresses.length===0?<p>No saved addresses yet. Add your first address below.</p>:<div className="customer-address-list">{addresses.map(item=><article className="customer-address-card" key={item.id}><div className="customer-address-title"><div><b>{item.label||'Saved address'}</b>{item.isDefault&&<span className="customer-default-tag"><Star size={12} fill="currentColor"/> Default</span>}</div><div className="customer-address-actions"><button disabled={busy} onClick={()=>startAddressEdit(item)} aria-label="Edit address"><Pencil size={16}/></button><button disabled={busy} onClick={()=>removeAddress(item)} aria-label="Delete address"><Trash2 size={16}/></button></div></div><p>{item.recipientName} · {item.phone}</p><p>{item.line1}{item.line2?', '+item.line2:''}{item.landmark?', Near '+item.landmark:''}</p><p>{item.city}{item.district?', '+item.district:''}, {item.state} – {item.pincode}</p>{!item.isDefault&&<button className="customer-link-button" disabled={busy} onClick={()=>makeDefault(item.id)}>Set as default</button>}</article>)}</div>}
        {showAddressForm&&<div className="customer-address-editor"><h3>{editingAddress?'Edit address':'Add new address'}</h3><label>Address label<select value={addressForm.label} onChange={e=>updateAddressField('label',e.target.value)}><option>Home</option><option>Work</option><option>Other</option></select></label><label>Recipient name<input value={addressForm.recipientName} onChange={e=>updateAddressField('recipientName',e.target.value)} maxLength={120}/></label><label>Phone number<input value={addressForm.phone} onChange={e=>updateAddressField('phone',e.target.value)} inputMode="tel" maxLength={15}/></label><label>Address line 1<input value={addressForm.line1} onChange={e=>updateAddressField('line1',e.target.value)} maxLength={255}/></label><label>Address line 2 (optional)<input value={addressForm.line2} onChange={e=>updateAddressField('line2',e.target.value)} maxLength={255}/></label><label>Landmark (optional)<input value={addressForm.landmark} onChange={e=>updateAddressField('landmark',e.target.value)} maxLength={160}/></label><label>City<input value={addressForm.city} onChange={e=>updateAddressField('city',e.target.value)} maxLength={100}/></label><label>District (optional)<input value={addressForm.district} onChange={e=>updateAddressField('district',e.target.value)} maxLength={100}/></label><label>State<input value={addressForm.state} onChange={e=>updateAddressField('state',e.target.value)} maxLength={100}/></label><label>PIN code<input value={addressForm.pincode} onChange={e=>updateAddressField('pincode',e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" maxLength={6}/></label><label className="customer-check-label"><input type="checkbox" checked={addressForm.isDefault} onChange={e=>updateAddressField('isDefault',e.target.checked)}/> Set as default address</label><div className="customer-address-form-actions"><button className="customer-primary" disabled={busy} onClick={submitAddress}>{busy?'Saving…':'Save address'}</button><button className="customer-secondary" disabled={busy} onClick={resetAddressForm}>Cancel</button></div></div>}
      </section>}
      {tab==='Profile'&&<section className="customer-panel customer-form"><h3>Customer profile</h3>{profileLoading?<p>Loading profile…</p>:<><label>Full name<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={120}/></label><label>Mobile number<input value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} inputMode="tel" placeholder="+91XXXXXXXXXX" maxLength={16}/></label><p className="customer-hint">Mobile number is saved as contact information but is not OTP verified yet.</p><button className="customer-primary" disabled={busy||!profileName.trim()} onClick={saveProfile}>Save profile</button></>}</section>}
    </main>
  </div>
}
