import { useState } from 'react'
import type { FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import Logo from './Logo'
import ShowPassword from './ShowPassword'
import { confirmPasswordReset, requestPasswordReset } from './services/auth'
import { authErrorMessage } from './services/customerAuth'
import './dashboards.css'
import './HomePage.css'
import './PartnerPortal.css'

/** Opened from the reset email: /reset-password#token=... */
export default function ResetPassword() {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [email, setEmail] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [notice, setNotice] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (password !== again) { setNotice('Dono password ek jaise nahi hain. Dobara likhein.'); return }
    setBusy(true); setNotice('')
    try {
      await confirmPasswordReset(token, password)
      window.history.replaceState(null, '', '/reset-password'); setDone(true)
    } catch (x) {
      const error = (x ?? {}) as { status?: number; response?: { data?: Record<string, unknown> } }
      if (error.status === 400 && error.response?.data?.password) setNotice('Yeh password nahi chalega. Kam se kam 8 characters ka doosra password likhein.')
      else if (error.status === 400) { setToken(''); setNotice('Yeh link purana ho gaya hai ya pehle use ho chuka hai. Neeche se naya link mangayein.') }
      else setNotice(error.status === 0 ? 'Server se connection nahi ho paya. Internet check karke dobara try karein.' : 'Password nahi badla. Thodi der baad dobara try karein.')
    } finally { setBusy(false) }
  }
  const resend = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setNotice('')
    try { await requestPasswordReset(email.trim().toLowerCase()); setNotice('Agar is email se account hai, to naya link bheja gaya hai. Spam folder bhi dekhein.') } catch (x) { setNotice(authErrorMessage(x, 'login')) } finally { setBusy(false) }
  }
  return <div className="dash dash-owner"><header className="d-top"><a className="d-brand" href="/" aria-label="FixKaro homepage"><Logo /></a></header>
    <main className="d-main pp-narrow">
      {notice && <div className="d-notice" role="status"><span>{notice}</span><button aria-label="Message band karein" onClick={() => setNotice('')}>×</button></div>}
      {done ? <section className="pp-state"><ShieldCheck size={40} /><h1>Password badal gaya</h1><p>Ab naye password se login karein.</p><div className="d-row"><a href="/customer">Customer login</a><a href="/partner#login">Partner login</a></div></section>
      : token ? <><h1>Naya password banayein</h1><form className="oc-form" onSubmit={save}>
          <label>Naya password (kam se kam 8 characters)<input type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
          <label>Wahi password dobara likhein<input type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></label>
          <ShowPassword on={show} onChange={setShow} />
          <button className="d-primary" disabled={busy}>{busy ? 'Please wait…' : 'Password save karein'}</button></form></>
      : <><div><h1>Password badalne ka link mangayein</h1><p>Apna account wala email likhein. Usi par link aayega.</p></div><form className="oc-form" onSubmit={resend}>
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <button className="d-primary" disabled={busy}>{busy ? 'Please wait…' : 'Link bhejein'}</button><p>Link do minute mein na aaye to Spam folder dekhein, phir dobara dabayein.</p></form></>}
    </main></div>
}
