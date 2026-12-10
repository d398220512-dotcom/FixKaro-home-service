import { useEffect, useState } from 'react'
import { X, ShieldCheck } from 'lucide-react'
import { listPublishedPolicies, type LegalPolicy } from './services/legalPolicies'
import './LegalPolicies.css'

export default function PublicPolicies({onClose}:{onClose:()=>void}) {
  const [items,setItems]=useState<LegalPolicy[]>([])
  const [selected,setSelected]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{let active=true;listPublishedPolicies().then(rows=>{if(active){setItems(rows);setSelected(rows[0]?.id||'')}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Published policies are unavailable.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[])
  const current=items.find(p=>p.id===selected)||items[0]
  return <div className="policy-overlay" role="dialog" aria-modal="true" aria-label="FixKaro policies"><section className="policy-window"><header><div><ShieldCheck/><span><b>FixKaro Policies</b><small>Published policies for customers, mechanics and employees</small></span></div><button onClick={onClose} aria-label="Close policies"><X/></button></header>
    {loading?<p className="policy-empty">Loading published policies…</p>:error?<div className="policy-empty"><p>{error}</p><p>For support, email <a href="mailto:divakarm552@gmail.com">divakarm552@gmail.com</a>.</p></div>:!items.length?<div className="policy-empty"><p>No policies are published yet.</p><p>FixKaro is preparing this information. Before booking, contact support at <a href="mailto:divakarm552@gmail.com">divakarm552@gmail.com</a> if you need a policy document.</p></div>:<div className="policy-body"><nav>{items.map(p=><button key={p.id} className={current?.id===p.id?'active':''} onClick={()=>setSelected(p.id)}>{p.title}<small>{p.audience}</small></button>)}</nav><article><span>{current?.category} · {current?.audience}</span><h2>{current?.title}</h2><small>Version {current?.version} · Last updated {current?.updated?new Date(current.updated).toLocaleDateString('en-IN'):'—'}</small><div>{current?.content}</div></article></div>}
    <footer>FixKaro · Your Home, Our Care</footer></section></div>
}
