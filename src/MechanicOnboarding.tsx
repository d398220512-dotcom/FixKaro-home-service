import { useEffect, useState } from 'react'
import { pocketbase } from './lib/pocketbase'
import { ShieldCheck, Upload, Save } from 'lucide-react'

type Profile = { fullName:string; phone:string; address:string; city:string; pincode:string; serviceAreas:string; skills:string; experienceYears:number; approvalStatus:string; kycStatus:string }
type PayoutProfile={accountHolderName:string;bankAccountNumber:string;ifsc:string;upiId:string;payoutMethod:string}
type DocumentRow = { id:string; documentType:string; reviewStatus:string; reviewReason:string; created:string }
const blank:Profile={fullName:'',phone:'',address:'',city:'Hyderabad',pincode:'',serviceAreas:'',skills:'',experienceYears:0,approvalStatus:'pending',kycStatus:'pending'}

export default function Service PartnerOnboarding({section}:{section:'Profile'|'Documents'}) {
 const [profile,setProfile]=useState<Profile>(blank),[docs,setDocs]=useState<DocumentRow[]>([]),[payout,setPayout]=useState<PayoutProfile>({accountHolderName:'',bankAccountNumber:'',ifsc:'',upiId:'',payoutMethod:'upi'})
 const [type,setType]=useState('aadhaar'),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const load=async()=>{
  if(!pocketbase)throw new Error('PocketBase connection is not configured.')
  const [p,d]=await Promise.all([
   pocketbase.send<Profile>('/api/fixkaro/mechanic/onboarding/profile',{method:'GET'}),
   pocketbase.send<DocumentRow[]>('/api/fixkaro/mechanic/onboarding/kyc',{method:'GET'})
  ])
  setProfile(p);setDocs(d);setPayout(await pocketbase.send<PayoutProfile>('/api/fixkaro/service-partner/payout-profile',{method:'GET'}))
 }
 useEffect(()=>{void load().catch(e=>setNotice(e instanceof Error?e.message:'Onboarding details unavailable.'))},[])
 const update=(key:keyof Profile,value:string|number)=>setProfile(old=>({...old,[key]:value}))
 const save=async()=>{
  if(!pocketbase)return
  setBusy(true);setNotice('')
  try{await pocketbase.send('/api/fixkaro/mechanic/onboarding/profile',{method:'POST',body:profile});setNotice('Profile details saved. Owner verification is still required.')}
  catch(e){setNotice(e instanceof Error?e.message:'Profile could not be saved.')}finally{setBusy(false)}
 }
 const savePayout=async()=>{if(!pocketbase)return;setBusy(true);setNotice('');try{await pocketbase.send('/api/fixkaro/service-partner/payout-profile',{method:'POST',body:payout});setNotice('Private payout details saved.')}catch(e){setNotice(e instanceof Error?e.message:'Payout details could not be saved.')}finally{setBusy(false)}}
 const upload=async()=>{
  const user=pocketbase?.authStore.model as {id?:string;role?:string}|null
  if(!pocketbase||!user?.id||user.role!=='mechanic')return setNotice('Service Partner login required.')
  if(!file)return setNotice('Please select Aadhaar Card or PAN Card.')
  if(file.size>10*1024*1024)return setNotice('File must be 10 MB or smaller.')
  if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))return setNotice('Upload JPG, PNG, WEBP or PDF only.')
  setBusy(true);setNotice('')
  try{
   const body=new FormData();body.append('mechanic',user.id);body.append('documentType',type);body.append('documentFile',file);body.append('reviewStatus','pending')
   await pocketbase.collection('mechanic_kyc_documents').create(body)
   setFile(null);await load();setNotice('Document submitted privately for Owner review.')
  }catch(e){setNotice(e instanceof Error?e.message:'Document upload failed.')}finally{setBusy(false)}
 }
 return <section className="workspace-panel">
  <h3>{section==='Profile'?'Service Partner registration details':'KYC & identity documents'}</h3>
  {notice&&<p className="workspace-notice" role="status">{notice}</p>}
  {section==='Profile'?<>
   <p className="workspace-muted">Apni details sahi bharein. Owner approval ke baad hi jobs milengi.</p>
   <label>Full name<input value={profile.fullName} onChange={e=>update('fullName',e.target.value)} /></label>
   <label>Mobile number<input inputMode="tel" value={profile.phone} onChange={e=>update('phone',e.target.value)} /></label>
   <label>Full address<textarea value={profile.address} onChange={e=>update('address',e.target.value)} /></label>
   <label>City<input value={profile.city} onChange={e=>update('city',e.target.value)} /></label>
   <label>PIN code<input inputMode="numeric" maxLength={6} value={profile.pincode} onChange={e=>update('pincode',e.target.value)} /></label>
   <label>Service areas / work areas<input value={profile.serviceAreas} onChange={e=>update('serviceAreas',e.target.value)} placeholder="Areas you can travel to" /></label>
   <label>Skills / services you can handle<textarea value={profile.skills} onChange={e=>update('skills',e.target.value)} placeholder="AC repair, electrician, plumbing..." /></label>
   <label>Work experience (years)<input type="number" min="0" max="60" value={profile.experienceYears} onChange={e=>update('experienceYears',Number(e.target.value))} /></label>
   <button className="workspace-primary" disabled={busy} onClick={()=>void save()}><Save size={15}/> {busy?'Saving…':'Save profile'}</button>
   <h4>Private bank / UPI payout details</h4>
   <label>Payout method<select value={payout.payoutMethod} onChange={e=>setPayout(v=>({...v,payoutMethod:e.target.value}))}><option value="upi">UPI</option><option value="bank">Bank account</option></select></label>
   {payout.payoutMethod==='upi'?<label>UPI ID<input value={payout.upiId} onChange={e=>setPayout(v=>({...v,upiId:e.target.value}))} placeholder="name@bank"/></label>:<>
    <label>Account holder name<input value={payout.accountHolderName} onChange={e=>setPayout(v=>({...v,accountHolderName:e.target.value}))}/></label>
    <label>Bank account number<input type="password" autoComplete="off" value={payout.bankAccountNumber} onChange={e=>setPayout(v=>({...v,bankAccountNumber:e.target.value}))}/></label>
    <label>IFSC<input value={payout.ifsc} onChange={e=>setPayout(v=>({...v,ifsc:e.target.value.toUpperCase()}))} maxLength={11}/></label>
   </>}
   <button className="workspace-primary" disabled={busy} onClick={()=>void savePayout()}><Save size={15}/> Save private payout details</button>
   <p className="workspace-muted">Approval: {profile.approvalStatus} · KYC: {profile.kycStatus}</p>
  </>:<>
   <p className="workspace-muted">Upload Aadhaar Card or PAN Card. Either one is required; you may also upload both. Files remain private for Owner review.</p>
   <label>Document type<select value={type} onChange={e=>setType(e.target.value)}><option value="aadhaar">Aadhaar Card</option><option value="pan">PAN Card</option></select></label>
   <label>Choose {type==='aadhaar'?'Aadhaar Card':'PAN Card'}<input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)} /></label>
   {file&&<p className="workspace-muted">{file.name} · {(file.size/1024/1024).toFixed(2)} MB</p>}
   <button className="workspace-primary" disabled={busy} onClick={()=>void upload()}><Upload size={15}/> {busy?'Uploading…':'Submit document'}</button>
   <h4>Submitted documents</h4>
   {docs.map(d=><div className="workspace-list-row" key={d.id}><span><b>{d.documentType==='aadhaar'?'Aadhaar Card':d.documentType==='pan'?'PAN Card':d.documentType}</b><small>{new Date(d.created).toLocaleDateString('en-IN')} · {d.reviewReason||''}</small></span><em>{d.reviewStatus}</em></div>)}
   {!docs.length&&<p className="workspace-muted">No documents submitted yet. Upload at least one: Aadhaar Card or PAN Card.</p>}
  </>}
  <p className="workspace-muted"><ShieldCheck size={14}/> Job access remains locked until the Owner approves your Service Partner account and KYC.</p>
 </section>
}
