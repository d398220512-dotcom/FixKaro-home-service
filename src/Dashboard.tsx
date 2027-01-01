import { useState } from 'react'
import { pocketbase } from './lib/pocketbase'
import { X, ShieldCheck, ArrowRight } from 'lucide-react'

type AddressForm = { line1:string; line2:string; landmark:string; city:string; district:string; state:string; pincode:string }
type CustomerProfile = { fullName:string; phone:string }
const blankAddress:AddressForm = { line1:'',line2:'',landmark:'',city:'Hyderabad',district:'Hyderabad',state:'Telangana',pincode:'' }

function normalizePhone(value:string) {
  const digits=value.replace(/\D/g,'')
  if(digits.length===10)return '+91'+digits
  if(digits.length>=11&&digits.length<=15)return '+'+digits
  throw new Error('Enter a valid mobile number with country code.')
}
// Customer password accounts use a deterministic internal identity; the phone remains the visible login ID.
function phoneLoginEmail(phone:string) {
  return 'phone-'+phone.replace(/\D/g,'')+'@accounts.fixkaro.store'
}

export default function Dashboard({ role, onClose, onAuthenticated }: { role:'customer'; onClose:()=>void; onAuthenticated?:()=>void }) {
  const [mode,setMode]=useState<'login'|'signup'>('login')
  const [notice,setNotice]=useState('')
  const [name,setName]=useState('')
  const [identity,setIdentity]=useState('')
  const [password,setPassword]=useState('')
  const [confirmPassword,setConfirmPassword]=useState('')
  const [busy,setBusy]=useState(false)
  const [profileStage,setProfileStage]=useState(false)
  const [profileName,setProfileName]=useState('')
  const [profilePhone,setProfilePhone]=useState('')
  const [address,setAddress]=useState<AddressForm>(blankAddress)

  const requireClient=()=>{
    if(role!=='customer')throw new Error('Open the correct FixKaro portal.')
    if(!pocketbase)throw new Error('Customer login service is not configured. Please contact FixKaro support.')
    return pocketbase
  }

  const continueCustomer=async(profile?:Partial<CustomerProfile>)=>{
    const pb=requireClient()
    const result=await pb.send<CustomerProfile>('/api/fixkaro/customer/profile/ensure',{method:'POST'})
    const saved=await pb.collection('customer_addresses').getFullList({filter:`customer = "${pb.authStore.record?.id}"`,perPage:1})
    if(saved.length){onAuthenticated?.();return}
    setProfileName(profile?.fullName||result.fullName||String(pb.authStore.record?.name||''))
    setProfilePhone(profile?.phone||result.phone||String(pb.authStore.record?.phone||''))
    setNotice('')
    setProfileStage(true)
  }

  const googleLogin=()=>{
    if(!pocketbase){setNotice('PocketBase URL configured nahi hai. Hosting environment mein VITE_POCKETBASE_URL set karein.');return}
    setBusy(true);setNotice('')
    pocketbase.collection('users').authWithOAuth2({provider:'google',createData:{role:'customer'}})
      .then(async auth=>{
        if(auth.record.role!=='customer'){pocketbase?.authStore.clear();throw new Error('This Google account does not have Customer access.')}
        await continueCustomer({fullName:auth.record.name||'',phone:auth.record.phone||''})
      })
      .catch(error=>setNotice(error instanceof Error?error.message:'Google sign-in complete nahi ho saka.'))
      .finally(()=>setBusy(false))
  }

  const submit=async(event:React.FormEvent)=>{
    event.preventDefault();setNotice('');setBusy(true)
    try{
      const pb=requireClient()
      const phone=normalizePhone(identity)
      const email=phoneLoginEmail(phone)
      if(mode==='signup'){
        if(!name.trim())throw new Error('Enter your full name.')
        if(password.length<8)throw new Error('Password must be at least 8 characters.')
        if(password!==confirmPassword)throw new Error('Password aur Confirm Password match nahi karte.')
        await pb.collection('users').create({email,username:phone.replace(/\\D/g,''),password,passwordConfirm:confirmPassword,emailVisibility:false,name:name.trim(),phone,role:'customer'})
        await pb.collection('users').authWithPassword(email,password)
      }else{
        try{await pb.collection('users').authWithPassword(identity.trim(),password)}
        catch{try{await pb.collection('users').authWithPassword(phone.replace(/\\D/g,''),password)}
          catch{await pb.collection('users').authWithPassword(email,password)}}
      }
      const user=pb.authStore.record as {role?:string;name?:string;phone?:string}|null
      if(user?.role!=='customer'){pb.authStore.clear();throw new Error('This account does not have Customer access.')}
      await continueCustomer({fullName:user.name||name,phone:user.phone||phone})
    }catch(error){setNotice(error instanceof Error?error.message:'Login / account creation could not be completed.')}
    finally{setBusy(false)}
  }

  const saveProfile=async(event:React.FormEvent)=>{
    event.preventDefault();setNotice('');setBusy(true)
    try{
      const pb=requireClient()
      const phone=normalizePhone(profilePhone)
      if(!profileName.trim())throw new Error('Enter your full name.')
      if(!address.line1.trim()||!address.city.trim()||!address.state.trim()||!/^\d{6}$/.test(address.pincode))throw new Error('Complete house address, city, state and six-digit PIN code.')
      await pb.send('/api/fixkaro/customer/profile',{method:'PATCH',body:{fullName:profileName.trim(),phone}})
      const saved=await pb.collection('customer_addresses').getFullList({filter:`customer = "${pb.authStore.record?.id}"`,perPage:1})
      if(!saved.length)await pb.collection('customer_addresses').create({
        customer:pb.authStore.record?.id,label:'Home',recipientName:profileName.trim(),phone,
        line1:address.line1.trim(),line2:address.line2.trim(),landmark:address.landmark.trim(),
        city:address.city.trim(),district:address.district.trim(),state:address.state.trim(),pincode:address.pincode,isDefault:true
      })
      onAuthenticated?.()
    }catch(error){setNotice(error instanceof Error?error.message:'Customer profile save nahi hua.')}
    finally{setBusy(false)}
  }

  if(profileStage)return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="profile-title" style={card}>
    <button type="button" onClick={()=>{pocketbase?.authStore.clear();setProfileStage(false)}} aria-label="Close" style={close}><X size={19}/></button>
    <div style={eyebrow}>FIXKARO · CUSTOMER PROFILE</div><h2 id="profile-title" style={heading}>Complete your account</h2>
    <p style={muted}>Add your contact details and home address once. You can update them later in your Customer Dashboard.</p>
    {notice&&<p role="alert" style={noticeStyle}>{notice}</p>}
    <form onSubmit={saveProfile}>
      <label style={label}>Full Name<input required value={profileName} onChange={e=>setProfileName(e.target.value)} style={field}/></label>
      <label style={label}>Mobile Number<input required type="tel" value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} placeholder="+91XXXXXXXXXX" style={field}/></label>
      <label style={label}>House / Flat / Street<input required value={address.line1} onChange={e=>setAddress(v=>({...v,line1:e.target.value}))} style={field}/></label>
      <label style={label}>Address line 2 (optional)<input value={address.line2} onChange={e=>setAddress(v=>({...v,line2:e.target.value}))} style={field}/></label>
      <label style={label}>Landmark (optional)<input value={address.landmark} onChange={e=>setAddress(v=>({...v,landmark:e.target.value}))} style={field}/></label>
      <label style={label}>City<input required value={address.city} onChange={e=>setAddress(v=>({...v,city:e.target.value}))} style={field}/></label>
      <label style={label}>District<input value={address.district} onChange={e=>setAddress(v=>({...v,district:e.target.value}))} style={field}/></label>
      <label style={label}>State<input required value={address.state} onChange={e=>setAddress(v=>({...v,state:e.target.value}))} style={field}/></label>
      <label style={label}>PIN Code<input required inputMode="numeric" maxLength={6} value={address.pincode} onChange={e=>setAddress(v=>({...v,pincode:e.target.value.replace(/\D/g,'').slice(0,6)}))} style={field}/></label>
      <button type="submit" disabled={busy} style={primary}>{busy?'Saving profile…':'Save profile & continue'} <ArrowRight size={17}/></button>
    </form>
  </div>

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={card}>
    <button type="button" onClick={onClose} aria-label="Close" style={close}><X size={19}/></button>
    <div style={eyebrow}>FIXKARO · YOUR HOME, OUR CARE</div><h2 id="auth-title" style={heading}>Welcome to FixKaro</h2>
    <p style={muted}>Login or create your account to continue.</p>
    <div style={switcher}>
      <button type="button" onClick={()=>{setMode('login');setNotice('')}} style={modeStyle(mode==='login')}>Login</button>
      <button type="button" onClick={()=>{setMode('signup');setNotice('')}} style={modeStyle(mode==='signup')}>Sign Up</button>
    </div>
    <form onSubmit={submit}>
      {mode==='signup'&&<label style={label}>Full Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>}
      <label style={label}>WhatsApp Mobile Number<input required value={identity} onChange={e=>setIdentity(e.target.value)} type="tel" placeholder="+91 XXXXX XXXXX" style={field}/></label>
      <label style={label}>Password<input required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} type="password" minLength={mode==='signup'?8:1} placeholder={mode==='signup'?"At least 8 characters":"Enter your password"} style={field}/></label>
      {mode==='signup'&&<label style={label}>Confirm Password<input required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} type="password" placeholder="Re-enter password" style={field}/></label>}
      <button type="submit" disabled={busy} style={primary}>{busy?(mode==='login'?'Signing in…':'Creating account…'):(mode==='login'?'Login':'Create Account')} <ArrowRight size={17}/></button>
    </form>
    {notice&&<p role="alert" style={noticeStyle}>{notice}</p>}
    <div style={separator}><span/> OR <span/></div>
    <button type="button" onClick={googleLogin} disabled={busy} style={google}>{busy?'Connecting to Google…':'G  Continue with Google'}</button>
    <div style={security}><ShieldCheck size={17} color="#f07824"/><span>Secure access with Google and PocketBase authentication.</span></div>
  </div>
}

const card:React.CSSProperties={position:'relative',width:'min(520px,94vw)',maxHeight:'92vh',overflowY:'auto',background:'#fff',color:'#252a31',borderRadius:22,padding:24,boxSizing:'border-box',boxShadow:'0 24px 80px rgba(28,35,45,.22)'}
const close:React.CSSProperties={position:'absolute',right:18,top:18,border:0,background:'#f3f4f6',borderRadius:10,padding:9,cursor:'pointer'}
const eyebrow:React.CSSProperties={color:'#f07824',fontWeight:800,letterSpacing:1,fontSize:12}
const heading:React.CSSProperties={fontSize:30,margin:'10px 40px 5px 0'}
const muted:React.CSSProperties={color:'#68717d',marginTop:0}
const label:React.CSSProperties={display:'block',fontSize:13,fontWeight:700,marginBottom:13}
const field:React.CSSProperties={display:'block',width:'100%',boxSizing:'border-box',marginTop:7,padding:'13px 12px',border:'1px solid #dfe3e8',borderRadius:10,fontSize:14,outlineColor:'#f07824'}
const primary:React.CSSProperties={width:'100%',display:'flex',justifyContent:'center',alignItems:'center',gap:8,border:0,borderRadius:11,padding:14,background:'#f07824',color:'#fff',fontWeight:800,fontSize:15,cursor:'pointer'}
const google:React.CSSProperties={...primary,background:'#fff',color:'#303640',border:'1px solid #dfe3e8'}
const noticeStyle:React.CSSProperties={padding:12,background:'#fff4eb',color:'#8b481c',borderRadius:10,fontSize:13,lineHeight:1.5}
const switcher:React.CSSProperties={display:'flex',background:'#f2f3f5',borderRadius:11,padding:4,marginBottom:18}
const modeStyle=(active:boolean):React.CSSProperties=>({flex:1,border:0,borderRadius:8,padding:11,background:active?'#f07824':'transparent',color:active?'#fff':'#59616c',fontWeight:700,cursor:'pointer'})
const separator:React.CSSProperties={display:'flex',alignItems:'center',gap:10,margin:'16px 0',color:'#89909a',fontSize:12}
const security:React.CSSProperties={display:'flex',gap:8,alignItems:'center',color:'#69727d',fontSize:12,marginTop:16}
