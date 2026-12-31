import { useEffect, useState } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import CustomerDashboard from './CustomerDashboard'
import { pocketbase } from './lib/pocketbase'

type CustomerUser = { id?: string; role?: string; email?: string; name?: string }

export default function CustomerPortal() {
  const [checking, setChecking] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const params = new URLSearchParams(window.location.search)
  const initialServiceName = params.get('service') || ''
  const shouldOpenBooking = params.get('book') === '1' || Boolean(initialServiceName)

  useEffect(() => {
    let active = true
    const check = async () => {
      if (!pocketbase || !pocketbase.authStore.isValid) {
        if (active) setChecking(false)
        return
      }
      try {
        const result = await pocketbase.collection('users').authRefresh()
        const user = result.record as CustomerUser
        if (user.role === 'customer') {
          await pocketbase.send('/api/fixkaro/customer/profile/ensure', { method: 'POST' })
          if (active) setAuthorized(true)
        } else {
          pocketbase.authStore.clear()
          if (active) setNotice('This account does not have Customer access.')
        }
      } catch {
        pocketbase?.authStore.clear()
        if (active) setNotice('Your session expired. Please sign in again.')
      } finally {
        if (active) setChecking(false)
      }
    }
    void check()
    return () => { active = false }
  }, [])

  const signInWithGoogle = async () => {
    setNotice('')
    if (!pocketbase) {
      setNotice('Customer sign-in is unavailable because the PocketBase URL is not configured.')
      return
    }
    setBusy(true)
    try {
      const result = await pocketbase.collection('users').authWithOAuth2({ provider: 'google', createData: { role: 'customer' } })
      const user = result.record as CustomerUser
      if (user.role !== 'customer') {
        pocketbase.authStore.clear()
        setNotice('Google account verified, but Customer access is not provisioned for this account. Contact FixKaro support.')
        return
      }
      await pocketbase.send('/api/fixkaro/customer/profile/ensure', { method: 'POST' })
      setAuthorized(true)
    } catch {
      pocketbase.authStore.clear()
      setNotice('Google sign-in did not complete. Check Google OAuth configuration in PocketBase and try again.')
    } finally {
      setBusy(false)
    }
  }

  const signOut = () => {
    pocketbase?.authStore.clear()
    setAuthorized(false)
    setNotice('You have been signed out.')
  }

  if (checking) return <main className="customer-auth-page"><section className="customer-auth-card"><ShieldCheck/><h1>Checking Customer session</h1><p>Please wait…</p></section></main>
  if (authorized) return <CustomerDashboard onClose={signOut} initialServiceName={initialServiceName} openBooking={shouldOpenBooking}/>
  return <main className="customer-auth-page">
    <a className="customer-auth-back" href="/"><ArrowLeft size={17}/> Back to FixKaro</a>
    <section className="customer-auth-card">
      <span className="customer-auth-mark"><ShieldCheck size={28}/></span>
      <small>FIXKARO CUSTOMER PORTAL</small>
      <h1>Welcome back</h1>
      <p>Sign in securely with your Google account to manage bookings and saved details.</p>
      {notice && <p className="customer-auth-notice" role="alert">{notice}</p>}
      <button className="customer-auth-google" type="button" disabled={busy} onClick={signInWithGoogle}>{busy ? 'Connecting to Google…' : 'Continue with Google'}</button>
      <div className="customer-auth-security"><ShieldCheck size={17}/><span>Only accounts with an authorized Customer role can open the Customer Dashboard.</span></div>
      <p className="customer-auth-footnote">Google OAuth must be enabled and configured in PocketBase. New customer account provisioning must be completed by the trusted backend before access is granted.</p>
    </section>
  </main>
}
