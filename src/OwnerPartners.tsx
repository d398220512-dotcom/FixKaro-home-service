import { useCallback, useEffect, useState } from 'react'
import { FileText, MessageCircle, Phone } from 'lucide-react'
import { documentLink, loadOwnerPartners, partnerError, reviewPartner, type OwnerPartner, type PartnerStatus } from './services/partner'
import './PartnerPortal.css'

const filters: { key: PartnerStatus; label: string }[] = [{ key: 'pending', label: 'Nayi request' }, { key: 'approved', label: 'Approved' }, { key: 'rejected', label: 'Rejected' }, { key: 'suspended', label: 'Roke hue' }]
const tone: Record<PartnerStatus, string> = { pending: 'requested', approved: 'completed', rejected: 'cancelled', suspended: 'cancelled' }

function PartnerCard({ partner: p, onReview, flash }: { partner: OwnerPartner; onReview: (p: OwnerPartner, a: 'approve' | 'reject' | 'suspend', note?: string) => Promise<boolean>; flash: (t: string) => void }) {
  const [asking, setAsking] = useState<'' | 'reject' | 'suspend'>('')
  const [note, setNote] = useState('')
  const [doc, setDoc] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (action: 'approve' | 'reject' | 'suspend', why = '') => { setBusy(true); if (await onReview(p, action, why)) setAsking(''); setBusy(false) }
  const openDocument = async () => { if (doc) { setDoc(''); return } setBusy(true); try { setDoc(await documentLink(p.id, p.document)) } catch { flash('Document nahi khula. Dobara try karein.') } finally { setBusy(false) } }
  const kind = p.documentType === 'pan' ? 'PAN Card' : 'Aadhaar Card'
  return <article className="op-card"><header><div><b>{p.fullName}</b><small>{p.city} · {new Date(p.created).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</small></div><span className={'op-status op-' + tone[p.status]}>{filters.find(f => f.key === p.status)?.label}</span></header>
    <dl><div className="op-wide"><dt>Kaam</dt><dd>{p.skills}</dd></div><div><dt>Anubhav</dt><dd>{p.experienceYears} saal</dd></div><div><dt>Mobile</dt><dd>{p.phone}</dd></div><div className="op-wide"><dt>Email</dt><dd>{p.email}</dd></div>{p.reviewNote && <div className="op-wide"><dt>Karan</dt><dd>{p.reviewNote}</dd></div>}</dl>
    <div className="op-actions"><a href={'tel:' + p.phone}><Phone size={15} /> Call</a><a href={'https://wa.me/' + p.phone.replace(/\D/g, '')} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a><button disabled={busy} onClick={() => void openDocument()}><FileText size={15} /> {doc ? 'Document band karein' : kind + ' dekhein'}</button>
      {p.status !== 'approved' && <button className="d-primary" disabled={busy} onClick={() => void run('approve')}>{p.status === 'suspended' ? 'Dobara chalu karein' : 'Approve'}</button>}{p.status === 'pending' && <button className="d-danger" onClick={() => setAsking(asking ? '' : 'reject')}>Reject</button>}{p.status === 'approved' && <button className="d-danger" onClick={() => setAsking(asking ? '' : 'suspend')}>Rokein</button>}</div>
    {doc && (p.document.toLowerCase().endsWith('.pdf') ? <p><a className="d-link" href={doc} target="_blank" rel="noreferrer">{kind} ki PDF kholein</a></p> : <img className="po-doc" src={doc} alt={`${p.fullName} ka ${kind}`} />)}
    {asking && <form className="op-form" onSubmit={e => { e.preventDefault(); void run(asking, note) }}><label>Karan (partner ko email mein dikhega)<input required maxLength={1000} value={note} onChange={e => setNote(e.target.value)} placeholder={asking === 'reject' ? 'Document ki photo saaf nahi hai' : ''} /></label><button className="d-danger" disabled={busy}>{asking === 'reject' ? 'Reject karein' : 'Partner ko rokein'}</button></form>}
  </article>
}

export default function OwnerPartners({ flash }: { flash: (text: string) => void }) {
  const [partners, setPartners] = useState<OwnerPartner[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState<PartnerStatus>('pending')
  const load = useCallback(async () => { try { setPartners(await loadOwnerPartners()); setFailed(false) } catch { setFailed(true) } }, [])
  useEffect(() => { void load() }, [load])
  if (!partners) return <p className="d-empty">{failed ? 'Partners load nahi hue. Backend laga hai ya nahi, aur internet check karein.' : 'Partners load ho rahe hain…'}</p>
  const review = async (p: OwnerPartner, action: 'approve' | 'reject' | 'suspend', note = '') => {
    try { await reviewPartner(p.id, action, note); await load(); flash(`${p.fullName}: ${action === 'approve' ? 'approve ho gaya. Ab inhe booking de sakte hain.' : action === 'reject' ? 'request reject ho gayi.' : 'partner rok diya gaya.'}`); return true } catch (e) { flash(partnerError(e)); return false }
  }
  const shown = partners.filter(p => p.status === filter)
  return <><div className="d-chips">{filters.map(f => <button key={f.key} className={filter === f.key ? 'active' : ''} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label} ({partners.filter(p => p.status === f.key).length})</button>)}</div>
    {shown.length ? shown.map(p => <PartnerCard key={p.id + p.status} partner={p} onReview={review} flash={flash} />) : <p className="d-empty">{filter === 'pending' ? 'Abhi koi nayi request nahi hai. Partner fixkaro.store/partner se request bhejte hain.' : 'Yahan koi partner nahi hai.'}</p>}</>
}
