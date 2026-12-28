import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { pocketbase } from './lib/pocketbase'
import MechanicDashboard from './MechanicDashboard'
import MechanicOnboarding from './MechanicOnboarding'
import IndiaLocationPicker from './IndiaLocationPicker'
import { ArrowLeft, ShieldCheck, Wrench, UserPlus } from 'lucide-react'
import './Workspaces.css'

type PortalState = 'checking' | 'signed-out' | 'pending' | 'approved' | 'blocked'
type Registration = { email:string; fullName:string; phone:string; address:string; city:string; pincode:string; serviceAreas:string; skills:string; experienceYears:number | '' }
const blankRegistration:Registration={email:'',fullName:'',phone:'',address:'',city:'Hyderabad',pincode:'',serviceAreas:'',skills:'',experienceYears:''}
const serviceSkillOptions=['AC Repair & Service','Refrigerator Repair','Washing Machine Repair','Electrician','Plumbing','RO & Water Purifier Repair','Carpenter','Painting','Home Cleaning','Other Home Repairs']

export default function MechanicPortal() {
  const [state, setState] = useState<PortalState>('checking')
  const [email, setEmail] = useState('')
  const [otpId, setOtpId] = useState('')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [pendingSection, setPendingSection] = useState<'Profile'|'Documents'>('Profile')
  const [mode,setMode]=useState<'login'|'register'>('login')
  const [registration,setRegistration]=useState<Registration>(blankRegistration)
  const [registrationCodeSent,setRegistrationCodeSent]=useState(false)
  const [registrationOtp,setRegistrationOtp]=useState('')
  const handleLocationChange=useCallback((location:{state:string;district:string;subdistrict:string;areas:string[]})=>{setRegistration(old=>({...old,city:location.district,serviceAreas:[location.state,location.district,location.subdistrict,...location.areas].filter(Boolean).join(' > ')}))},[])

  const checkSession = async () => {
    if (!pocketbase) { setNotice('Service Partner portal is not connected to PocketBase yet. Please contact FixKaro support.'); setState('signed-out'); return }
    const user = pocketbase.authStore.model as { id?: string; role?: string } | null
    if (!pocketbase.authStore.isValid || !user?.id) { setState('signed-out'); return }
    if (user.role !== 'mechanic') { pocketbase.authStore.clear(); setNotice('This account does not have Service Partner access.'); setState('signed-out'); return }
    try {
      const profile = await pocketbase.send<{approvalStatus:string;kycStatus:string}>('/api/fixkaro/service-partner/session',{method:'GET'})
      if (profile.approvalStatus === 'approved' && profile.kycStatus === 'approved') setState('approved')
      else if (profile.approvalStatus === 'pending' || profile.approvalStatus === 'approved') setState('pending')
      else setState('blocked')
    } catch { pocketbase.authStore.clear(); setNotice('Service Partner profile could not be verified. Please sign in again or contact FixKaro support.'); setState('signed-out') }
  }
  useEffect(() => { void checkSession() }, [])

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setNotice('')
    if (!pocketbase) { setNotice('PocketBase connection is not configured. Email login is unavailable.'); return }
    if (!email.trim()) { setNotice('Enter your registered email address.'); return }
    setBusy(true)
    try {
      const result = await pocketbase.collection('users').requestOTP(email.trim().toLowerCase())
      setOtpId(result.otpId); setOtp(''); setNotice('If this email belongs to a FixKaro Service Partner account, a one-time code has been sent. Check your inbox and spam folder.')
    } catch { setNotice('Could not request an email code. Please try again later.') }
    finally { setBusy(false) }
  }
  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setNotice('')
    if (!pocketbase || !otpId) return
    if (!/^\d{6}$/.test(otp)) { setNotice('Enter the 6-digit code sent to your email.'); return }
    setBusy(true)
    try { await pocketbase.collection('users').authWithOTP(otpId, otp); setOtpId(''); setOtp(''); await checkSession() }
    catch { pocketbase.authStore.clear(); setNotice('The code is incorrect or expired. Request a new code.'); setState('signed-out') }
    finally { setBusy(false) }
  }

  const updateRegistration=(key:keyof Registration,value:string|number)=>setRegistration(old=>({...old,[key]:value}))
  const requestRegistrationCode=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setNotice('')
    if(!pocketbase){setNotice('PocketBase connection is not configured. Registration is unavailable.');return}
    if(!/^\d{6}$/.test(registration.pincode)){setNotice('Enter a valid 6-digit PIN code.');return}
    if(!registration.city||!registration.serviceAreas){setNotice('Select your State, District and work areas from the location list.');return}
    if(!registration.skills.trim()){setNotice('Select at least one service skill.');return}
    setBusy(true)
    try{
      const result=await pocketbase.send<{ok:boolean;message:string}>('/api/fixkaro/service-partner/register/request-code',{method:'POST',body:registration})
      setRegistrationCodeSent(true);setRegistrationOtp('')
      setNotice(result.message||'If this email can be registered, a verification code will be sent.')
    }catch(e){setNotice(e instanceof Error?e.message:'Could not send verification code. Please try again.')}
    finally{setBusy(false)}
  }
  const verifyRegistrationCode=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setNotice('')
    if(!pocketbase)return
    if(!/^\d{6}$/.test(registrationOtp)){setNotice('Enter the 6-digit code sent to your email.');return}
    setBusy(true)
    try{
      const result=await pocketbase.send<{ok:boolean;registered:boolean;message:string}>('/api/fixkaro/service-partner/register/verify-code',{method:'POST',body:{email:registration.email.trim().toLowerCase(),code:registrationOtp}})
      setNotice(result.message||'Email verified. Your application has been submitted for Owner review.')
      setRegistrationCodeSent(false);setRegistration(blankRegistration);setRegistrationOtp('');setEmail(registration.email.trim().toLowerCase());setMode('login')
    }catch(e){setNotice(e instanceof Error?e.message:'Verification failed. Check the code or request a new one.')}
    finally{setBusy(false)}
  }
  const logout = () => { pocketbase?.authStore.clear(); setOtp(''); setOtpId(''); setNotice('You have been signed out safely.'); setState('signed-out') }

  if (state === 'checking') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><Wrench/></span><h1>FixKaro Service Partner</h1><p>Checking your secure session…</p></div></div>
  if (state === 'approved') return <MechanicDashboard onClose={logout}/>
  if (state === 'pending') return <div className="mechanic-auth-page"><main className="mechanic-auth-card"><span className="mechanic-auth-mark"><ShieldCheck/></span><span className="mechanic-auth-kicker">SERVICE PARTNER REGISTRATION</span><h1>Complete your profile & KYC</h1><p>Your application is waiting for Owner approval. Upload Aadhaar Card or PAN Card. Job access starts only after approval.</p><div className="workspace-tabs"><button className={pendingSection==='Profile'?'active':''} onClick={()=>setPendingSection('Profile')}>Profile</button><button className={pendingSection==='Documents'?'active':''} onClick={()=>setPendingSection('Documents')}>Aadhaar / PAN</button></div><MechanicOnboarding section={pendingSection}/><button className="workspace-primary" onClick={logout}>Sign out</button></main></div>
  if (state === 'blocked') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><ShieldCheck/></span><span className="mechanic-auth-kicker">SERVICE PARTNER ACCOUNT</span><h1>Access unavailable</h1><p>Your Service Partner profile is not approved for job access. Please contact FixKaro support.</p>{notice&&<p className="workspace-notice">{notice}</p>}<button className="workspace-primary" onClick={logout}>Sign out</button></div></div>

  return <div className="mechanic-auth-page">
    <a className="mechanic-auth-back" href="/"><ArrowLeft size={17}/> Back to FixKaro</a>
    <main className="mechanic-auth-card">
      <span className="mechanic-auth-mark"><Wrench/></span>
      <span className="mechanic-auth-kicker">SERVICE PARTNER WORKSPACE</span>
      <h1>{mode==='login'?'Service Partner Login':'Join FixKaro'}</h1>
      <p>{mode==='login'?'Sign in with the email address approved for your Service Partner account.':'Submit your details. Verify your email with OTP; Owner will review your application.'}</p>
      <div className="workspace-tabs"><button className={mode==='login'?'active':''} onClick={()=>{setMode('login');setNotice('');setOtpId('')}}>Login</button><button className={mode==='register'?'active':''} onClick={()=>{setMode('register');setNotice('');setOtpId('')}}><UserPlus size={14}/> Register</button></div>
      {mode==='login' ? (!otpId ? <form onSubmit={requestCode}>
        <label>Registered email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required/></label>
        {notice&&<p className="workspace-notice" role="alert">{notice}</p>}
        <button className="workspace-primary" type="submit" disabled={busy}>{busy?'Sending code…':'Send login code to email'}</button>
      </form>:<form onSubmit={verifyCode}>
        <p className="workspace-notice">Enter the 6-digit code sent to <b>{email}</b>.</p>
        <label>Email verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="6-digit code" required/></label>
        {notice&&<p className="workspace-notice" role="alert">{notice}</p>}
        <button className="workspace-primary" type="submit" disabled={busy}>{busy?'Verifying…':'Verify code & sign in'}</button>
        <button className="text-link" type="button" onClick={()=>{setOtpId('');setOtp('');setNotice('')}}>Change email / request a new code</button>
      </form>) : (!registrationCodeSent ? <form onSubmit={requestRegistrationCode}>
        <label>Full name<input value={registration.fullName} onChange={e=>updateRegistration('fullName',e.target.value)} autoComplete="name" required maxLength={120}/></label>
        <label>Email address<input type="email" value={registration.email} onChange={e=>updateRegistration('email',e.target.value)} autoComplete="email" placeholder="name@example.com" required/></label>
        <label>Mobile number (no mobile OTP)<input type="tel" inputMode="tel" value={registration.phone} onChange={e=>updateRegistration('phone',e.target.value)} placeholder="+91 98765 43210" required/></label>
        <label>Full address<textarea value={registration.address} onChange={e=>updateRegistration('address',e.target.value)} required maxLength={500}/></label>
        <IndiaLocationPicker onChange={handleLocationChange}/>
        <label>PIN code<input type="text" inputMode="numeric" minLength={6} maxLength={6} pattern="[0-9]{6}" title="Enter a 6-digit PIN code" value={registration.pincode} onChange={e=>updateRegistration('pincode',e.target.value.replace(/\D/g,'').slice(0,6))} required/></label>
        <fieldset className="mechanic-skill-picker"><legend>Skills / services you can do</legend><p>Select all services you can provide.</p><div>{serviceSkillOptions.map(skill=><label key={skill}><input type="checkbox" checked={registration.skills.split(',').map(x=>x.trim()).includes(skill)} onChange={e=>{const selected=registration.skills.split(',').map(x=>x.trim()).filter(Boolean);const next=e.target.checked?[...selected,skill]:selected.filter(x=>x!==skill);updateRegistration('skills',next.join(', '))}}/><span>{skill}</span></label>)}</div></fieldset>
        <label>Work experience (years)<input type="number" min={0} max={60} value={registration.experienceYears} placeholder="Enter years (e.g. 2)" onChange={e=>updateRegistration('experienceYears',e.target.value===''?'':Number(e.target.value))}/></label>
        {notice&&<p className="workspace-notice" role="alert">{notice}</p>}
        <button className="workspace-primary" type="submit" disabled={busy}>{busy?'Sending OTP…':'Verify email & submit application'}</button>
      </form> : <form onSubmit={verifyRegistrationCode}>
        <p className="workspace-notice">Enter the 6-digit code sent to <b>{registration.email}</b>. This is email verification only; your mobile number is for Owner contact.</p>
        <label>Email verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={registrationOtp} onChange={e=>setRegistrationOtp(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="6-digit code" required/></label>
        {notice&&<p className="workspace-notice" role="alert">{notice}</p>}
        <button className="workspace-primary" type="submit" disabled={busy}>{busy?'Verifying…':'Verify email & submit application'}</button>
        <button className="text-link" type="button" onClick={()=>{setRegistrationCodeSent(false);setRegistrationOtp('');setNotice('')}}>Edit registration details</button>
      </form>)}
      <div className="mechanic-auth-security"><ShieldCheck size={17}/><span>Only Owner-approved Service Partners can access customer jobs.</span></div>
      <p className="mechanic-auth-help">Your mobile number is shared with FixKaro Owner for application review and contact. No mobile OTP is used.</p>
    </main>
  </div>
}
