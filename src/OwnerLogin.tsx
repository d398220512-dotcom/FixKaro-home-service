import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import OwnerDashboard from './OwnerDashboard'
import { pocketbase } from './lib/pocketbase'

type OwnerUser = { id?: string; role?: string; name?: string; email?: string }

export default function OwnerLogin() {
  const [checking, setChecking] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    const verifyExistingSession = async () => {
      if (!pocketbase || !pocketbase.authStore.isValid) {
        if (active) setChecking(false)
        return
      }
      try {
        const result = await pocketbase.collection('users').authRefresh()
        const user = result.record as OwnerUser
        if (active && user.role === 'owner') setAuthorized(true)
        else pocketbase.authStore.clear()
      } catch {
        pocketbase?.authStore.clear()
      } finally {
        if (active) setChecking(false)
      }
    }
    void verifyExistingSession()
    return () => { active = false }
  }, [])

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice('')
    if (!pocketbase) {
      setNotice('PocketBase is not configured. Owner sign-in is unavailable until the secure backend URL is configured.')
      return
    }
    if (!email.trim() || !password) {
      setNotice('Enter your Owner email and password.')
      return
    }
    setBusy(true)
    try {
      const result = await pocketbase.collection('users').authWithPassword(email.trim().toLowerCase(), password)
      const user = result.record as OwnerUser
      if (user.role !== 'owner') {
        pocketbase.authStore.clear()
        setNotice('Access denied. This account is not an authorized Owner account.')
        return
      }
      setPassword('')
      setAuthorized(true)
    } catch {
      pocketbase.authStore.clear()
      setNotice('Sign-in failed. Check your credentials or contact the system administrator.')
    } finally {
      setBusy(false)
    }
  }

  const signOut = () => {
    pocketbase?.authStore.clear()
    setAuthorized(false)
    setPassword('')
    setNotice('You have been signed out.')
  }

  if (checking) return <main style={styles.page}><section style={styles.card}><ShieldCheck size={34} color="#F07824"/><h1 style={styles.heading}>Checking Owner session</h1><p style={styles.muted}>Please wait…</p></section></main>
  if (authorized) return <OwnerDashboard onClose={signOut} />

  return <main style={styles.page}>
    <a href="/" style={styles.back}><ArrowLeft size={17}/> Back to FixKaro</a>
    <section style={styles.card}>
      <div style={styles.mark}><ShieldCheck size={27}/></div>
      <span style={styles.kicker}>PRIVATE ADMINISTRATION</span>
      <h1 style={styles.heading}>Owner Login</h1>
      <p style={styles.muted}>Sign in with the manually created FixKaro Owner account.</p>
      <form onSubmit={signIn} style={styles.form}>
        <label style={styles.label}>Owner email
          <input style={styles.input} type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="Owner email address" required/>
        </label>
        <label style={styles.label}>Password
          <span style={styles.passwordWrap}>
            <input style={styles.passwordInput} type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" required/>
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)} style={styles.eye}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
          </span>
        </label>
        {notice && <p role="alert" style={styles.notice}>{notice}</p>}
        <button type="submit" disabled={busy} style={{...styles.submit,opacity:busy ? 0.7 : 1}}>{busy ? 'Signing in…' : 'Secure Owner Sign In'}</button>
      </form>
      <div style={styles.security}><LockKeyhole size={17}/><span>Owner access only. No public registration is available on this page.</span></div>
      <p style={styles.footnote}>This sign-in screen does not replace server-side access rules, rate limiting, or Cloudflare Access. Those controls must be configured and verified separately before production use.</p>
    </section>
  </main>
}

const styles: Record<string, CSSProperties> = {
  page:{minHeight:'100vh',background:'#f6f7f9',display:'grid',placeItems:'center',padding:'24px',fontFamily:"'DM Sans',sans-serif",position:'relative'},
  back:{position:'absolute',top:22,left:22,display:'inline-flex',alignItems:'center',gap:8,color:'#555',fontSize:13,fontWeight:700},
  card:{width:'min(100%,430px)',background:'#fff',border:'1px solid #e9eaed',borderRadius:16,padding:'34px 30px',boxShadow:'0 18px 60px #20212412'},
  mark:{width:54,height:54,borderRadius:15,background:'#fff0e6',color:'#e87525',display:'grid',placeItems:'center',marginBottom:20},
  kicker:{fontSize:10,letterSpacing:1.8,fontWeight:800,color:'#e87525'},
  heading:{fontSize:27,letterSpacing:-.8,margin:'9px 0'},
  muted:{fontSize:13,lineHeight:1.6,color:'#777',margin:'0 0 22px'},
  form:{display:'grid',gap:16},
  label:{display:'grid',gap:7,fontSize:12,fontWeight:700,color:'#444'},
  input:{width:'100%',height:46,border:'1px solid #ddd',borderRadius:8,padding:'0 13px',fontSize:14,outlineColor:'#F07824'},
  passwordWrap:{height:46,display:'flex',alignItems:'center',border:'1px solid #ddd',borderRadius:8},
  passwordInput:{flex:1,minWidth:0,height:'100%',border:0,outline:0,padding:'0 13px',fontSize:14,background:'transparent'},
  eye:{height:42,width:44,display:'grid',placeItems:'center',border:0,background:'transparent',color:'#777'},
  submit:{height:48,border:0,borderRadius:8,background:'#F07824',color:'#fff',fontWeight:800,fontSize:13,marginTop:3},
  notice:{margin:0,padding:11,borderRadius:7,background:'#fff3ed',color:'#a64f18',fontSize:12,lineHeight:1.5},
  security:{display:'flex',gap:9,alignItems:'center',marginTop:20,padding:13,borderRadius:8,background:'#f7f8fa',color:'#555',fontSize:11,lineHeight:1.5},
  footnote:{fontSize:10,lineHeight:1.6,color:'#999',margin:'14px 0 0'}
}
