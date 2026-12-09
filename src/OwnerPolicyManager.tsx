import { useEffect, useState } from 'react'
import { Eye, FilePlus2, Save, Trash2, RefreshCw } from 'lucide-react'
import { POLICY_CATALOG, listOwnerPolicies, listPolicyVersions, saveOwnerPolicy, deleteOwnerPolicy, type LegalPolicy } from './services/legalPolicies'

type PolicyDraft = {id:string;slug:string;title:string;category:string;audience:string;content:string;status:'draft'|'published'|'archived'}
const blank = ():PolicyDraft => ({id:'',slug:'',title:'',category:'Legal & Privacy',audience:'Everyone',content:'',status:'draft'})
export default function OwnerPolicyManager({onNotice}:{onNotice:(message:string)=>void}) {
  const [items,setItems]=useState<LegalPolicy[]>([])
  const [draft,setDraft]=useState(blank())
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [versions,setVersions]=useState<Array<{id:string;version:number;status:string;created?:string}>>([])
  const [preview,setPreview]=useState(false)
  const refresh=async()=>{setLoading(true);try{setItems(await listOwnerPolicies())}catch(e){onNotice(e instanceof Error?e.message:'Policies could not be loaded.')}finally{setLoading(false)}}
  useEffect(()=>{void refresh()},[])
  const edit=async(p:LegalPolicy)=>{setDraft({id:p.id,slug:p.slug,title:p.title,category:p.category,audience:p.audience,content:p.content,status:p.status});try{setVersions(await listPolicyVersions(p.id) as Array<{id:string;version:number;status:string;created?:string}>)}catch(e){onNotice(e instanceof Error?e.message:'Version history unavailable.')}}
  const chooseTemplate=(slug:string)=>{const p=POLICY_CATALOG.find(x=>x.slug===slug);if(!p)return;setVersions([]);setDraft({...blank(),slug:p.slug,title:p.title,category:p.category,audience:p.audience})}
  const save=async(status:'draft'|'published')=>{setBusy(true);try{const saved=await saveOwnerPolicy(draft.id||null,{slug:draft.slug||draft.title.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),title:draft.title,category:draft.category,audience:draft.audience,content:draft.content,status});onNotice(status==='published'?'Policy published. It is now visible to users.':'Policy draft saved.');setDraft({id:saved.id,slug:saved.slug,title:saved.title,category:saved.category,audience:saved.audience,content:saved.content,status:saved.status});setVersions(await listPolicyVersions(saved.id) as Array<{id:string;version:number;status:string;created?:string}>);await refresh()}catch(e){onNotice(e instanceof Error?e.message:'Policy was not saved.')}finally{setBusy(false)}}
  return <section className="owner-card">
    <div className="owner-card-head"><div><h3>Policy Management</h3><p>Create, edit, preview, publish, archive and maintain policy versions. Only published policies appear to users.</p></div><span>{loading?'LOADING':'OWNER ONLY'}</span></div>
    <div className="owner-fields">
      <label className="owner-field">Choose policy template<select value={draft.slug} onChange={e=>chooseTemplate(e.target.value)}><option value="">Select a policy to create</option>{POLICY_CATALOG.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label>
      <label className="owner-field">Policy title<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="Policy title"/></label>
      <label className="owner-field">Category<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{['Legal & Privacy','Booking & Payments','Mechanic Rules','Customer Protection','Community Rules','Internal Operations'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="owner-field">Who should see it?<select value={draft.audience} onChange={e=>setDraft({...draft,audience:e.target.value})}>{['Everyone','Customers','Mechanics','Employees'].map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    <label className="owner-field" style={{marginTop:14}}>Full policy text<textarea rows={12} value={draft.content} onChange={e=>setDraft({...draft,content:e.target.value})} placeholder="Write the complete policy here. Do not publish placeholders or unconfirmed business terms."/></label>
    <div className="owner-actions">
      <button onClick={()=>{setDraft(blank());setVersions([])}}><FilePlus2 size={14}/> New policy</button>
      <button onClick={()=>setPreview(true)} disabled={!draft.content.trim()}><Eye size={14}/> Preview</button>
      <button onClick={()=>save('draft')} disabled={busy||!draft.title.trim()||!draft.content.trim()}><Save size={14}/> Save draft</button>
      <button className="primary" onClick={()=>save('published')} disabled={busy||!draft.title.trim()||draft.content.trim().length<80}>Publish policy</button>
      <button onClick={refresh}><RefreshCw size={14}/> Refresh</button>
    </div>
    <p className="owner-muted">Publishing makes the policy publicly readable. Fill in verified legal business details, actual fees, refund terms and grievance contact before publishing. This tool does not provide legal approval.</p>
    {draft.id&&<><h4>Version history · {draft.title}</h4>{versions.map(v=><div className="owner-kv" key={v.id}><span>Version {v.version} · {v.status}</span><small>{v.created?new Date(v.created).toLocaleString('en-IN'):''}</small></div>)}</>}<h4>Policy library ({items.length})</h4>
    {items.map(p=><div className="owner-kv" key={p.id}><span><b>{p.title}</b><small style={{display:'block',marginTop:4}}>{p.category} · v{p.version} · {p.audience}</small></span><span>{p.status.toUpperCase()}<br/><button onClick={()=>edit(p)}>Edit</button> <button onClick={async()=>{if(!confirm('Delete this policy and its current record?'))return;try{await deleteOwnerPolicy(p.id);await refresh();onNotice('Policy deleted.')}catch(e){onNotice(e instanceof Error?e.message:'Delete failed.')}}}><Trash2 size={13}/> Delete</button></span></div>)}
    {!items.length&&!loading&&<p className="owner-muted">No policies saved yet. Select a template above to begin.</p>}
    {preview&&<div className="owner-preview-overlay"><div className="owner-preview-modal" style={{maxWidth:760,maxHeight:'85vh',overflow:'auto'}}><button className="owner-modal-close" onClick={()=>setPreview(false)}>×</button><span>POLICY PREVIEW · NOT PUBLISHED</span><h2>{draft.title||'Untitled policy'}</h2><p>{draft.category} · Audience: {draft.audience}</p><div style={{whiteSpace:'pre-wrap',fontSize:13,lineHeight:1.7,color:'#333'}}>{draft.content}</div><button className="primary" onClick={()=>setPreview(false)}>Close preview</button></div></div>}
  </section>
}
