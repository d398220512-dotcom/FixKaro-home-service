import { useEffect, useState, type FormEvent } from 'react'
import { pocketbase } from './lib/pocketbase'
import { loginWithPassword, registerCustomerWithEmail } from './services/auth'
import { loadMyCustomerBookings, type BookingSummary } from './services/bookings'
import { CalendarDays, MapPin, UserRound, LogIn, Trash2, Save, RefreshCw } from 'lucide-react'

type Address = { id: string; label?: string; recipientName: string; phone: string; line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string; isDefault?: boolean }
type Profile = { id: string; fullName: string; phone?: string; user: string }

function CustomerSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode,setMode]=useState<'login'|'register'>('login')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);setError('');try{
    const result=mode==='login'?await loginWithPassword(email,password):await registerCustomerWithEmail(email,password)
    if(result.record?.role!=='customer'){pocketbase?.authStore.clear();throw new Error('Please use a Customer account.')}
    onSignedIn()
  }catch(err){setError(err instanceof Error?err.message:'Unable to sign in.')}finally{setBusy(false)}}
  return <section className="cp-account-card"><span className="cp-eyebrow">CUSTOMER ACCOUNT</span><h2>{mode==='login'?'Login to continue':'Create your account'}</h2><p>Register ya login karke apni bookings, addresses aur profile dekhein.</p><form className="cp-form" onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<div className="cp-form-error">{error}</div>}<button className="cp-primary-button" disabled={busy}>{busy?'Please wait…':mode==='login'?'Login':'Register'}</button></form><button className="cp-text-button" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'New customer? Create account':'Already registered? Login'}</button></section>
}

export default function CustomerAccountPages({ page, onNotice }: { page: 'bookings'|'addresses'|'profile'; onNotice: (message:string)=>void }) {
  const [signedIn,setSignedIn]=useState(Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as {role?:string}|null)?.role==='customer'))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [bookings,setBookings]=useState<BookingSummary[]>([])
  const [addresses,setAddresses]=useState<Address[]>([])
  const [profile,setProfile]=useState<Profile|null>(null)
  const [name,setName]=useState('')
  const [phone,setPhone]=useState('')
  const [address,setAddress]=useState('')
  const [city,setCity]=useState('Hyderabad')
  const [state,setState]=useState('Telangana')
  const [pin,setPin]=useState('')
  const pb=pocketbase
  const user=pb?.authStore.model as {id?:string;role?:string;email?:string}|null

  const refresh=async()=>{
    if(!pb||!user?.id||user.role!=='customer')return
    setBusy(true);setError('')
    try{
      if(page==='bookings')setBookings(await loadMyCustomerBookings())
      if(page==='addresses')setAddresses(await pb.collection('customer_addresses').getFullList<Address>({filter:'customer = "'+user.id+'"',sort:'-isDefault,-created'}))
      if(page==='profile'){
        const p=await pb.collection('customer_profiles').getFirstListItem<Profile>('user = "'+user.id+'"').catch(()=>null)
        setProfile(p);setName(p?.fullName||'');setPhone(p?.phone||'')
      }
    }catch(err){setError(err instanceof Error?err.message:'Could not load customer information.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{if(signedIn)void refresh()},[signedIn,page])
  if(!signedIn)return <CustomerSignIn onSignedIn={()=>setSignedIn(true)}/>
  const saveAddress=async(e:FormEvent)=>{e.preventDefault();if(!pb||!user?.id)return;setBusy(true);setError('');try{
    await pb.collection('customer_addresses').create({customer:user.id,label:'Home',recipientName:name||'Customer',phone,line1:address.trim(),city:city.trim(),state:state.trim(),pincode:pin.trim(),isDefault:addresses.length===0})
    setAddress('');setPin('');await refresh();onNotice('Address saved.')
  }catch(err){setError(err instanceof Error?err.message:'Address could not be saved.')}finally{setBusy(false)}}
  const deleteAddress=async(id:string)=>{if(!pb||!confirm('Delete this saved address?'))return;try{await pb.collection('customer_addresses').delete(id);await refresh();onNotice('Address deleted.')}catch(err){setError(err instanceof Error?err.message:'Address could not be deleted.')}}
  const saveProfile=async(e:FormEvent)=>{e.preventDefault();if(!pb||!user?.id)return;setBusy(true);setError('');try{
    const payload={user:user.id,fullName:name.trim(),phone:phone.trim()}
    if(profile)await pb.collection('customer_profiles').update(profile.id,payload);else await pb.collection('customer_profiles').create(payload)
    await refresh();onNotice('Profile updated.')
  }catch(err){setError(err instanceof Error?err.message:'Profile could not be saved.')}finally{setBusy(false)}}
  const titles={bookings:'My Bookings',addresses:'Saved Addresses',profile:'My Profile'}
  return <section className="cp-account-page"><div className="cp-account-heading"><div><span className="cp-eyebrow">CUSTOMER ACCOUNT</span><h2>{titles[page]}</h2><p>Apni FixKaro details yahan manage karein.</p></div><button className="cp-outline-button" onClick={()=>void refresh()} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<div className="cp-form-error">{error}</div>}
    {busy&&<div className="cp-empty"><span className="cp-loader"/><b>Loading…</b></div>}
    {!busy&&page==='bookings'&&(bookings.length?<div className="cp-account-list">{bookings.map(b=><article className="cp-account-row" key={b.id}><div className="cp-account-row-icon"><CalendarDays/></div><div className="cp-account-row-main"><b>{b.serviceId}</b><span>{b.bookingCode} · {new Date(b.scheduledAt).toLocaleString('en-IN')}</span><small>Status: {b.status.replaceAll('_',' ')} · Payment: {b.paymentStatus}</small></div><strong>{typeof b.amountPaise==='number'?'₹'+(b.amountPaise/100).toLocaleString('en-IN'):'Price pending'}</strong></article>)}</div>:<div className="cp-empty"><CalendarDays size={30}/><b>No bookings yet</b><p>Jab aap service book karenge, booking details yahan dikhengi.</p></div>)}
    {!busy&&page==='addresses'&&<><form className="cp-account-card cp-form" onSubmit={saveAddress}><h3>Add a new address</h3><label>Recipient name<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Mobile number<input value={phone} onChange={e=>setPhone(e.target.value)} required inputMode="tel"/></label><label>Full address<input value={address} onChange={e=>setAddress(e.target.value)} required/></label><div className="cp-form-row"><label>City<input value={city} onChange={e=>setCity(e.target.value)} required/></label><label>State<input value={state} onChange={e=>setState(e.target.value)} required/></label></div><label>PIN code<input value={pin} onChange={e=>setPin(e.target.value)} pattern="[0-9]{6}" maxLength={6} required/></label><button className="cp-primary-button" disabled={busy}><MapPin size={15}/> Save address</button></form><div className="cp-account-list">{addresses.map(a=><article className="cp-account-row" key={a.id}><div className="cp-account-row-icon"><MapPin/></div><div className="cp-account-row-main"><b>{a.label||'Saved address'} {a.isDefault?'· Default':''}</b><span>{a.recipientName} · {a.phone}</span><small>{a.line1}, {a.city}, {a.state} - {a.pincode}</small></div><button className="cp-icon-button" onClick={()=>void deleteAddress(a.id)} aria-label="Delete address"><Trash2 size={17}/></button></article>)}</div></>}
    {!busy&&page==='profile'&&<form className="cp-account-card cp-form" onSubmit={saveProfile}><div className="cp-profile-avatar"><UserRound/></div><label>Full name<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Mobile number<input value={phone} onChange={e=>setPhone(e.target.value)} required inputMode="tel"/></label><label>Email address<input value={user?.email||''} disabled/></label><button className="cp-primary-button" disabled={busy}><Save size={15}/> Save profile</button><button type="button" className="cp-text-button" onClick={()=>{pb?.authStore.clear();setSignedIn(false)}}><LogIn size={14}/> Logout</button></form>}
  </section>
}
