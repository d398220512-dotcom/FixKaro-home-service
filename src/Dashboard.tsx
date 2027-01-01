import { useState } from 'react'
import { pocketbase } from './lib/pocketbase'
import { X, UserRound, Wrench, ShieldCheck, ArrowRight } from 'lucide-react'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'
type CustomerProfile = { fullName: string; phone: string }
type AddressForm = { line1: string; line2: string; landmark: string; city: string; district: string; state: string; pincode: string }

const emptyAddress: AddressForm = { line1: '', line2: '', landmark: '', city: 'Hyderabad', district: 'Hyderabad', state: 'Telangana', pincode: '' }

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length === 10) return '+91' + digits
  if (digits.length >= 11 && digits.length <= 15) return '+' + digits
  throw new Error('Enter a valid mobile number with country code.')
}
function phoneLoginEmail(phone: string) {
  return 'phone-' + phone.replace(/\D/g, '') + '@accounts.fixkaro.store'
}

export default function Dashboard({ role, onClose, onAuthenticated }: { role: Role; onClose: () => void; onAuthenticated?: (role: 'customer' | 'mechanic') => void }) {
  const [activeRole, setActiveRole] = useState<'customer' | 'mechanic'>(role === 'mechanic' ? 'mechanic' : 'customer')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [profileStage, setProfileStage] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [address, setAddress] = useState<AddressForm>(emptyAddress)

  const isCustomer = activeRole === 'customer'
  const requireClient = () => {
    if (!pocketbase) throw new Error('Customer login service is not configured. Please contact FixKaro support.')
    return pocketbase
  }

  const continueCustomer = async (profile?: Partial<CustomerProfile>) => {
    const pb = requireClient()
    const result = await pb.send<CustomerProfile>('/api/fixkaro/customer/profile/ensure', { method: 'POST' })
    const fullName = profile?.fullName || result.fullName || String(pb.authStore.record?.name || '')
    const phone = profile?.phone || result.phone || String(pb.authStore.record?.phone || '')
    const savedAddresses = await pb.collection('customer_addresses').getFullList({ filter: `customer = "${pb.authStore.record?.id}"`, perPage: 1 })
    if (savedAddresses.length) {
      onAuthenticated?.('customer')
      return
    }
    setProfileName(fullName)
    setProfilePhone(phone)
    setNotice('')
    setProfileStage(true)
  }

  const handleGoogleLogin = () => {
    if (!pocketbase) {
      setNotice('PocketBase URL configured nahi hai. Hosting environment mein VITE_POCKETBASE_URL set karein.')
      return
    }
    const pb = pocketbase
    setBusy(true)
    setNotice('')
    pb.collection('users').authWithOAuth2({
      provider: 'google',
      createData: { role: activeRole === 'mechanic' ? 'mechanic' : 'customer' },
    }).then(async (auth) => {
      if (activeRole === 'mechanic') {
        if (auth.record.role !== 'mechanic') {
          pb.authStore.clear()
          throw new Error('This Google account is not eligible for Service Partner registration. Use an Owner-provisioned Service Partner account.')
        }
        await pb.send('/api/fixkaro/mechanics/register-google', {
          method: 'POST',
          body: { fullName: auth.record.name || name || auth.record.email?.split('@')[0] || 'Service Partner' },
        })
        await pb.collection('users').authRefresh()
        if (pb.authStore.record?.role !== 'mechanic') throw new Error('Service Partner role verification failed.')
        onAuthenticated?.('mechanic')
        return
      }
      if (auth.record.role !== 'customer') {
        pb.authStore.clear()
        throw new Error('This Google account is not authorized for the Customer portal.')
      }
      await continueCustomer({ fullName: auth.record.name || '', phone: auth.record.phone || '' })
    }).catch((error: unknown) => {
      setNotice(error instanceof Error ? error.message : 'Google sign-in complete nahi ho saka.')
    }).finally(() => setBusy(false))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    setBusy(true)
    try {
      const pb = requireClient()
      if (isCustomer) {
        const phone = normalizePhone(identity)
        const email = phoneLoginEmail(phone)
        if (mode === 'signup') {
          if (!name.trim()) throw new Error('Enter your full name.')
          if (password.length < 8) throw new Error('Password must be at least 8 characters.')
          if (password !== confirmPassword) throw new Error('Password aur Confirm Password match nahi karte.')
          try {
            await pb.collection('users').create({
              email, password, passwordConfirm: confirmPassword, emailVisibility: false,
              name: name.trim(), phone, role: 'customer',
            })
          } catch (error) {
            const message = error instanceof Error ? error.message : ''
            if (/unique|already|exists|validation/i.test(message)) throw new Error('This mobile number may already be registered. Please use Login or Google sign-in.')
            throw error
          }
        }
        if (mode === 'login') {
          try {
            await pb.collection('users').authWithPassword(identity.trim(), password)
          } catch {
            await pb.collection('users').authWithPassword(email, password)
          }
        } else {
          await pb.collection('users').authWithPassword(email, password)
        }
        const user = pb.authStore.record as { role?: string; name?: string; phone?: string } | null
        if (user?.role !== 'customer') {
          pb.authStore.clear()
          throw new Error('This account does not have Customer access.')
        }
        await continueCustomer({ fullName: user.name || name, phone: user.phone || phone })
        return
      }

      if (!identity.trim() || !password) throw new Error('Enter your registered email and password.')
      if (mode === 'signup') {
        if (!name.trim()) throw new Error('Enter your full name.')
        if (password.length < 8) throw new Error('Password must be at least 8 characters.')
        if (password !== confirmPassword) throw new Error('Password aur Confirm Password match nahi karte.')
        await pb.collection('users').create({
          email: identity.trim().toLowerCase(), password, passwordConfirm: confirmPassword,
          emailVisibility: false, name: name.trim(), role: 'mechanic',
        })
      }
      const auth = await pb.collection('users').authWithPassword(identity.trim().toLowerCase(), password)
      if (auth.record.role !== 'mechanic') {
        pb.authStore.clear()
        throw new Error('This account does not have Service Partner access.')
      }
      if (mode === 'signup') {
        await pb.send('/api/fixkaro/mechanics/register-google', { method: 'POST', body: { fullName: name.trim() } })
      }
      onAuthenticated?.('mechanic')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Login / account creation could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  const saveCustomerProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    setBusy(true)
    try {
      const pb = requireClient()
      const phone = normalizePhone(profilePhone)
      if (!profileName.trim()) throw new Error('Enter your full name.')
      if (!address.line1.trim() || !address.city.trim() || !address.state.trim() || !/^\d{6}$/.test(address.pincode)) {
        throw new Error('Complete house address, city, state and six-digit PIN code.')
      }
      await pb.send('/api/fixkaro/customer/profile', {
        method: 'PATCH',
        body: { fullName: profileName.trim(), phone },
      })
      const existing = await pb.collection('customer_addresses').getFullList({ filter: `customer = "${pb.authStore.record?.id}"`, perPage: 1 })
      if (!existing.length) {
        await pb.collection('customer_addresses').create({
          customer: pb.authStore.record?.id,
          label: 'Home',
          recipientName: profileName.trim(),
          phone,
          line1: address.line1.trim(),
          line2: address.line2.trim(),
          landmark: address.landmark.trim(),
          city: address.city.trim(),
          district: address.district.trim(),
          state: address.state.trim(),
          pincode: address.pincode,
          isDefault: true,
        })
      }
      onAuthenticated?.('customer')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Customer profile save nahi hua.')
    } finally {
      setBusy(false)
    }
  }

  if (profileStage) return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="profile-title" style={cardStyle}>
    <button type="button" onClick={() => { pocketbase?.authStore.clear(); setProfileStage(false) }} aria-label="Close" style={closeStyle}><X size={19}/></button>
    <div style={eyebrowStyle}>FIXKARO · CUSTOMER PROFILE</div>
    <h2 id="profile-title" style={headingStyle}>Complete your account</h2>
    <p style={mutedStyle}>Please add your contact and home address once. You can update it later from your Customer Dashboard.</p>
    {notice && <p role="alert" style={noticeStyle}>{notice}</p>}
    <form onSubmit={saveCustomerProfile}>
      <label style={labelStyle}>Full Name<input required value={profileName} onChange={e=>setProfileName(e.target.value)} style={field}/></label>
      <label style={labelStyle}>Mobile Number<input required type="tel" value={profilePhone} onChange={e=>setProfilePhone(e.target.value)} placeholder="+91XXXXXXXXXX" style={field}/></label>
      <label style={labelStyle}>House / Flat / Street<input required value={address.line1} onChange={e=>setAddress(v=>({...v,line1:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>Address line 2 (optional)<input value={address.line2} onChange={e=>setAddress(v=>({...v,line2:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>Landmark (optional)<input value={address.landmark} onChange={e=>setAddress(v=>({...v,landmark:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>City<input required value={address.city} onChange={e=>setAddress(v=>({...v,city:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>District<input value={address.district} onChange={e=>setAddress(v=>({...v,district:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>State<input required value={address.state} onChange={e=>setAddress(v=>({...v,state:e.target.value}))} style={field}/></label>
      <label style={labelStyle}>PIN Code<input required inputMode="numeric" maxLength={6} value={address.pincode} onChange={e=>setAddress(v=>({...v,pincode:e.target.value.replace(/\D/g,'').slice(0,6)}))} style={field}/></label>
      <button type="submit" disabled={busy} style={primaryButton}>{busy?'Saving profile…':'Save profile & continue'} <ArrowRight size={17}/></button>
    </form>
  </div>

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={cardStyle}>
    <button type="button" onClick={onClose} aria-label="Close" style={closeStyle}><X size={19}/></button>
    <div style={eyebrowStyle}>FIXKARO · YOUR HOME, OUR CARE</div>
    <h2 id="auth-title" style={headingStyle}>{isCustomer ? 'Welcome to FixKaro' : 'Service Partner Login'}</h2>
    <p style={mutedStyle}>Login or create your account to continue.</p>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9,margin:'20px 0 14px'}}>
      <button type="button" onClick={()=>{setActiveRole('customer');setNotice('')}} style={roleButton(activeRole==='customer')}><UserRound size={18}/> Customer</button>
      <button type="button" onClick={()=>{setActiveRole('mechanic');setNotice('')}} style={roleButton(activeRole==='mechanic')}><Wrench size={18}/> Service Partner</button>
    </div>
    <div style={{display:'flex',background:'#f2f3f5',borderRadius:11,padding:4,marginBottom:18}}>
      <button type="button" onClick={()=>{setMode('login');setNotice('')}} style={modeButton(mode==='login')}>Login</button>
      <button type="button" onClick={()=>{setMode('signup');setNotice('')}} style={modeButton(mode==='signup')}>Sign Up</button>
    </div>
    <form onSubmit={submit}>
      {mode==='signup' && <label style={labelStyle}>Full Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>}
      <label style={labelStyle}>{isCustomer?'WhatsApp Mobile Number':'Email Address'}<input required value={identity} onChange={e=>setIdentity(e.target.value)} type={isCustomer?'tel':'email'} placeholder={isCustomer?'+91 XXXXX XXXXX':'name@example.com'} style={field}/></label>
      <label style={labelStyle}>Password<input required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="At least 8 characters" style={field}/></label>
      {mode==='signup' && <label style={labelStyle}>Confirm Password<input required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} type="password" placeholder="Re-enter password" style={field}/></label>}
      <button type="submit" disabled={busy} style={primaryButton}>{busy?(mode==='login'?'Signing in…':'Creating account…'):(mode==='login'?'Login':'Create Account')} <ArrowRight size={17}/></button>
    </form>
    {notice && <p role="alert" style={noticeStyle}>{notice}</p>}
    <div style={{display:'flex',alignItems:'center',gap:10,margin:'16px 0',color:'#89909a',fontSize:12}}><span style={{height:1,background:'#e5e7eb',flex:1}}/> OR <span style={{height:1,background:'#e5e7eb',flex:1}}/></div>
    <button type="button" onClick={handleGoogleLogin} disabled={busy} style={googleButton}><span style={{fontSize:18,fontWeight:800,color:'#4285f4'}}>G</span>{busy?'Connecting…':'Continue with Google'}</button>
    <div style={securityStyle}><ShieldCheck size={17} color="#f07824"/><span>Secure access with PocketBase authentication. Service Partner access requires Owner approval.</span></div>
  </div>
}

const cardStyle: React.CSSProperties = { position:'relative', width:'min(520px, 94vw)', maxHeight:'92vh', overflowY:'auto', background:'#fff', color:'#252a31', borderRadius:22, padding:24, boxSizing:'border-box', boxShadow:'0 24px 80px rgba(28,35,45,.22)' }
const closeStyle: React.CSSProperties = { position:'absolute', right:18, top:18, border:0, background:'#f3f4f6', borderRadius:10, padding:9, cursor:'pointer' }
const eyebrowStyle: React.CSSProperties = { color:'#f07824', fontWeight:800, letterSpacing:1, fontSize:12 }
const headingStyle: React.CSSProperties = { fontSize:30, margin:'10px 40px 5px 0' }
const mutedStyle: React.CSSProperties = { color:'#68717d', marginTop:0 }
const labelStyle: React.CSSProperties = { display:'block', fontSize:13, fontWeight:700, marginBottom:13 }
const field: React.CSSProperties = { display:'block', width:'100%', boxSizing:'border-box', marginTop:7, padding:'13px 12px', border:'1px solid #dfe3e8', borderRadius:10, fontSize:14, outlineColor:'#f07824' }
const primaryButton: React.CSSProperties = { width:'100%', display:'flex', justifyContent:'center', alignItems:'center', gap:8, border:0, borderRadius:11, padding:14, background:'#f07824', color:'#fff', fontWeight:800, fontSize:15, cursor:'pointer' }
const googleButton: React.CSSProperties = { ...primaryButton, background:'#fff', color:'#303640', border:'1px solid #dfe3e8' }
const noticeStyle: React.CSSProperties = { padding:12, background:'#fff4eb', color:'#8b481c', borderRadius:10, fontSize:13, lineHeight:1.5 }
const securityStyle: React.CSSProperties = { display:'flex', gap:8, alignItems:'center', color:'#69727d', fontSize:12, marginTop:16 }
const roleButton = (active:boolean): React.CSSProperties => ({display:'flex',justifyContent:'center',alignItems:'center',gap:8,padding:12,borderRadius:11,border:active?'2px solid #f07824':'1px solid #e1e4e8',background:active?'#fff4eb':'#fff',color:'#303640',fontWeight:700,cursor:'pointer'})
const modeButton = (active:boolean): React.CSSProperties => ({flex:1,border:0,borderRadius:8,padding:11,background:active?'#f07824':'transparent',color:active?'white':'#59616c',fontWeight:700,cursor:'pointer'})
