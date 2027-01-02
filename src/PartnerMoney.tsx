import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import QrCode from './QrCode'
import { loadPartnerMoney, moneyError, newKey, onDay, reportPayment, rupees, upiLink, type MoneyEntry, type PartnerMoney as Money } from './services/money'
import './money.css'

function Row({ entry: e }: { entry: MoneyEntry }) {
  const job = e.kind === 'job', share = e.amountPaise - e.commissionPaise
  return <li className={e.cancelled ? 'mo-off' : ''}>
    <div><b>{job ? e.title : e.kind === 'payout' ? 'FixKaro ne aapko diye' : 'Aapne FixKaro ko diye'}</b><small>{onDay(e.created)}{job ? ` · ${e.bookingCode} · ${e.method === 'upi' ? 'UPI' : 'Cash'}` : ''}{e.utr ? ' · UTR ' + e.utr : ''}{e.note && !e.cancelled ? ' · ' + e.note : ''}</small>
      {job && <small>Daam {rupees(e.amountPaise)}, FixKaro {e.commissionPercent}%: {rupees(e.commissionPaise)}</small>}{e.cancelled && <small className="mo-no">{e.kind === 'collection' && !e.confirmed ? 'Manzoor nahi hua: ' + e.note : 'Radd ki gayi entry'}</small>}</div>
    <div><b>{rupees(job ? share : e.amountPaise)}</b>{!e.cancelled && (job || e.kind === 'collection') && <small>{!e.confirmed ? 'jaanch baaki' : job ? 'aapka hissa' : 'safal'}</small>}</div>
  </li>
}

function Pay({ money, due, onSent }: { money: Money; due: number; onSent: () => Promise<void> }) {
  const [amount, setAmount] = useState(String(due / 100))
  const [utr, setUtr] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const [key] = useState(newKey)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const paise = Math.round(Number(amount) * 100), valid = paise >= 100 && paise <= due
  const link = upiLink(money, valid ? paise : due, 'FixKaro commission')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!utr.trim() && !proof) { setError('UTR number likhein ya payment ka screenshot lagayein.'); return }
    setBusy(true); setError('')
    try { await reportPayment({ amountPaise: paise, utr, proof, key }); await onSent() } catch (x) { setError(moneyError(x)); setBusy(false) }
  }
  return <section><h2>FixKaro ko payment karein</h2><form className="oc-form" onSubmit={submit}>
    <label>Kitne rupaye bhejne hain<input required type="number" inputMode="decimal" min={1} max={due / 100} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    <div className="mo-scan"><QrCode text={link} label="FixKaro ko payment karne ka QR code" /><div><p><b>1. Paisa bhejein</b></p><p>Kisi bhi UPI app se QR scan karein, ya isi phone se neeche ka button dabayein.</p><a className="d-pay" href={link}>{rupees(valid ? paise : due)} UPI se bhejein</a><p>UPI ID: <b className="mo-id">{money.upiId}</b></p></div></div>
    <p><b>2. Payment ka saboot dein</b> (dono mein se koi ek zaroori hai)</p>
    <label>UTR number<input maxLength={30} autoCapitalize="characters" autoCorrect="off" value={utr} onChange={e => setUtr(e.target.value)} placeholder="12 ank ka number" /></label><p>Yeh UPI app mein us payment ke andar "UTR" ya "UPI transaction ID" ke naam se milta hai.</p>
    <label>Payment ka screenshot<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProof(e.target.files?.[0] ?? null)} /></label>
    {error && <p className="d-warn" role="alert">{error}</p>}
    <button className="d-primary" disabled={busy}>{busy ? 'Bhej rahe hain…' : 'Payment ki jaankari bhejein'}</button>
  </form></section>
}

export default function PartnerMoney() {
  const [money, setMoney] = useState<Money | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => { try { setMoney(await loadPartnerMoney()); setFailed(false) } catch { setFailed(true) } }, [])
  useEffect(() => { void load() }, [load])
  if (!money) return <p className="d-empty">{failed ? <>Kamai load nahi hui. <button className="d-link" onClick={() => void load()}>Dobara try karein</button></> : 'Kamai load ho rahi hai…'}</p>
  const b = money.balancePaise, waiting = money.claimedPaise ?? 0, due = -b - waiting, canReport = money.claimedPaise !== undefined
  return <>
    {money.blocked && <p className="d-warn" role="alert"><b>Nayi job accept karna abhi band hai.</b> Baaki commission {rupees(money.dueLimitPaise ?? 0)} ki limit se upar hai. Payment manzoor hote hi jobs phir chalu ho jaayengi.</p>}
    <section className={'mo-top' + (b < 0 ? ' mo-give' : b > 0 ? ' mo-get' : '')}><span>{b < 0 ? 'Aapko FixKaro ko dena hai' : b > 0 ? 'FixKaro se aapko milna hai' : 'Hisaab barabar hai'}</span><strong>{rupees(Math.abs(b))}</strong>
      <p>{b < 0 ? 'Yeh cash wali jobs ka commission hai, kyunki poora cash aapke paas aaya.' : b > 0 ? 'Yeh un jobs ka aapka hissa hai jinka paisa customer ne FixKaro ko UPI se diya.' : 'Abhi na kuch lena hai, na dena hai.'}</p>
      {waiting > 0 && <p><b>{rupees(waiting)} ki payment ki jaanch ho rahi hai.</b> Owner ke manzoor karte hi baaki kam ho jaayega.</p>}
      {b < 0 && !money.upiId && <p>FixKaro ne abhi UPI ID nahi jodi hai. Payment ke liye neeche WhatsApp par baat karein.</p>}
      {money.checkingPaise > 0 && <p>{rupees(money.checkingPaise)} UPI payment ki jaanch baaki hai. Owner ke dekhne ke baad yahan judega.</p>}</section>
    {canReport && due >= 100 && money.upiId && <Pay key={due} money={money} due={due} onSent={load} />}
    <dl className="mo-sums"><div><dt>Aaj ki kamai</dt><dd>{rupees(money.todayPaise)}</dd></div><div><dt>Is mahine</dt><dd>{rupees(money.monthPaise)}</dd></div><div><dt>Kul kamai</dt><dd>{rupees(money.totalPaise)}</dd></div></dl>
    <section><h2>Len-den</h2>{money.entries.length ? <ul className="mo-list">{money.entries.map(e => <Row key={e.id} entry={e} />)}</ul> : <p className="d-empty">Pehli job poori hote hi uska hisaab yahan dikhega. Har job ka {100 - money.commissionPercent}% aapka hai.</p>}</section>
  </>
}
