import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { pocketbase } from './lib/pocketbase'
import { requestEmailOtp, verifyEmailOtp } from './services/auth'
import MechanicDashboard from './MechanicDashboard'
import MechanicOnboarding from './MechanicOnboarding'
import { ArrowLeft, ShieldCheck, Wrench } from 'lucide-react'

type PortalState = 'checking' | 'signed-out' | 'pending' | 'approved' | 'blocked'

export default function MechanicPortal() {
  const [state, setState] = useState<PortalState>('checking')
  const [email, setEmail] = useState('')
  const [otpId, setOtpId] = useState('')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [pendingSection, setPendingSection] = useState<'Profile'|'Documents'>('Profile')

  const checkSession = async () => {
    if (!pocketbase) {
      setNotice('Service Partner portal is not connected to PocketBase yet. Please contact FixKaro support.')
      setState('signed-out')
      return
    }
    const user = pocketbase.authStore.model as { id?: string; role?: string } | null
    if (!pocketbase.authStore.isValid || !user?.id) {
      setState('signed-out')
      return
    }
    if (user.role !== 'mechanic') {
      pocketbase.authStore.clear()
      setNotice('This account does not have Service Partner access.')
      setState('signed-out')
      return
    }
    try {
      const profile = await pocketbase.collection('mechanic_profiles').getFirstListItem<{ approvalStatus: string }>(`user = "${user.id}"`)
      if (profile.approvalStatus === 'approved') setState('approved')
      else if (profile.approvalStatus === 'pending') setState('pending')
      else setState('blocked')
    } catch {
      setNotice('Mechanic profile was not found. Please contact FixKaro support.')
      setState('blocked')
    }
  }

  useEffect(() => { void checkSession() }, [])

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase) {
      setNotice('PocketBase connection is not configured. Email login is unavailable.')
      return
    }
    if (!email.trim()) {
      setNotice('Enter your registered email address.')
      return
    }
    setBusy(true)
    try {
      await requestEmailOtp({ email, purpose: 'login', role: 'mechanic' })
      setOtpId('email-otp-requested')
      setOtp('')
      setNotice('If this email belongs to a registered FixKaro Service Partner, a one-time code has been sent. Check your inbox and spam folder.')
    } catch {
      setNotice('Could not request an email code. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase || otpId !== 'email-otp-requested') return
    if (!/^\d{6}$/.test(otp)) {
      setNotice('Enter the 6-digit code sent to your email.')
      return
    }
    setBusy(true)
    try {
      await verifyEmailOtp({ email, otp, purpose: 'login', role: 'mechanic' })
      setOtpId('')
      setOtp('')
      await checkSession()
    } catch {
      pocketbase.authStore.clear()
      setNotice('The code is incorrect or expired. Request a new code.')
      setState('signed-out')
    } finally {
      setBusy(false)
    }
  }

  const logout = () => {
    pocketbase?.authStore.clear()
    setOtp('')
    setOtpId('')
    setNotice('You have been signed out safely.')
    setState('signed-out')
  }

  if (state === 'checking') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><Wrench /></span><h1>FixKaro Service Partner</h1><p>Checking your secure session…</p></div></div>
  if (state === 'approved') return <MechanicDashboard onClose={logout} />
  if (state === 'pending') return <div className="mechanic-auth-page"><main className="mechanic-auth-card"><span className="mechanic-auth-mark"><ShieldCheck /></span><span className="mechanic-auth-kicker">SERVICE PARTNER REGISTRATION</span><h1>Complete your profile & KYC</h1><p>Your account is waiting for Owner approval. Complete your profile and upload Aadhaar Card or PAN Card. You will receive job access only after approval.</p><div className="workspace-tabs"><button className={pendingSection==='Profile'?'active':''} onClick={()=>setPendingSection('Profile')}>Profile</button><button className={pendingSection==='Documents'?'active':''} onClick={()=>setPendingSection('Documents')}>Aadhaar / PAN</button></div><MechanicOnboarding section={pendingSection}/>{notice && <p className="mechanic-auth-notice">{notice}</p>}<button className="mechanic-auth-button" onClick={logout}>Sign out</button></main></div>
  if (state === 'blocked') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><ShieldCheck /></span><span className="mechanic-auth-kicker">SERVICE PARTNER ACCOUNT</span><h1>Access unavailable</h1><p>Your mechanic profile is not approved for job access. Please contact FixKaro support.</p>{notice && <p className="mechanic-auth-notice">{notice}</p>}<button className="mechanic-auth-button" onClick={logout}>Sign out</button></div></div>

  return <div className="mechanic-auth-page">
    <a className="mechanic-auth-back" href="/"><ArrowLeft size={17} /> Back to FixKaro</a>
    <main className="mechanic-auth-card">
      <span className="mechanic-auth-mark"><Wrench /></span>
      <span className="mechanic-auth-kicker">SERVICE PARTNER WORKSPACE</span>
      <h1>Service Partner Login</h1>
      <p>Sign in to manage your assigned jobs, availability and earnings.</p>
      {!otpId ? <form onSubmit={requestCode}>
        <label>Registered email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" required /></label>
        {notice && <p className="mechanic-auth-notice" role="alert">{notice}</p>}
        <button className="mechanic-auth-button" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send login code to email'}</button>
      </form> : <form onSubmit={verifyCode}>
        <p className="mechanic-auth-notice">Enter the 6-digit code sent to <b>{email}</b>.</p>
        <label>Email verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" required /></label>
        {notice && <p className="mechanic-auth-notice" role="alert">{notice}</p>}
        <button className="mechanic-auth-button" type="submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify code & sign in'}</button>
        <button className="text-link" type="button" onClick={() => { setOtpId(''); setOtp(''); setNotice('') }}>Change email / request a new code</button>
      </form>}
      <div className="mechanic-auth-security"><ShieldCheck size={17}/><span>Only Owner-approved Service Partner accounts can access customer jobs.</span></div>
      <p className="mechanic-auth-help">New Service Partner registration is opened by FixKaro Owner after identity verification. Use your registered email to receive a login code.</p>
    </main>
  </div>
}
