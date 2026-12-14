import { useState } from 'react'
import { X, UserRound, Wrench, ShieldCheck, ArrowRight, LockKeyhole } from 'lucide-react'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'

export default function Dashboard({ role, onClose }: { role: Role; onClose: () => void }) {
  const isPrivileged = role === 'owner' || role === 'employee'
  const [activeRole, setActiveRole] = useState<'customer' | 'mechanic'>(role === 'mechanic' ? 'mechanic' : 'customer')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const currentRole = isPrivileged ? role : activeRole
  const isCustomer = currentRole === 'customer'
  const roleTitle = currentRole === 'owner' ? 'Owner' : currentRole === 'employee' ? 'Employee' : currentRole === 'mechanic' ? 'Mechanic' : 'Customer'

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    if (!isPrivileged && mode === 'signup' && password !== confirmPassword) {
      setNotice('Password aur Confirm Password match nahi karte.')
      return
    }
    setNotice(isPrivileged
      ? roleTitle + ' authentication abhi connect nahi hai. Bina verified credentials ke dashboard access nahi diya jayega.'
      : 'Login / Sign Up screen ready hai. Account authentication next step mein connect hoga. Abhi verified login ke bina dashboard nahi khulega.')
  }

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={{ position:'relative', width:'min(520px, 94vw)', maxHeight:'92vh', overflowY:'auto', background:'#fff', color:'#252a31', borderRadius:22, padding:24, boxSizing:'border-box', boxShadow:'0 24px 80px rgba(28,35,45,.22)' }}>
    <button type="button" onClick={onClose} aria-label="Close" style={{ position:'absolute', right:18, top:18, border:0, background:'#f3f4f6', borderRadius:10, padding:9, cursor:'pointer' }}><X size={19}/></button>
    <div style={{ color:'#f07824', fontWeight:800, letterSpacing:1, fontSize:12 }}>FIXKARO · YOUR HOME, OUR CARE</div>
    <h2 id="auth-title" style={{ fontSize:30, margin:'10px 40px 5px 0' }}>{isPrivileged ? roleTitle + ' Login' : 'Welcome to FixKaro'}</h2>
    <p style={{ color:'#68717d', marginTop:0 }}>{isPrivileged ? 'Authorized ' + roleTitle.toLowerCase() + ' access only.' : 'Login or create your account to continue.'}</p>

    {!isPrivileged && <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9, margin:'20px 0 14px' }}>
      <button type="button" onClick={() => { setActiveRole('customer'); setNotice('') }} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='customer'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='customer'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><UserRound size={18}/> Customer</button>
      <button type="button" onClick={() => { setActiveRole('mechanic'); setNotice('') }} style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, padding:12, borderRadius:11, border:activeRole==='mechanic'?'2px solid #f07824':'1px solid #e1e4e8', background:activeRole==='mechanic'?'#fff4eb':'#fff', color:'#303640', fontWeight:700 }}><Wrench size={18}/> Mechanic</button>
    </div>}

    {!isPrivileged && <div style={{ display:'flex', background:'#f2f3f5', borderRadius:11, padding:4, marginBottom:18 }}>
      <button type="button" onClick={() => { setMode('login'); setNotice('') }} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='login'?'#f07824':'transparent', color:mode==='login'?'white':'#59616c', fontWeight:700 }}>Login</button>
      <button type="button" onClick={() => { setMode('signup'); setNotice('') }} style={{ flex:1, border:0, borderRadius:8, padding:11, background:mode==='signup'?'#f07824':'transparent', color:mode==='signup'?'white':'#59616c', fontWeight:700 }}>Sign Up</button>
    </div>}

    <form onSubmit={submit}>
      {!isPrivileged && mode==='signup' && <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Full Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>}
      <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>{isPrivileged ? 'Authorized Email Address' : isCustomer ? 'WhatsApp Mobile Number' : 'Email Address'}<input required value={identity} onChange={e=>setIdentity(e.target.value)} type={isCustomer && !isPrivileged?'tel':'email'} placeholder={isCustomer && !isPrivileged?'+91 XXXXX XXXXX':'name@example.com'} style={field}/></label>
      <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Password<input required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="At least 8 characters" style={field}/></label>
      {!isPrivileged && mode==='signup' && <label style={{ display:'block', fontSize:13, fontWeight:700, marginBottom:13 }}>Confirm Password<input required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} type="password" placeholder="Re-enter password" style={field}/></label>}
      <button type="submit" style={{ width:'100%', display:'flex', justifyContent:'center', alignItems:'center', gap:8, border:0, borderRadius:11, padding:14, background:'#f07824', color:'#fff', fontWeight:800, fontSize:15, cursor:'pointer' }}>{isPrivileged ? 'Secure Login' : mode==='login'?'Login':'Create Account'} <ArrowRight size={17}/></button>
    </form>
    {notice && <p role="status" style={{ padding:12, background:'#fff4eb', color:'#8b481c', borderRadius:10, fontSize:13, lineHeight:1.5 }}>{notice}</p>}
    <div style={{ display:'flex', gap:8, alignItems:'center', color:'#69727d', fontSize:12, marginTop:16 }}><ShieldCheck size={17} color="#f07824"/> <span>{isPrivileged ? 'Private staff portal. Authentication must be verified before dashboard access.' : 'Dashboard access remains locked until authentication is connected.'}</span></div>
  </div>
}

const field: React.CSSProperties = { display:'block', width:'100%', boxSizing:'border-box', marginTop:7, padding:'13px 12px', border:'1px solid #dfe3e8', borderRadius:10, fontSize:14, outlineColor:'#f07824' }
