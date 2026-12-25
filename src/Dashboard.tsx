import { useState } from 'react'
import { X, UserRound, Wrench, ShieldCheck, ArrowRight, Mail } from 'lucide-react'
import { pocketbase } from './lib/pocketbase'
import { requestEmailOtp, verifyEmailOtp } from './services/auth'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'

export default function Dashboard({ role, onClose, onAuthenticated }: { role: Role; onClose: () => void; onAuthenticated?: (role: 'customer' | 'mechanic') => void }) {
  const [activeRole, setActiveRole] = useState<'customer' | 'mechanic'>(role === 'mechanic' ? 'mechanic' : 'customer')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const isCustomer = activeRole === 'customer'
  const resetFlow = (nextMode: 'login' | 'signup' = mode) => {
    setMode(nextMode); setOtpSent(false); setOtp(''); setNotice('')
  }

  const sendCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase) { setNotice('PocketBase URL configured nahi hai.'); return }
    if (mode === 'signup' && name.trim().length < 2) { setNotice('Apna poora naam enter karein.'); return }
    if (mode === 'signup' && activeRole === 'mechanic' && !dateOfBirth) { setNotice('Mechanic registration ke liye date of birth zaroori hai.'); return }
    if (mode === 'signup' && activeRole === 'mechanic') { const dob = new Date(dateOfBirth + 'T00:00:00'); const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 18); if (Number.isNaN(dob.getTime()) || dob > cutoff) { setNotice('Mechanic registration ke liye age kam se kam 18 saal honi chahiye.'); return } }
    setBusy(true)
    try {
      await requestEmailOtp({ email, purpose: mode, role: activeRole, fullName: name.trim(), dateOfBirth })
      setOtpSent(true)
      setNotice('6-digit OTP aapke email par bhej diya gaya hai. Inbox aur Spam check karein.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'OTP bheja nahi ja saka. Dobara koshish karein.')
    } finally { setBusy(false) }
  }

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    setBusy(true)
    try {
      const auth = await verifyEmailOtp({ email, otp, purpose: mode })
      const actualRole = auth.record.role
      if (actualRole !== activeRole) {
        pocketbase?.authStore.clear()
        throw new Error('Is email ka account doosre portal ke liye registered hai.')
      }
      if (activeRole === 'mechanic') {
        const status = pocketbase ? await pocketbase.send<{ approvalStatus: string }>('/api/fixkaro/mechanics/me/status', {}) : null
        setNotice(status?.approvalStatus === 'approved'
          ? 'Login successful. Mechanic dashboard khul raha hai.'
          : 'Email verify ho gaya. Mechanic account Owner approval ke liye Pending hai.')
      } else {
        setNotice('Email verify ho gaya. Customer dashboard khul raha hai.')
      }
      onAuthenticated?.(activeRole)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'OTP verify nahi ho saka.')
    } finally { setBusy(false) }
  }

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={{ position:'relative', width:'min(520px, 94vw)', maxHeight:'92vh', overflowY:'auto', background:'#fff', color:'#252a31', borderRadius:22, padding:24, boxSizing:'border-box', boxShadow:'0 24px 80px rgba(28,35,45,.22)' }}>
    <button type="button" onClick={onClose} aria-label="Close" style={{ position:'absolute', right:18, top:18, border:0, background:'#f3f4f6', borderRadius:10, padding:9, cursor:'pointer' }}><X size={19}/></button>
    <div style={{ color:'#f07824', fontWeight:800, letterSpacing:1, fontSize:12 }}>FIXKARO · YOUR HOME, OUR CARE</div>
    <h2 id="auth-title" style={{ fontSize:30, margin:'10px 40px 5px 0' }}>{isCustomer ? 'Welcome to FixKaro' : 'Join FixKaro'}</h2>
    <p style={{ color:'#68717d', marginTop:0 }}>Secure login with email OTP. Password ki zaroorat nahi.</p>

    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9, margin:'20px 0 14px' }}>
      <button type="button" onClick={() => { setActiveRole('customer'); resetFlow() }} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='customer'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='customer'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><UserRound size={18}/> Customer</button>
      <button type="button" onClick={() => { setActiveRole('mechanic'); resetFlow() }} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='mechanic'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='mechanic'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><Wrench size={18}/> Mechanic</button>
    </div>

    <div style={{ display:'flex', background:'#f2f3f5', borderRadius:11, padding:4, marginBottom:18 }}>
      <button type="button" onClick={() => resetFlow('login')} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='login'?'#f07824':'transparent', color:mode==='login'?'white':'#59616c', fontWeight:700 }}>Login</button>
      <button type="button" onClick={() => resetFlow('signup')} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='signup'?'#f07824':'transparent', color:mode==='signup'?'white':'#59616c', fontWeight:700 }}>Sign Up</button>
    </div>

    {!otpSent ? <form onSubmit={sendCode}>
      {mode==='signup' && <><label style={label}>Full Name<input required minLength={2} value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>{activeRole==='mechanic' && <label style={label}>Date of Birth (18+ required)<input required type="date" value={dateOfBirth} onChange={e=>setDateOfBirth(e.target.value)} max={new Date().toISOString().slice(0,10)} style={field}/></label>}</>}
      <label style={label}>Email Address<input required value={email} onChange={e=>setEmail(e.target.value)} type="email" autoComplete="email" placeholder="name@example.com" style={field}/></label>
      <button type="submit" disabled={busy} style={primary}>{busy?'Sending OTP…':'Send Email OTP'} <Mail size={17}/></button>
    </form> : <form onSubmit={verifyCode}>
      <p style={{fontSize:13,color:'#59616c'}}>OTP sent to <b>{email}</b></p>
      <label style={label}>6-digit Email OTP<input required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Enter OTP" style={field}/></label>
      <button type="submit" disabled={busy || otp.length!==6} style={primary}>{busy?'Verifying…':'Verify & Continue'} <ArrowRight size={17}/></button>
      <button type="button" disabled={busy} onClick={()=>{setOtpSent(false);setOtp('');setNotice('')}} style={{width:'100%',marginTop:10,padding:12,border:'1px solid #dfe3e8',borderRadius:10,background:'#fff',color:'#303640',fontWeight:700}}>Change email / Resend OTP</button>
    </form>}
    {notice && <p role="status" style={{ padding:12, background:'#fff4eb', color:'#8b481c', borderRadius:10, fontSize:13, lineHeight:1.5 }}>{notice}</p>}
    {activeRole === 'mechanic' && <p style={{fontSize:12,color:'#8b481c',background:'#fff4eb',padding:10,borderRadius:9}}>Mechanic signup ke baad KYC documents submit karne honge. Jobs Owner approval ke baad hi milenge.</p>}
    <div style={{ display:'flex', gap:8, alignItems:'center', color:'#69727d', fontSize:12, marginTop:16 }}><ShieldCheck size={17} color="#f07824"/> OTP verification is handled securely by FixKaro PocketBase.</div>
  </div>
}

const label: React.CSSProperties = { display:'block', fontSize:13, fontWeight:700, marginBottom:13 }
const field: React.CSSProperties = { display:'block', width:'100%', boxSizing:'border-box', marginTop:7, padding:'13px 12px', border:'1px solid #dfe3e8', borderRadius:10, fontSize:14, outlineColor:'#f07824' }
const primary: React.CSSProperties = { width:'100%', display:'flex', justifyContent:'center', alignItems:'center', gap:8, border:0, borderRadius:11, padding:14, background:'#f07824', color:'#fff', fontWeight:800, fontSize:15, cursor:'pointer' }
