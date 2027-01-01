import { useState } from 'react'
import { pocketbase } from './lib/pocketbase'
import ShowPassword from './ShowPassword'
import { requestPasswordReset } from './services/auth'
import { authErrorMessage, loginCustomer, normalizePhone, signUpCustomer } from './services/customerAuth'
import { X, UserRound, Wrench, ShieldCheck, ArrowRight } from 'lucide-react'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'

export default function Dashboard({ role, onClose, onCustomerSignedIn }: { role: Role; onClose: () => void; onCustomerSignedIn: () => void }) {
  const [activeRole, setActiveRole] = useState<'customer' | 'mechanic'>(role === 'mechanic' ? 'mechanic' : 'customer')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [identity, setIdentity] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [googleLoading, setGoogleLoading] = useState(false)

  // Keep the OAuth popup creation directly inside the synchronous click event.
  // PocketBase opens its popup before async work; async handlers can lose browser user activation.
  const handleGoogleLogin = () => {
    if (activeRole !== 'customer') {
      setNotice('Mechanic Google access abhi enable nahi hai. Mechanic account approval aur secure role assignment ke baad enable hoga.');
      return;
    }
    if (!pocketbase) {
      setNotice('PocketBase URL configured nahi hai. Hosting environment mein VITE_POCKETBASE_URL set karein.');
      return;
    }
    const pb = pocketbase;
    setGoogleLoading(true);
    setNotice('');
    pb.collection('users').authWithOAuth2({
      provider: 'google',
      createData: { role: 'customer' },
    }).then((auth) => {
      if (auth.record.role !== 'customer') {
        pb.authStore.clear();
        setNotice('Yeh Google account Customer portal ke liye authorized nahi hai. Sahi portal se login karein.');
        return;
      }
      onCustomerSignedIn();
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Google login complete nahi ho saka.';
      setNotice(message);
    }).finally(() => {
      setGoogleLoading(false);
    });
  }

  const isCustomer = activeRole === 'customer'
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase) {
      setNotice('PocketBase connection configured nahi hai. Please contact support.')
      return
    }
    if (!isCustomer && mode === 'signup') {
      setNotice('Naya mechanic account FixKaro Owner verification ke baad kholte hain. FixKaro support se sampark karein.')
      return
    }
    if (mode === 'signup') {
      if (!name.trim()) { setNotice('Apna poora naam enter karein.'); return }
      if (!normalizePhone(phone)) { setNotice('Sahi mobile number enter karein, jaise 98765 43210.'); return }
      if (password.length < 8) { setNotice('Password kam se kam 8 characters ka hona chahiye.'); return }
      if (password !== confirmPassword) { setNotice('Password aur Confirm Password match nahi karte.'); return }
    }
    setBusy(true)
    try {
      if (isCustomer) {
        if (mode === 'signup') await signUpCustomer({ fullName: name, email: identity, phone, password, passwordConfirm: confirmPassword })
        else await loginCustomer(identity, password)
        onCustomerSignedIn()
        return
      }
      const auth = await pocketbase.collection('users').authWithPassword(identity.trim().toLowerCase(), password)
      if (auth.record.role !== 'mechanic') {
        pocketbase.authStore.clear()
        throw new Error('Yeh account Service Partner account nahi hai.')
      }
      window.location.assign('/partner')
    } catch (error) {
      setNotice(authErrorMessage(error, mode))
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = async () => {
    setNotice('')
    if (!identity.trim()) { setNotice('Pehle upar apna email address enter karein.'); return }
    setBusy(true)
    try {
      await requestPasswordReset(identity.trim().toLowerCase())
      setNotice('Agar is email se account hai, to password badalne ka link bheja gaya hai. Inbox aur spam folder dekhein.')
    } catch (error) {
      setNotice(authErrorMessage(error, 'login'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={{ position:'relative', width:'min(520px, 94vw)', maxHeight:'92vh', overflowY:'auto', background:'#fff', color:'#252a31', borderRadius:22, padding:24, boxSizing:'border-box', boxShadow:'0 24px 80px rgba(28,35,45,.22)' }}>
    <button type="button" onClick={onClose} aria-label="Close" style={{ position:'absolute', right:18, top:18, border:0, background:'#f3f4f6', borderRadius:10, padding:9, cursor:'pointer' }}><X size={19}/></button>
    <div style={{ color:'#f07824', fontWeight:800, letterSpacing:1, fontSize:12 }}>FIXKARO · YOUR HOME, OUR CARE</div>
    <h2 id="auth-title" style={{ fontSize:30, margin:'10px 40px 5px 0' }}>{isCustomer ? 'Welcome to FixKaro' : 'Join FixKaro'}</h2>
    <p style={{ color:'#68717d', marginTop:0 }}>Login or create your account to continue.</p>

    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9, margin:'20px 0 14px' }}>
      <button type="button" onClick={() => { setActiveRole('customer'); setNotice('') }} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='customer'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='customer'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><UserRound size={18}/> Customer</button>
      <button type="button" onClick={() => window.location.assign('/partner')} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='mechanic'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='mechanic'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><Wrench size={18}/> Service Partner</button>
    </div>

    <div style={{ display:'flex', background:'#f2f3f5', borderRadius:11, padding:4, marginBottom:18 }}>
      <button type="button" onClick={() => { setMode('login'); setNotice('') }} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='login'?'#f07824':'transparent', color:mode==='login'?'white':'#59616c', fontWeight:700 }}>Login</button>
      <button type="button" onClick={() => { setMode('signup'); setNotice('') }} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='signup'?'#f07824':'transparent', color:mode==='signup'?'white':'#59616c', fontWeight:700 }}>Sign Up</button>
    </div>

    <form onSubmit={submit}>
      {mode==='signup' && <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Full Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>}
      <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Email Address<input required value={identity} onChange={e=>setIdentity(e.target.value)} type="email" autoComplete="email" placeholder="name@example.com" style={field}/></label>
      {mode==='signup' && isCustomer && <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>WhatsApp Mobile Number<input required value={phone} onChange={e=>setPhone(e.target.value)} type="tel" autoComplete="tel" placeholder="98765 43210" style={field}/></label>}
      <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Password<input required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} type={show?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} placeholder="At least 8 characters" style={field}/></label>
      {mode==='signup' && <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Confirm Password<input required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} type={show?'text':'password'} autoComplete="new-password" placeholder="Re-enter password" style={field}/></label>}
      <ShowPassword on={show} onChange={setShow} />
      <button type="submit" disabled={busy} style={{ width:'100%', display:'flex', justifyContent:'center', alignItems:'center', gap:8, border:0, borderRadius:11, padding:14, background:'#f07824', color:'#fff', fontWeight:800, fontSize:15, cursor:busy?'wait':'pointer', opacity:busy?.7:1 }}>{busy?'Please wait…':mode==='login'?'Login':'Create Account'} <ArrowRight size={17}/></button>
      {mode==='login' && <button type="button" disabled={busy} onClick={resetPassword} style={{ display:'block', margin:'8px auto 0', minHeight:44, padding:'0 12px', border:0, background:'none', color:'#c2570c', fontWeight:700, fontSize:15, cursor:'pointer' }}>Password bhool gaye?</button>}
    </form>
    {notice && <p role="status" style={{ padding:12, background:'#fff4eb', color:'#8b481c', borderRadius:10, fontSize:13, lineHeight:1.5 }}>{notice}</p>}
    <div style={{ display:'flex', alignItems:'center', gap:10, margin:'16px 0', color:'#89909a', fontSize:12 }}><span style={{height:1,background:'#e5e7eb',flex:1}}/> OR <span style={{height:1,background:'#e5e7eb',flex:1}}/></div>
    <button type="button" onClick={handleGoogleLogin} disabled={googleLoading || activeRole !== 'customer'} style={{ width:'100%', display:'flex', justifyContent:'center', alignItems:'center', gap:10, border:'1px solid #dfe3e8', borderRadius:11, padding:13, background:'#fff', color:'#303640', fontWeight:700, fontSize:14, cursor:googleLoading || activeRole !== 'customer' ? 'not-allowed' : 'pointer', opacity:activeRole !== 'customer' ? .55 : 1 }}><span style={{fontSize:18,fontWeight:800,color:'#4285f4'}}>G</span>{googleLoading ? 'Connecting to Google…' : 'Continue with Google'}</button>
    {activeRole === 'mechanic' && <p style={{fontSize:12,color:'#8b481c',background:'#fff4eb',padding:10,borderRadius:9}}>Mechanic Google login secure mechanic approval workflow ke baad activate hoga.</p>}
    <div style={{ display:'flex', gap:8, alignItems:'center', color:'#69727d', fontSize:12, marginTop:16 }}><ShieldCheck size={17} color="#f07824"/> Secure access. Customer Google sign-in uses PocketBase authentication; mechanic roles are not self-assigned.</div>
  </div>
}

const field: React.CSSProperties = { display:'block', width:'100%', boxSizing:'border-box', marginTop:7, padding:'13px 12px', border:'1px solid #dfe3e8', borderRadius:10, fontSize:14, outlineColor:'#f07824' }
