import { useState } from 'react'
import type { FormEvent } from 'react'
import { pocketbase } from './lib/pocketbase'
import OwnerDashboard from './OwnerDashboard'

export default function OwnerLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [signedIn, setSignedIn] = useState(
    !!pocketbase?.authStore.isValid &&
    (pocketbase.authStore.model as { role?: string } | null)?.role === 'owner'
  )

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!pocketbase) {
      setError('Owner login service is not configured.')
      return
    }
    setBusy(true)
    try {
      const result = await pocketbase.collection('users').authWithPassword(email.trim(), password)
      if ((result.record as { role?: string }).role !== 'owner') {
        pocketbase.authStore.clear()
        throw new Error('Owner access only. This account is not authorized.')
      }
      setSignedIn(true)
    } catch (err) {
      pocketbase?.authStore.clear()
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  if (signedIn) {
    return <OwnerDashboard onClose={() => {
      pocketbase?.authStore.clear()
      setSignedIn(false)
      setEmail('')
      setPassword('')
    }} />
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f5f6f8', fontFamily: 'Arial,sans-serif' }}>
      <form onSubmit={signIn} style={{ width: '100%', maxWidth: 410, background: '#fff', padding: 28, borderRadius: 16, boxShadow: '0 12px 40px #00000012' }}>
        <div style={{ fontWeight: 800, color: '#e9782b', letterSpacing: 1, fontSize: 13 }}>FIXKARO · PRIVATE ACCESS</div>
        <h1 style={{ fontSize: 25, margin: '12px 0 6px' }}>Owner sign in</h1>
        <p style={{ color: '#666', fontSize: 14, lineHeight: 1.5 }}>This area is reserved for the authorized Owner account. Customers and Service Partners cannot access the Owner Dashboard.</p>
        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginTop: 22 }}>
          Owner email
          <input autoComplete="username" type="email" required value={email} onChange={event => setEmail(event.target.value)} style={{ display: 'block', boxSizing: 'border-box', width: '100%', padding: 13, marginTop: 7, border: '1px solid #ddd', borderRadius: 8 }} />
        </label>
        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginTop: 15 }}>
          Password
          <input autoComplete="current-password" type="password" required value={password} onChange={event => setPassword(event.target.value)} style={{ display: 'block', boxSizing: 'border-box', width: '100%', padding: 13, marginTop: 7, border: '1px solid #ddd', borderRadius: 8 }} />
        </label>
        {error && <p role="alert" style={{ color: '#b42318', fontSize: 13 }}>{error}</p>}
        <button disabled={busy} type="submit" style={{ width: '100%', padding: 14, marginTop: 22, border: 0, borderRadius: 8, background: '#f07824', color: '#fff', fontWeight: 700 }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p style={{ fontSize: 11, color: '#888', marginTop: 18 }}>Public registration is not available here. Owner accounts must be provisioned by a trusted administrator.</p>
      </form>
    </main>
  )
}
