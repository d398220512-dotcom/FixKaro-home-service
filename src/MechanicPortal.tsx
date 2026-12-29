import { ArrowLeft, ShieldCheck, Wrench } from 'lucide-react'

// Legacy shared-users Service Partner sign-in is intentionally retired.
// This does not modify Customer authentication or the shared users collection.
export default function MechanicPortal() {
  return <div className="mechanic-auth-page">
    <a className="mechanic-auth-back" href="/"><ArrowLeft size={17} /> Back to FixKaro</a>
    <main className="mechanic-auth-card">
      <span className="mechanic-auth-mark"><Wrench /></span>
      <span className="mechanic-auth-kicker">SERVICE PARTNER WORKSPACE</span>
      <h1>Old login has been disabled</h1>
      <p>FixKaro is building a new, separate Service Partner account and login system. The old shared Customer/Service Partner login is no longer available here.</p>
      <div className="mechanic-auth-security"><ShieldCheck size={17}/><span>Customer login is not affected.</span></div>
      <p className="mechanic-auth-help">The new Service Partner registration and email OTP login will open after the independent system is completed and tested.</p>
    </main>
  </div>
}
