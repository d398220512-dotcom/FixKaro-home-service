import { useState } from 'react'
import { X, UserRound, Wrench, ShieldCheck, ArrowRight, UploadCloud } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'
type MechanicStep = 'mobile' | 'details' | 'submitted'

export default function Dashboard({ role, onClose }: { role: Role; onClose: () => void }) {
  const isPrivileged = role === 'owner' || role === 'employee'
  const [activeRole, setActiveRole] = useState<'customer' | 'mechanic'>(role === 'mechanic' ? 'mechanic' : 'customer')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [mechanicStep, setMechanicStep] = useState<MechanicStep>('mobile')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [stateName, setStateName] = useState('Telangana')
  const [city, setCity] = useState('Hyderabad')
  const [area, setArea] = useState('')
  const [pincode, setPincode] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([])
  const [documentType, setDocumentType] = useState<'aadhaar' | 'pan'>('aadhaar')
  const [documentFile, setDocumentFile] = useState<File | null>(null)

  const currentRole = isPrivileged ? role : activeRole
  const isCustomer = currentRole === 'customer'
  const roleTitle = currentRole === 'owner' ? 'Owner' : currentRole === 'employee' ? 'Employee' : currentRole === 'mechanic' ? 'Mechanic' : 'Customer'
  const toggleCategory = (category: string) => {
    setSelectedCategories(old => old.includes(category) ? old.filter(x => x !== category) : [...old, category])
  }
  const toggleSubcategory = (subcategory: string) => {
    setSelectedSubcategories(old => old.includes(subcategory) ? old.filter(x => x !== subcategory) : [...old, subcategory])
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setNotice('')
    if (!isPrivileged && mode === 'signup' && password !== confirmPassword) {
      setNotice('Password aur Confirm Password match nahi karte.')
      return
    }
    setNotice(isPrivileged
      ? roleTitle + ' authentication abhi connect nahi hai. Bina verified credentials ke dashboard access nahi diya jayega.'
      : 'Login / Sign Up screen ready hai. Account authentication next step mein connect hoga. Abhi verified login ke bina dashboard nahi khulega.')
  }

  const continueFromMobile = (event: React.FormEvent) => {
    event.preventDefault()
    if (!/^\\+?[0-9]{10,13}$/.test(mobile.replace(/[\\s-]/g, ''))) {
      setNotice('Valid mobile / WhatsApp number enter karein.')
      return
    }
    setNotice('')
    setMechanicStep('details')
  }

  const submitMechanicDetails = (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !email.trim() || !address.trim() || !area.trim() || !pincode.trim()) {
      setNotice('Please sabhi required personal aur address details bharein.')
      return
    }
    if (!selectedCategories.length) {
      setNotice('Kam se kam ek service category select karein.')
      return
    }
    if (!documentFile) {
      setNotice('Aadhaar Card ya PAN Card document upload karna zaroori hai.')
      return
    }
    if (password !== confirmPassword) {
      setNotice('Password aur Confirm Password match nahi karte.')
      return
    }
    setNotice('')
    setMechanicStep('submitted')
  }

  return <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" style={{ position:'relative', width:'min(620px, 94vw)', maxHeight:'92vh', overflowY:'auto', background:'#fff', color:'#252a31', borderRadius:22, padding:24, boxSizing:'border-box', boxShadow:'0 24px 80px rgba(28,35,45,.22)' }}>
    <button type="button" onClick={onClose} aria-label="Close" style={{ position:'absolute', right:18, top:18, border:0, background:'#f3f4f6', borderRadius:10, padding:9, cursor:'pointer' }}><X size={19}/></button>
    <div style={{ color:'#f07824', fontWeight:800, letterSpacing:1, fontSize:12 }}>FIXKARO · YOUR HOME, OUR CARE</div>
    <h2 id="auth-title" style={{ fontSize:30, margin:'10px 40px 5px 0' }}>{isPrivileged ? roleTitle + ' Login' : currentRole + ' Portal'}</h2>
    <p style={{ color:'#68717d', marginTop:0 }}>{isPrivileged ? 'Authorized ' + roleTitle.toLowerCase() + ' access only.' : 'Login or create your account to continue.'}</p>

    {!isPrivileged && <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9, margin:'20px 0 14px' }}>
      <button type="button" onClick={() => { setActiveRole('customer'); setNotice('') }} style={tabStyle(activeRole==='customer')}><UserRound size={18}/> Customer</button>
      <button type="button" onClick={() => { setActiveRole('mechanic'); setNotice('') }} style={tabStyle(activeRole==='mechanic')}><Wrench size={18}/> Mechanic</button>
    </div>}

    {!isPrivileged && <div style={{ display:'flex', background:'#f2f3f5', borderRadius:11, padding:4, marginBottom:18 }}>
      <button type="button" onClick={() => { setMode('login'); setNotice('') }} style={modeStyle(mode==='login')}>Login</button>
      <button type="button" onClick={() => { setMode('signup'); setNotice(''); setMechanicStep('mobile') }} style={modeStyle(mode==='signup')}>Sign Up</button>
    </div>}

    {!isPrivileged && activeRole==='mechanic' && mode==='signup' ? (
      mechanicStep==='mobile' ? <form onSubmit={continueFromMobile}>
        <h3 style={{margin:'8px 0'}}>Step 1 · Mobile Number</h3>
        <p style={{color:'#68717d',fontSize:13}}>Apna WhatsApp/mobile number enter karein. Iske baad mechanic details form khulega.</p>
        <label style={labelStyle}>Mobile / WhatsApp Number<input required type="tel" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="+91 XXXXX XXXXX" style={field}/></label>
        <button type="submit" style={primaryButton}>Continue to Registration <ArrowRight size={17}/></button>
        <p style={{fontSize:12,color:'#8a5a32'}}>OTP sending and verification will be connected with the authentication service before launch.</p>
      </form> : mechanicStep==='details' ? <form onSubmit={submitMechanicDetails}>
        <h3 style={{margin:'8px 0'}}>Step 2 · Mechanic Registration</h3>
        <p style={{color:'#68717d',fontSize:13}}>Mobile: <b>{mobile}</b> · Ab apni details aur service skills bharein.</p>
        <div style={sectionStyle}>Personal Details</div>
        <label style={labelStyle}>Full Name *<input required value={name} onChange={e=>setName(e.target.value)} placeholder="As per ID proof" style={field}/></label>
        <label style={labelStyle}>Email Address *<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" style={field}/></label>
        <div style={sectionStyle}>Full Address</div>
        <label style={labelStyle}>House No., Street / Colony *<input required value={address} onChange={e=>setAddress(e.target.value)} placeholder="House number, street, colony" style={field}/></label>
        <label style={labelStyle}>Landmark<input value={landmark} onChange={e=>setLandmark(e.target.value)} placeholder="Nearby landmark" style={field}/></label>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
          <label style={labelStyle}>State *<input required value={stateName} onChange={e=>setStateName(e.target.value)} style={field}/></label>
          <label style={labelStyle}>City *<input required value={city} onChange={e=>setCity(e.target.value)} style={field}/></label>
          <label style={labelStyle}>Area / Locality *<input required value={area} onChange={e=>setArea(e.target.value)} placeholder="Your area" style={field}/></label>
          <label style={labelStyle}>PIN Code *<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pincode} onChange={e=>setPincode(e.target.value)} placeholder="6 digit PIN" style={field}/></label>
        </div>
        <div style={sectionStyle}>Service Categories & Skills</div>
        <p style={{fontSize:13,color:'#68717d'}}>Jin services ka kaam aata hai, unhe select karein. Multiple categories allowed.</p>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
          {serviceCatalog.map(category=><label key={category.name} style={checkStyle}><input type="checkbox" checked={selectedCategories.includes(category.name)} onChange={()=>toggleCategory(category.name)}/><span>{category.name}</span></label>)}
        </div>
        {selectedCategories.map(categoryName=>{
          const category=serviceCatalog.find(x=>x.name===categoryName)
          return category ? <div key={categoryName} style={{marginTop:12,padding:12,border:'1px solid #f0d6c2',borderRadius:12}}>
            <b style={{fontSize:13}}>{categoryName} · Subcategories</b>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7,marginTop:8}}>
              {category.subcategories.map(sub=><label key={sub.name} style={{fontSize:12,display:'flex',gap:6,alignItems:'flex-start'}}><input type="checkbox" checked={selectedSubcategories.includes(categoryName+'::'+sub.name)} onChange={()=>toggleSubcategory(categoryName+'::'+sub.name)}/>{sub.name}</label>)}
            </div>
          </div> : null
        })}
        <div style={sectionStyle}>Identity Verification · KYC</div>
        <label style={labelStyle}>Choose ID Proof *<select value={documentType} onChange={e=>setDocumentType(e.target.value as 'aadhaar'|'pan')} style={field}><option value="aadhaar">Aadhaar Card</option><option value="pan">PAN Card</option></select></label>
        <label style={{...labelStyle,border:'1px dashed #e7a16f',padding:14,borderRadius:12,background:'#fffaf6'}}>
          <span style={{display:'flex',gap:8,alignItems:'center'}}><UploadCloud size={18} color="#f07824"/> Upload {documentType==='aadhaar'?'Aadhaar':'PAN'} Card * </span>
          <input required type="file" accept="image/*,.pdf" onChange={e=>setDocumentFile(e.target.files?.[0]||null)} style={{...field,border:0,paddingLeft:0}}/>
          <small style={{color:'#68717d'}}>Document private KYC review ke liye hoga; public profile par nahi dikhega.</small>
          {documentFile && <small style={{display:'block',color:'#287a45'}}>{documentFile.name}</small>}
        </label>
        <div style={sectionStyle}>Account Password</div>
        <label style={labelStyle}>Password *<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" style={field}/></label>
        <label style={labelStyle}>Confirm Password *<input required minLength={8} type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" style={field}/></label>
        <button type="submit" style={primaryButton}>Submit for Owner Review <ArrowRight size={17}/></button>
        <button type="button" onClick={()=>{setMechanicStep('mobile');setNotice('')}} style={{...secondaryButton,marginTop:9}}>Back to Mobile Number</button>
      </form> : <div style={{padding:18,background:'#fff7ef',borderRadius:14}}>
        <ShieldCheck size={32} color="#f07824"/>
        <h3>Registration Submitted</h3>
        <p style={{fontSize:14,lineHeight:1.6}}>Aapki details Owner review ke liye taiyar hain. Approval ke baad FixKaro aapko unique Mechanic ID issue karega. ₹2,000 refundable security deposit complete hone par account Active hoga.</p>
        <b>Status: Owner Approval Pending</b>
        <p style={{fontSize:12,color:'#68717d'}}>Demo UI only: submission abhi server/database mein save nahi hota. OTP, secure KYC upload aur Owner approval backend connect karna baaki hai.</p>
      </div>
    ) : <form onSubmit={submit}>
      {!isPrivileged && mode==='signup' && <label style={labelStyle}>Full Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" style={field}/></label>}
      <label style={labelStyle}>{isPrivileged ? 'Authorized Email Address' : isCustomer ? 'WhatsApp Mobile Number' : 'Mobile / WhatsApp Number'}<input required value={isCustomer && !isPrivileged ? identity : identity} onChange={e=>setIdentity(e.target.value)} type={isCustomer && !isPrivileged?'tel':'text'} placeholder={isCustomer && !isPrivileged?'+91 XXXXX XXXXX':'+91 XXXXX XXXXX'} style={field}/></label>
      <label style={labelStyle}>Password<input required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="At least 8 characters" style={field}/></label>
      {!isPrivileged && mode==='signup' && <label style={labelStyle}>Confirm Password<input required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} type="password" placeholder="Re-enter password" style={field}/></label>}
      <button type="submit" style={primaryButton}>{isPrivileged ? 'Secure Login' : mode==='login'?'Login':'Create Account'} <ArrowRight size={17}/></button>
    </form>}
    {notice && <p role="status" style={{ padding:12, background:'#fff4eb', color:'#8b481c', borderRadius:10, fontSize:13, lineHeight:1.5 }}>{notice}</p>}
    <div style={{ display:'flex', gap:8, alignItems:'center', color:'#69727d', fontSize:12, marginTop:16 }}><ShieldCheck size={17} color="#f07824"/> <span>{isPrivileged ? 'Private staff portal. Authentication must be verified before dashboard access.' : 'Account access remains locked until authentication is connected.'}</span></div>
  </div>
}

const field: React.CSSProperties = { display:'block', width:'100%', boxSizing:'border-box', marginTop:7, padding:'13px 12px', border:'1px solid #dfe3e8', borderRadius:10, fontSize:14, outlineColor:'#f07824' }
const labelStyle: React.CSSProperties = { display:'block',fontSize:13,fontWeight:700,marginBottom:13 }
const sectionStyle: React.CSSProperties = {fontSize:15,fontWeight:800,margin:'20px 0 12px',paddingBottom:8,borderBottom:'1px solid #eee'}
const checkStyle: React.CSSProperties = {fontSize:12,display:'flex',gap:7,alignItems:'flex-start',padding:9,border:'1px solid #e6e8eb',borderRadius:9}
const primaryButton: React.CSSProperties = {width:'100%',display:'flex',justifyContent:'center',alignItems:'center',gap:8,border:0,borderRadius:11,padding:14,background:'#f07824',color:'#fff',fontWeight:800,fontSize:15,cursor:'pointer'}
const secondaryButton: React.CSSProperties = {width:'100%',border:'1px solid #ddd',borderRadius:11,padding:12,background:'#fff',fontWeight:700,cursor:'pointer'}
const tabStyle = (active:boolean): React.CSSProperties => ({display:'flex',justifyContent:'center',alignItems:'center',gap:8,padding:12,borderRadius:11,border:active?'2px solid #f07824':'1px solid #e1e4e8',background:active?'#fff4eb':'#fff',color:'#303640',fontWeight:700,cursor:'pointer'})
const modeStyle = (active:boolean): React.CSSProperties => ({flex:1,border:0,borderRadius:8,padding:11,background:active?'#f07824':'transparent',color:active?'white':'#59616c',fontWeight:700,cursor:'pointer'})
