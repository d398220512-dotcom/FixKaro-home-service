import { useEffect, useState } from 'react'
import OwnerDashboard from './OwnerDashboard'
import EmployeeDashboard from './EmployeeDashboard'
import { loginWithPassword, requestCustomerOtp, verifyCustomerOtp, requestMechanicEmailOtp, verifyMechanicEmailOtp } from './services/auth'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'

function AuthPortal({ role, onClose }: { role: 'customer' | 'mechanic'; onClose: () => void }) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')
  const [address, setAddress] = useState('')
  const [confirmAddress, setConfirmAddress] = useState('')
  const [category, setCategory] = useState('')
  const [experience, setExperience] = useState('')
  const [idProofType, setIdProofType] = useState<'Aadhaar Card' | 'PAN Card' | ''>('')
  const [idProofNumber, setIdProofNumber] = useState('')
  const [idProofPhoto, setIdProofPhoto] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [phoneOtp, setPhoneOtp] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [phoneTimer, setPhoneTimer] = useState(0)
  const [emailTimer, setEmailTimer] = useState(0)
  useEffect(() => {
    if (phoneTimer <= 0 && emailTimer <= 0) return
    const timer = window.setInterval(() => {
      setPhoneTimer(value => Math.max(0, value - 1))
      setEmailTimer(value => Math.max(0, value - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phoneTimer > 0, emailTimer > 0])
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [emailVerified, setEmailVerified] = useState(false)
  const isCustomer = role === 'customer'
  const title = isCustomer ? 'Customer' : 'Mechanic'
  const inputStyle = { width: '100%', padding: '12px', border: '1px solid #dfe3e8', borderRadius: 9, marginTop: 6, boxSizing: 'border-box' as const }
  const labelStyle = { display: 'block', margin: '12px 0', fontSize: 13, fontWeight: 650 as const, color: '#414852' }
  const buttonStyle = { border: 0, borderRadius: 9, padding: '12px 16px', background: '#f07824', color: '#fff', fontWeight: 700 as const, cursor: 'pointer' }
  const sendPhoneOtp = async () => {
    try { await requestCustomerOtp(phone, 'signup'); setPhoneTimer(60); setNotice('WhatsApp OTP request sent. Valid for 60 seconds.'); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'WhatsApp OTP request failed.'); }
  }
  const verifyPhone = async () => {
    try { await verifyCustomerOtp(phone, phoneOtp, 'signup'); setPhoneVerified(true); setNotice('Mobile number verified.'); }
    catch (error) { setPhoneVerified(false); setNotice(error instanceof Error ? error.message : 'Mobile OTP verification failed.'); }
  }
  const sendEmailOtp = async () => {
    try { await requestMechanicEmailOtp(email); setEmailTimer(60); setNotice('Email OTP request sent. Valid for 60 seconds.'); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Email OTP request failed.'); }
  }
  const verifyEmail = async () => {
    try { await verifyMechanicEmailOtp(email, emailOtp); setEmailVerified(true); setNotice('Email verified.'); }
    catch (error) { setEmailVerified(false); setNotice(error instanceof Error ? error.message : 'Email OTP verification failed.'); }
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (mode === 'login') {
      try {
        const identity = isCustomer ? phone.trim() : email.trim()
        await loginWithPassword(identity, password)
        setNotice('Login successful.')
      } catch (error) { setNotice(error instanceof Error ? error.message : 'Login failed.') }
      return
    }
    if (address.trim() !== confirmAddress.trim()) { setNotice('Address aur Confirm Address match nahi karte.'); return }
    if (!/^\d{6}$/.test(pin)) { setNotice('6-digit PIN Code enter karein.'); return }
    if (!phoneVerified) { setNotice('Pehle WhatsApp mobile OTP verify karein.'); return }
    if (isCustomer && (!name.trim() || !address.trim() || !password)) { setNotice('Customer signup ke required fields bharein.'); return }
    const normalizedIdNumber = idProofNumber.replace(/\s/g, '').toUpperCase()
    const validIdProof = idProofType === 'PAN Card'
      ? /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedIdNumber)
      : idProofType === 'Aadhaar Card' && /^\d{12}$/.test(normalizedIdNumber)
    if (!isCustomer && (!name.trim() || !email.trim() || !emailVerified || !category || !password || !ageConfirmed || !validIdProof || !idProofPhoto)) {
      setNotice('Mechanic signup ke liye PAN ya Aadhaar mein se ek document number aur photo upload karein; Email OTP bhi verify karein.'); return
    }
    setNotice('OTP verified, but account creation is not enabled yet. Your registration has not been saved.')
  }
  return <div className="auth-card" style={{ position: 'relative', isolation: 'isolate', width: 'min(680px, 96vw)', maxHeight: '94vh', overflow: 'auto', background: '#fff', borderRadius: 22, padding: 24, boxSizing: 'border-box', color: '#242832', boxShadow: '0 24px 80px rgba(28,35,45,.18)' }}>
    <style>{`
      .auth-card{--theme:#f07824;--theme-dark:#bd4c0c;--theme-soft:#ffe4d0}
      .auth-card .wave{position:absolute;z-index:-1;pointer-events:none}
      .auth-card .wave-top{width:55%;height:auto;top:0;right:0}
      .auth-card .wave-bottom{width:62%;height:auto;right:0;bottom:0;opacity:.9}
      .auth-card .form-pane{position:relative;z-index:1}
      .auth-card .auth-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
      .auth-card .auth-title{font-size:clamp(27px,5vw,36px);letter-spacing:-1.2px;margin:9px 0 3px;color:#242832}
      .auth-card .auth-subtitle{margin:0;color:#727985;font-size:14px}
      .auth-card .auth-close{border:0;background:rgba(255,255,255,.88);border-radius:10px;padding:10px;cursor:pointer}
      .auth-card .auth-tabs{display:flex;gap:8px;margin:22px 0 16px}
      .auth-card .auth-tabs button{min-width:112px}
      .auth-card .auth-note{padding:11px;background:rgba(255,246,233,.94);border:1px solid #ffdfbf;border-radius:10px;color:#88501e;font-size:12px;margin-bottom:14px}
      .auth-card input:focus,.auth-card textarea:focus,.auth-card select:focus{outline:2px solid rgba(240,120,36,.22);border-color:#f07824!important}
      @media(max-width:520px){.auth-card{padding:18px!important;border-radius:18px!important}.auth-card .wave-top{width:64%}.auth-card .wave-bottom{width:70%}}
    `}</style>
    <svg className="wave wave-top" viewBox="0 0 510 210" fill="none" aria-hidden="true">
      <defs><linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--theme-dark)"/><stop offset="100%" stopColor="var(--theme)"/></linearGradient></defs>
      <path d="M85 0C115 48 172 62 214 38C236 86 288 100 330 74C358 122 414 136 458 110C476 136 494 148 510 152V0H85Z" fill="var(--theme-soft)" opacity=".5"/>
      <path d="M140 0C168 40 218 50 256 28C276 72 322 84 360 60C384 104 434 116 472 94C488 116 500 126 510 130V0H140Z" fill="url(#waveGrad)"/>
    </svg>
    <svg className="wave wave-bottom" viewBox="0 0 600 220" fill="none" aria-hidden="true">
      <path d="M62 220C92 164 152 148 198 176C228 126 288 110 336 140C368 86 432 68 482 100C516 46 564 36 600 58V220H62Z" fill="var(--theme-soft)" opacity=".5"/>
      <path d="M122 220C152 172 204 158 244 184C274 138 326 126 370 154C400 104 456 88 502 118C532 72 568 62 600 80V220H122Z" fill="url(#waveGrad)"/>
    </svg>
    <div className="form-pane">
    <div className="auth-heading">
      <div><small style={{ color: '#e36d1c', fontWeight: 800, letterSpacing: 1 }}>FIXKARO / {title.toUpperCase()}</small><h2 className="auth-title" id="formTitle">{title} {mode === 'signup' ? 'Sign Up' : 'Login'}</h2><p className="auth-subtitle" id="formSubtitle">{isCustomer ? 'Sign in to your account or create a new one.' : 'Register your skills and join the FixKaro service network.'}</p></div>
      <button className="auth-close" onClick={onClose} aria-label="Close">✕</button>
    </div>
    <div className="auth-tabs">
      <button onClick={() => { setMode('signup'); setNotice('') }} style={{ ...buttonStyle, background: mode === 'signup' ? '#f07824' : '#f1f2f4', color: mode === 'signup' ? '#fff' : '#4b5563' }}>Sign Up</button>
      <button onClick={() => { setMode('login'); setNotice('') }} style={{ ...buttonStyle, background: mode === 'login' ? '#f07824' : '#f1f2f4', color: mode === 'login' ? '#fff' : '#4b5563' }}>Login</button>
    </div>
    <div className="auth-note">Signup verification: Customer = WhatsApp once; Mechanic = WhatsApp once + Email once. Login afterward uses password only. SMS is not used.</div>
    <form onSubmit={submit}>
      {mode === 'signup' ? <>
        <label style={labelStyle}>Full Name<input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="Enter full name" required /></label>
        <label style={labelStyle}>Mobile Number (WhatsApp)<div style={{ display: 'flex', gap: 8 }}><input style={inputStyle} value={phone} onChange={e => { setPhone(e.target.value); setPhoneVerified(false) }} placeholder="+91XXXXXXXXXX" required/><button type="button" disabled={phoneTimer > 30} onClick={sendPhoneOtp} style={{ ...buttonStyle, whiteSpace: 'nowrap' }}>{phoneTimer > 30 ? 'Wait ' + (phoneTimer - 30) + 's' : phoneTimer > 0 ? 'Resend in ' + phoneTimer + 's' : 'Send OTP'}</button></div></label><label style={labelStyle}>WhatsApp OTP<div style={{display:"flex",gap:8}}><input style={inputStyle} inputMode="numeric" maxLength={6} value={phoneOtp} onChange={e => setPhoneOtp(e.target.value.replace(/\D/g, ''))} placeholder="Enter 6-digit OTP" /><button type="button" style={buttonStyle} onClick={verifyPhone}>Verify</button></div>{phoneVerified && <small>Verified ✓</small>}</label>
        {isCustomer ? <>
          <label style={labelStyle}>PIN Code<input style={inputStyle} inputMode="numeric" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} placeholder="6-digit PIN Code" required /></label>
          <label style={labelStyle}>Full Address<textarea style={inputStyle} rows={3} value={address} onChange={e => setAddress(e.target.value)} placeholder="House / flat, street, landmark" required /></label>
          <label style={labelStyle}>Confirm Address<textarea style={inputStyle} rows={3} value={confirmAddress} onChange={e => setConfirmAddress(e.target.value)} placeholder="Re-enter the same address" required /></label>
        </> : <>
          <label style={labelStyle}>Email Address<div style={{ display: 'flex', gap: 8 }}><input style={inputStyle} type="email" value={email} onChange={e => { setEmail(e.target.value); setEmailVerified(false) }} placeholder="name@example.com" required/><button type="button" disabled={emailTimer > 30} onClick={sendEmailOtp} style={{ ...buttonStyle, whiteSpace: 'nowrap' }}>{emailTimer > 30 ? 'Wait ' + (emailTimer - 30) + 's' : emailTimer > 0 ? 'Resend in ' + emailTimer + 's' : 'Send OTP'}</button></div></label><label style={labelStyle}>Email OTP<div style={{display:"flex",gap:8}}><input style={inputStyle} inputMode="numeric" maxLength={6} value={emailOtp} onChange={e => setEmailOtp(e.target.value.replace(/\D/g, ''))} placeholder="Enter 6-digit email OTP" /><button type="button" style={buttonStyle} onClick={verifyEmail}>Verify</button></div>{emailVerified && <small>Verified ✓</small>}</label>
          <label style={labelStyle}>PIN Code<input style={inputStyle} inputMode="numeric" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} placeholder="6-digit PIN Code" required /></label>
          <label style={labelStyle}>Full Address<textarea style={inputStyle} rows={3} value={address} onChange={e => setAddress(e.target.value)} placeholder="House / flat, street, landmark" required /></label>
          <label style={labelStyle}>Confirm Address<textarea style={inputStyle} rows={3} value={confirmAddress} onChange={e => setConfirmAddress(e.target.value)} placeholder="Re-enter the same address" required /></label>
          <label style={labelStyle}>Work Category<select style={inputStyle} value={category} onChange={e => setCategory(e.target.value)} required><option value="">Select your work</option>{['AC Repair & Service','Refrigerator Repair','Washing Machine Repair','Electrician','Plumbing','RO & Water Purifier Repair','Carpenter','Painting','Home Cleaning','Other Home Repairs & Maintenance'].map(x => <option key={x}>{x}</option>)}</select></label>
          <label style={labelStyle}>Experience<input style={inputStyle} value={experience} onChange={e => setExperience(e.target.value)} placeholder="e.g. 3 years" /></label>
          <fieldset style={{ border: '1px solid #e4e7eb', borderRadius: 9, padding: 12, margin: '14px 0' }}><legend style={{ fontSize: 13, fontWeight: 700 }}>Identity Proof (Choose One)</legend><label style={labelStyle}>Document Type<select style={inputStyle} value={idProofType} onChange={e => { setIdProofType(e.target.value as 'Aadhaar Card' | 'PAN Card' | ''); setIdProofNumber(''); setIdProofPhoto(null) }} required><option value="">Select one document</option><option value="Aadhaar Card">Aadhaar Card</option><option value="PAN Card">PAN Card</option></select></label>{idProofType && <><label style={labelStyle}>{idProofType} Number<input style={inputStyle} value={idProofNumber} onChange={e => setIdProofNumber(idProofType === 'PAN Card' ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) : e.target.value.replace(/\D/g, '').slice(0, 12))} placeholder={idProofType === 'PAN Card' ? 'ABCDE1234F' : '12-digit Aadhaar number'} maxLength={idProofType === 'PAN Card' ? 10 : 12} inputMode={idProofType === 'Aadhaar Card' ? 'numeric' : 'text'} required /></label><label style={labelStyle}>Upload {idProofType} Photo<input style={inputStyle} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setIdProofPhoto(e.target.files?.[0] || null)} required /></label></>}</fieldset>
          <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: 9 }}><input type="checkbox" checked={ageConfirmed} onChange={e => setAgeConfirmed(e.target.checked)} /> I confirm that I am 18 years or older.</label>
          <p style={{ fontSize: 12, color: '#777' }}>Owner registration ke baad aapko permanent FixKaro Mechanic ID issue karega.</p>
        </>}
        <label style={labelStyle}>Create Password<input style={inputStyle} type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" required /></label>
        <button style={buttonStyle} type="submit">Continue Sign Up</button>
      </> : <>
        <label style={labelStyle}>{isCustomer ? 'Registered WhatsApp Mobile Number' : 'Registered Email'}<input style={inputStyle} value={isCustomer ? phone : (email || phone)} onChange={e => isCustomer ? setPhone(e.target.value) : setEmail(e.target.value)} placeholder={isCustomer ? '+91XXXXXXXXXX' : 'name@example.com'} required /></label>
        <label style={labelStyle}>Password<input style={inputStyle} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required /></label>
        <button style={buttonStyle} type="submit">Login</button>
      </>}
    </form>
    {notice && <p role="status" style={{ padding: 12, background: '#f4f7fb', borderRadius: 9, fontSize: 13, lineHeight: 1.5 }}>{notice}</p>}
    </div>
  </div>
}

export default function Dashboard({role,onClose}:{role:Role,onClose:()=>void}) {
  if(role==='owner') return <OwnerDashboard onClose={onClose}/>
  if(role==='employee') return <EmployeeDashboard onClose={onClose}/>
  return role === 'customer' || role === 'mechanic' ? <AuthPortal role={role} onClose={onClose}/> : null
}
