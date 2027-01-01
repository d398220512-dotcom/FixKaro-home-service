import { useEffect, useState } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import CustomerDashboard from './CustomerDashboard'
import { pocketbase } from './lib/pocketbase'

type CustomerUser = { id?: string; role?: string; email?: string; name?: string }

async function ensureCustomerProfile(user: CustomerUser) {
  if (!pocketbase || !user.id || user.role !== 'customer') {
    throw new Error('This Google account is not registered as a FixKaro Customer.')
  }
  const profiles = pocketbase.collection('customer_profiles')
  const existing = await profiles.getFirstListItem(`user = "${user.id}"`).catch(error => {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) return null
    throw error
  })
  if (existing) return existing
  const fullName = user.name?.trim() || user.email?.split('@')[0] || 'Customer'
  return profiles.create({ user: user.id, fullName })
}

export default function CustomerPortal() {
  const [checking, setChecking] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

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
        if (user.role !== 'customer') throw new Error('This Google account does not have Customer access. Please contact FixKaro support.')
        await ensureCustomerProfile(user)
        if (active) setAuthorized(true)
      } catch (error) {
        // Do not silently discard a valid login when profile creation or a temporary
        // network request fails. Keep the session so the same Google account can retry.
        if (active) setNotice(error instanceof Error ? error.message : 'Could not load your Customer profile. Please try again.')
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
      const result = await pocketbase.collection('users').authWithOAuth2({
        provider: 'google',
        createData: { role: 'customer' },
      })
      const user = result.record as CustomerUser
      if (user.role !== 'customer') {
        setNotice('Your Google account is signed in, but Customer access is not enabled for it. Please contact FixKaro support; do not register again.')
        return
      }
      await ensureCustomerProfile(user)
      setAuthorized(true)
    } catch (error) {
      // Preserve PocketBase's authStore after OAuth success so an interrupted profile
      // request does not force the customer through Google registration repeatedly.
      setNotice(error instanceof Error ? error.message : 'Google sign-in could not be completed. Please try again.')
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
  if (authorized) return <CustomerDashboard onClose={signOut}/>
  return <main className="customer-auth-page">
    <a className="customer-auth-back" href="/"><ArrowLeft size={17}/> Back to FixKaro</a>
    <section className="customer-auth-card">
      <span className="customer-auth-mark"><ShieldCheck size={28}/></span>
      <small>FIXKARO CUSTOMER PORTAL</small>
      <h1>Welcome back</h1>
      <p>Use the same Google account each time. Your Customer profile is saved to your account.</p>
      {notice && <p className="customer-auth-notice" role="alert">{notice}</p>}
      <button className="customer-auth-google" type="button" disabled={busy} onClick={signInWithGoogle}>{busy ? 'Connecting to Google…' : 'Continue with Google'}</button>
      <div className="customer-auth-security"><ShieldCheck size={17}/><span>One Google account, one saved Customer profile. Existing profile details are kept when you sign in again.</span></div>
      <p className="customer-auth-footnote">Google OAuth must be enabled and configured in PocketBase. Customer role assignment is controlled by the trusted account-creation flow.</p>
    </section>
  </main>
}
