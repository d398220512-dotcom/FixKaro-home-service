import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { addMoneyEntry, cancelMoneyEntry, decidePayment, loadOwnerMoney, moneyError, newKey, onDay, proofLink, rupees, saveMoneySettings, settlePayment, type MoneyEntry, type OwnerMoney as Money, type PartnerAccount, type PayMethod } from './services/money'
import './money.css'

type Work = (job: () => Promise<unknown>, done: string) => Promise<boolean>

function Settings({ money, work }: { money: Money; work: Work }) {
  const [form, setForm] = useState({ commissionPercent: String(money.commissionPercent), upiId: money.upiId, upiName: money.upiName, limit: String((money.dueLimitPaise ?? 0) / 100) })
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); await work(() => saveMoneySettings({ commissionPercent: form.commissionPercent, upiId: form.upiId.trim(), upiName: form.upiName, ...(money.dueLimitPaise === undefined ? {} : { dueLimitPaise: Math.round(Number(form.limit) * 100) }) }), 'Setting save ho gayi.'); setBusy(false) }
  return <form className="oc-form" onSubmit={submit}>
    <label>FixKaro ka commission (%)<input required type="number" inputMode="numeric" min={0} max={90} step={1} value={form.commissionPercent} onChange={set('commissionPercent')} /></label><p>Naya % sirf aage ki jobs par lagega. Purani jobs ka hisaab nahi badlega.</p>
    <label>Aapki UPI ID<input maxLength={120} autoCapitalize="none" autoCorrect="off" value={form.upiId} onChange={set('upiId')} placeholder="naam@okaxis" /></label><label>UPI par naam<input maxLength={80} value={form.upiName} onChange={set('upiName')} placeholder="FixKaro" /></label><p>Customer isi UPI ID par paisa bhejega. Save karne se pehle ek-ek akshar mila lein.</p>
    {money.dueLimitPaise !== undefined && <><label>Partner par zyada se zyada kitna baaki (₹)<input required type="number" inputMode="numeric" min={0} max={1000000} step={1} value={form.limit} onChange={set('limit')} /></label><p>Isse zyada baaki hone par partner nayi job accept nahi kar payega. 0 likhenge to koi rok nahi lagegi.</p></>}
    <button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Setting save karein'}</button>
  </form>
}

function Entry({ entry: e, work }: { entry: MoneyEntry; work: Work }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const job = e.kind === 'job', other: PayMethod = e.method === 'cash' ? 'upi' : 'cash', names = { cash: 'Cash', upi: 'UPI' }
  const fix = async () => { setBusy(true); if (await work(() => job ? settlePayment(e.booking, other) : cancelMoneyEntry(e.id), job ? `${e.bookingCode}: ab ${names[other]} darj hai.` : 'Entry radd ho gayi.')) setAsking(false); setBusy(false) }
  return <li className={e.cancelled ? 'mo-off' : ''}><div><b>{job ? e.title : e.kind === 'payout' ? 'Partner ko diye' : 'Partner se mile'}</b><small>{onDay(e.created)}{job ? ` · ${e.bookingCode} · ${e.method ? names[e.method] : ''}${e.confirmed ? '' : ' (jaanch baaki)'}` : ''}{!job && !e.confirmed && !e.cancelled ? ' · jaanch baaki' : ''}{e.utr ? ' · UTR ' + e.utr : ''}{e.note ? ' · ' + e.note : ''}</small>{e.cancelled && <small>{e.kind === 'collection' && !e.confirmed ? 'Manzoor nahi kiya' : 'Radd ki gayi entry'}</small>}</div>
    <div><b>{rupees(e.amountPaise)}</b>{job && <small>commission {rupees(e.commissionPaise)}</small>}</div>
    {!e.cancelled && e.confirmed && !asking && <button className="d-link" onClick={() => setAsking(true)}>{job ? 'Cash/UPI galat hai?' : 'Entry galat hai?'}</button>}
    {asking && <div className="op-form"><p>{job ? `Kya is job ka paisa ${names[other]} se mila tha? Partner ka hisaab usi se badal jaayega.` : `${rupees(e.amountPaise)} ki yeh entry radd karein? Rakam wapas baaki mein jud jaayegi.`}</p><div className="d-row"><button className="d-primary" disabled={busy} onClick={() => void fix()}>{job ? `Haan, ${names[other]} tha` : 'Haan, radd karein'}</button><button onClick={() => setAsking(false)}>Rehne dein</button></div></div>}
  </li>
}

function Claim({ entry: e, name, work, flash }: { entry: MoneyEntry; name: string; work: Work; flash: (t: string) => void }) {
  const [proof, setProof] = useState('')
  const [refusing, setRefusing] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const decide = async (received: boolean) => { setBusy(true); await work(() => decidePayment(e.id, received, note), `${name}: ${rupees(e.amountPaise)} ${received ? 'mil gaye, hisaab mein jud gaye.' : 'manzoor nahi kiye.'}`); setBusy(false) }
  const show = async () => { if (proof) { setProof(''); return } try { setProof(await proofLink(e)) } catch { flash('Screenshot nahi khula. Dobara try karein.') } }
  return <article className="op-card"><header><div><b>{name} · {rupees(e.amountPaise)}</b><small>{onDay(e.created)}{e.utr ? <> · UTR <span className="mo-id">{e.utr}</span></> : ' · UTR nahi diya'}</small></div></header>
    <p style={{ margin: '10px 0 12px' }}>Apne UPI app ya bank mein yeh paisa dekhkar hi manzoor karein. Sirf screenshot par bharosa na karein.</p>
    <div className="op-actions">{e.proof && <button onClick={() => void show()}>{proof ? 'Screenshot band karein' : 'Screenshot dekhein'}</button>}<button className="d-primary" disabled={busy} onClick={() => void decide(true)}>Paisa mil gaya</button><button className="d-danger" disabled={busy} onClick={() => setRefusing(!refusing)}>Nahi mila</button></div>
    {proof && <img className="po-doc" src={proof} alt={`${name} ki payment ka screenshot`} />}
    {refusing && <form className="op-form" onSubmit={x => { x.preventDefault(); void decide(false) }}><label>Karan (partner ko dikhega)<input required maxLength={300} value={note} onChange={x => setNote(x.target.value)} placeholder="Is UTR ka paisa nahi aaya" /></label><button className="d-danger" disabled={busy}>Payment manzoor nahi</button></form>}
  </article>
}

function Account({ account: a, limit, work }: { account: PartnerAccount; limit: number; work: Work }) {
  const [open, setOpen] = useState<'' | 'pay' | 'list'>('')
  const due = Math.abs(a.balancePaise), kind = a.balancePaise > 0 ? 'payout' : 'collection'
  const [amount, setAmount] = useState(String(due / 100))
  const [note, setNote] = useState('')
  const [key, setKey] = useState(newKey)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setAmount(String(due / 100)) }, [due])
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const amountPaise = Math.round(Number(amount) * 100)
    if (await work(() => addMoneyEntry({ partner: a.user, kind, amountPaise, note, key }), `${a.name}: ${rupees(amountPaise)} ${kind === 'payout' ? 'dena' : 'milna'} darj ho gaya.`)) { setOpen(''); setNote(''); setKey(newKey()) }
    setBusy(false)
  }
  return <article className="op-card"><header><div><b>{a.name}</b><small>{a.phone}</small></div></header>
    <p className={'mo-bal' + (a.balancePaise > 0 ? ' mo-give' : a.balancePaise < 0 ? ' mo-get' : '')}>{a.balancePaise === 0 ? 'Hisaab barabar hai' : <>{a.balancePaise > 0 ? 'Aapko dena hai' : 'Aapko lena hai'} <b>{rupees(due)}</b></>}</p>
    {limit > 0 && -a.balancePaise > limit && <p className="mo-no">Limit se zyada baaki hai, isliye nayi job accept nahi kar sakte.</p>}
    <div className="op-actions" style={{ marginTop: 12 }}>{due > 0 && <button className="d-primary" onClick={() => setOpen(open === 'pay' ? '' : 'pay')}>{kind === 'payout' ? 'Paisa de diya' : 'Paisa mil gaya'}</button>}<button onClick={() => setOpen(open === 'list' ? '' : 'list')}>{open === 'list' ? 'Hisaab band karein' : 'Poora hisaab'}</button></div>
    {open === 'pay' && <form className="op-form" onSubmit={save}><p>{kind === 'payout' ? 'Pehle partner ko UPI, bank ya cash se paisa dein, phir yahan likhein. Yeh button paisa nahi bhejta.' : 'Partner se paisa milne ke baad yahan likhein.'}</p><label>Kitne rupaye<input required type="number" inputMode="decimal" min={1} max={due / 100} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label><label>Note (zaroori nahi)<input maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="Jaise: PhonePe se" /></label><button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Entry save karein'}</button></form>}
    {open === 'list' && (a.entries.length ? <ul className="mo-list">{a.entries.map(e => <Entry key={e.id + e.method + e.cancelled} entry={e} work={work} />)}</ul> : <p style={{ marginTop: 12 }}>Abhi koi len-den nahi hai.</p>)}
  </article>
}

export default function OwnerMoney({ flash }: { flash: (text: string) => void }) {
  const [money, setMoney] = useState<Money | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => { try { setMoney(await loadOwnerMoney()); setFailed(false) } catch { setFailed(true) } }, [])
  useEffect(() => { void load() }, [load])
  const work: Work = async (job, done) => {
    try { await job(); await load(); flash(done); return true } catch (e) { flash(moneyError(e)); return false }
  }
  if (!money) return <p className="d-empty">{failed ? <>Hisaab load nahi hua. <button className="d-link" onClick={() => void load()}>Dobara try karein</button></> : 'Hisaab load ho raha hai…'}</p>
  const settle = async (id: string, code: string, method: PayMethod) => { setBusy(true); await work(() => settlePayment(id, method), `${code}: ${method === 'cash' ? 'Cash' : 'UPI'} payment darj ho gaya.`); setBusy(false) }
  const give = money.partners.reduce((n, p) => n + Math.max(p.balancePaise, 0), 0), take = money.partners.reduce((n, p) => n + Math.max(-p.balancePaise, 0), 0)
  return <>
    <section className="mo-top"><span>Is mahine ki commission</span><strong>{rupees(money.commissionMonthPaise)}</strong><p>Ab tak kul {rupees(money.commissionTotalPaise)}</p></section>
    <dl className="mo-sums" style={{ gridTemplateColumns: '1fr 1fr' }}><div className="mo-give"><dt>Partners ko dena hai</dt><dd>{rupees(give)}</dd></div><div className="mo-get"><dt>Partners se lena hai</dt><dd>{rupees(take)}</dd></div></dl>
    {money.claims && money.claims.length > 0 && <section><h2>Partner ne payment bheji ({money.claims.length})</h2>{money.claims.map(e => <Claim key={e.id} entry={e} name={money.partners.find(p => p.user === e.partner)?.name ?? 'Partner'} work={work} flash={flash} />)}</section>}
    {money.pending.length > 0 && <section><h2>Payment darj karein ({money.pending.length})</h2>{money.pending.map(p => <article className="op-card" key={p.id}><header><div><b>{p.serviceId} · {rupees(p.amountPaise)}</b><small>{p.bookingCode} · {p.customer} · {p.partnerName}</small></div></header>
      <p style={{ margin: '10px 0 12px' }}>{p.said === 'upi' ? 'Partner ke hisaab se customer ne UPI kiya. Apne UPI app mein dekhkar batayein.' : 'Customer ne paisa kaise diya?'}</p>
      <div className="op-actions"><button className="d-primary" disabled={busy} onClick={() => void settle(p.id, p.bookingCode, 'upi')}>UPI mere paas aaya</button><button disabled={busy} onClick={() => void settle(p.id, p.bookingCode, 'cash')}>Cash partner ne liya</button></div></article>)}</section>}
    <section><h2>Partner ka hisaab</h2>{money.partners.length ? money.partners.map(a => <Account key={a.user} account={a} limit={money.dueLimitPaise ?? 0} work={work} />) : <p className="d-empty">Partner approve karte hi uska hisaab yahan dikhega.</p>}</section>
    <section><h2>Commission aur UPI</h2><Settings money={money} work={work} /></section>
  </>
}
