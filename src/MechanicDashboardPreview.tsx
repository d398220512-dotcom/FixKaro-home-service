import { useState } from 'react'
import { ArrowLeft, Banknote, Bell, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronRight, CircleUserRound, Clock3, CreditCard, IndianRupee, ShieldCheck, Wallet, Wrench } from 'lucide-react'
import './Workspaces.css'

const tabs = [
  { id: 'Overview', icon: BriefcaseBusiness },
  { id: 'My Jobs', icon: Wrench },
  { id: 'Earnings', icon: Wallet },
  { id: 'Availability', icon: Clock3 },
  { id: 'Profile', icon: CircleUserRound },
]

export default function MechanicDashboardPreview() {
  const [tab, setTab] = useState('Overview')
  const [availability, setAvailability] = useState(false)
  const [payment, setPayment] = useState<'cash' | 'online' | ''>('')
  const [swipe, setSwipe] = useState(0)

  return <div className="workspace-shell mechanic-preview-shell">
    <aside className="workspace-side">
      <div className="workspace-brand"><b>FK</b><span>FixKaro<small>Mechanic workspace</small></span></div>
      {tabs.map(({id, icon: Icon}) => <button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={16} style={{verticalAlign:'middle',marginRight:8}}/>{id}</button>)}
      <a className="workspace-exit" href="/mechanic" style={{textDecoration:'none',padding:12,color:'#68717d',fontSize:12}}>← Mechanic Login</a>
    </aside>
    <main className="workspace-main">
      <header><div><small>FIXKARO · MECHANIC PORTAL</small><h1>{tab}</h1></div><span className="workspace-avatar"><Wrench size={19}/></span></header>
      <div className="workspace-warning"><ShieldCheck size={15} style={{verticalAlign:'middle',marginRight:6}}/> Preview only — real jobs and account details appear after approved mechanic login.</div>
      {tab==='Overview' && <>
        <section className="workspace-hero"><small>YOUR HOME, OUR CARE</small><h2>Welcome to your work desk.</h2><p>Manage assigned bookings, confirm service steps and keep your earnings clear.</p><div className="mechanic-preview-online"><span className={availability?'is-online-dot':''}/>{availability?'You are Online':'You are Offline'}<button onClick={()=>setAvailability(v=>!v)}>{availability?'Go Offline':'Go Online'}</button></div></section>
        <div className="workspace-stats"><article><small>Active Jobs</small><b>—</b></article><article><small>Completed Jobs</small><b>—</b></article><article><small>Available Earnings</small><b>—</b></article></div>
        <section className="workspace-panel"><h3>Today’s work</h3><div className="mechanic-preview-empty"><CalendarDays size={27}/><b>No jobs assigned yet</b><span>New bookings assigned by FixKaro will appear here.</span></div></section>
        <section className="workspace-panel"><h3>How a booking works</h3><div className="mechanic-preview-steps"><span><i>1</i><b>Accept job</b><small>Review the booking and customer area.</small></span><ChevronRight/><span><i>2</i><b>Verify Service PIN</b><small>Customer shares their permanent PIN at arrival.</small></span><ChevronRight/><span><i>3</i><b>Complete work</b><small>Customer checks the work and shares this booking’s Completion PIN.</small></span></div></section>
      </>}
      {tab==='My Jobs' && <section className="workspace-panel"><h3>Assigned bookings</h3><div className="mechanic-preview-empty"><BriefcaseBusiness size={27}/><b>No assigned bookings</b><span>Only jobs assigned to your approved mechanic account will be shown.</span></div><div className="mechanic-preview-rule"><ShieldCheck size={17}/><span>PINs are verified on the server. They are never displayed in the mechanic job details.</span></div></section>}
      {tab==='Earnings' && <><section className="workspace-panel"><h3>Earnings summary</h3><div className="workspace-stats"><article><small>Mechanic share</small><b>80%</b></article><article><small>FixKaro commission</small><b>20%</b></article><article><small>Security deposit target</small><b>₹2,000</b></article></div><p className="workspace-muted">Actual amounts, commission and deposit balance are calculated and loaded from the server after login.</p></section><section className="workspace-panel"><h3>Payment method for a booking</h3><p className="workspace-muted">Choose the method recorded for the customer’s payment on the assigned job.</p><div className="mechanic-preview-payments"><button className={payment==='cash'?'selected':''} onClick={()=>setPayment('cash')}><Banknote/><b>Cash</b><small>Customer pays the mechanic at home.</small></button><button className={payment==='online'?'selected':''} onClick={()=>setPayment('online')}><CreditCard/><b>Online</b><small>Customer pays FixKaro through its QR/payment gateway.</small></button></div><p className="workspace-muted">{payment?'Preview selection only. In a live booking, payment status is confirmed by the server.':'No booking selected in preview.'}</p></section></>}
      {tab==='Availability' && <section className="workspace-panel"><h3>Job availability</h3><p className="workspace-muted">Only Owner-approved mechanics with the required security deposit and no assignment block can receive jobs.</p><div className="workspace-toggle"><span><b>{availability?'Online':'Offline'}</b><small>{availability?'Ready to receive eligible assignments':'Not receiving new jobs'}</small></span><button className={availability?'toggle on':'toggle'} onClick={()=>setAvailability(v=>!v)}>{availability?'Go offline':'Go online'}</button></div></section>}
      {tab==='Profile' && <section className="workspace-panel"><h3>Mechanic profile</h3><div className="mechanic-preview-empty"><CircleUserRound size={27}/><b>Profile details appear after login</b><span>Approved profile, service skills, work areas and KYC status are loaded securely from your account.</span></div></section>}
      <footer className="mechanic-preview-footer"><span><ShieldCheck size={14}/> Secure mechanic-only workspace</span><a href="/mechanic">Go to Mechanic Login <ArrowLeft size={14}/></a></footer>
    </main>
  </div>
}
