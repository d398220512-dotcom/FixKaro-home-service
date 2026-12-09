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
    {loading?<p className="policy-empty">Loading published policies…</p>:error?<p className="policy-empty">{error}</p>:!items.length?<p className="policy-empty">No policies have been published yet. Please check again later.</p>:<div className="policy-body"><nav>{items.map(p=><button key={p.id} className={current?.id===p.id?'active':''} onClick={()=>setSelected(p.id)}>{p.title}<small>{p.audience}</small></button>)}</nav><article><span>{current?.category} · {current?.audience}</span><h2>{current?.title}</h2><small>Version {current?.version} · Last updated {current?.updated?new Date(current.updated).toLocaleDateString('en-IN'):'—'}</small><div>{current?.content}</div></article></div>}
    <footer>FixKaro · Your Home, Our Care</footer></section></div>
}
