import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { pocketbase } from './lib/pocketbase'
import MechanicDashboard from './MechanicDashboard'
import { ArrowLeft, Eye, EyeOff, ShieldCheck, Wrench } from 'lucide-react'

type PortalState = 'checking' | 'signed-out' | 'pending' | 'approved' | 'blocked'

export default function MechanicPortal() {
  const [state, setState] = useState<PortalState>('checking')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const checkSession = async () => {
    if (!pocketbase) {
      setNotice('Mechanic portal is not connected to PocketBase yet. Please contact FixKaro support.')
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
      setNotice('This account does not have mechanic access.')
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

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase) {
      setNotice('PocketBase connection is not configured. Login is unavailable.')
      return
    }
    if (!email.trim() || !password) {
      setNotice('Enter your registered email and password.')
      return
    }
    setBusy(true)
    try {
      await pocketbase.collection('users').authWithPassword(email.trim(), password)
      await checkSession()
    } catch {
      pocketbase.authStore.clear()
      setNotice('Login details are incorrect, or this account is not active. Please try again.')
      setState('signed-out')
    } finally {
      setBusy(false)
    }
  }

  const logout = () => {
    pocketbase?.authStore.clear()
    setPassword('')
    setNotice('You have been signed out safely.')
    setState('signed-out')
  }

  if (state === 'checking') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><Wrench /></span><h1>FixKaro Mechanic</h1><p>Checking your secure session…</p></div></div>
  if (state === 'approved') return <MechanicDashboard onClose={logout} />
  if (state === 'pending' || state === 'blocked') return <div className="mechanic-auth-page"><div className="mechanic-auth-card"><span className="mechanic-auth-mark"><ShieldCheck /></span><span className="mechanic-auth-kicker">MECHANIC ACCOUNT</span><h1>{state === 'pending' ? 'Approval in progress' : 'Access unavailable'}</h1><p>{state === 'pending' ? 'Your registration is waiting for FixKaro Owner approval. You can access jobs after your profile and documents are verified.' : 'Your mechanic profile is not approved for job access. Please contact FixKaro support.'}</p>{notice && <p className="mechanic-auth-notice">{notice}</p>}<button className="mechanic-auth-button" onClick={logout}>Sign out</button></div></div>

  return <div className="mechanic-auth-page">
    <a className="mechanic-auth-back" href="/"><ArrowLeft size={17} /> Back to FixKaro</a>
    <main className="mechanic-auth-card">
      <span className="mechanic-auth-mark"><Wrench /></span>
      <span className="mechanic-auth-kicker">SERVICE PARTNER WORKSPACE</span>
      <h1>Mechanic Login</h1>
      <p>Sign in to manage your assigned jobs, availability and earnings.</p>
      <form onSubmit={login}>
        <label>Registered email address<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" required /></label>
        <label>Password<span className="mechanic-password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>
        {notice && <p className="mechanic-auth-notice" role="alert">{notice}</p>}
        <button className="mechanic-auth-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
      </form>
      <div className="mechanic-auth-security"><ShieldCheck size={17}/><span>Only Owner-approved mechanic accounts can access customer jobs.</span></div>
      <p className="mechanic-auth-help">Need to register as a mechanic? Contact FixKaro support to begin verified onboarding.</p>
    </main>
  </div>
}
