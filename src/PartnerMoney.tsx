import { useCallback, useEffect, useState } from 'react'
import { loadPartnerMoney, onDay, rupees, type MoneyEntry, type PartnerMoney as Money } from './services/money'
import './money.css'

function Row({ entry: e }: { entry: MoneyEntry }) {
  const job = e.kind === 'job', share = e.amountPaise - e.commissionPaise
  return <li className={e.cancelled ? 'mo-off' : ''}>
    <div><b>{job ? e.title : e.kind === 'payout' ? 'FixKaro ne aapko diye' : 'Aapne FixKaro ko diye'}</b><small>{onDay(e.created)}{job ? ` · ${e.bookingCode} · ${e.method === 'upi' ? 'UPI' : 'Cash'}` : ''}{e.note ? ' · ' + e.note : ''}</small>
      {job && <small>Daam {rupees(e.amountPaise)}, FixKaro {e.commissionPercent}%: {rupees(e.commissionPaise)}</small>}{e.cancelled && <small>Radd ki gayi entry</small>}</div>
    <div><b>{rupees(job ? share : e.amountPaise)}</b>{job && <small>{e.confirmed ? 'aapka hissa' : 'jaanch baaki'}</small>}</div>
  </li>
}

export default function PartnerMoney() {
  const [money, setMoney] = useState<Money | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => { try { setMoney(await loadPartnerMoney()); setFailed(false) } catch { setFailed(true) } }, [])
  useEffect(() => { void load() }, [load])
  if (!money) return <p className="d-empty">{failed ? <>Kamai load nahi hui. <button className="d-link" onClick={() => void load()}>Dobara try karein</button></> : 'Kamai load ho rahi hai…'}</p>
  const b = money.balancePaise
  return <>
    <section className={'mo-top' + (b < 0 ? ' mo-give' : b > 0 ? ' mo-get' : '')}><span>{b < 0 ? 'Aapko FixKaro ko dena hai' : b > 0 ? 'FixKaro se aapko milna hai' : 'Hisaab barabar hai'}</span><strong>{rupees(Math.abs(b))}</strong>
      <p>{b < 0 ? 'Yeh cash wali jobs ka commission hai, kyunki poora cash aapke paas aaya.' : b > 0 ? 'Yeh un jobs ka aapka hissa hai jinka paisa customer ne FixKaro ko UPI se diya.' : 'Abhi na kuch lena hai, na dena hai.'}</p>
      {b < 0 && money.upiId && <p>FixKaro UPI ID: <b className="mo-id">{money.upiId}</b></p>}
      {money.checkingPaise > 0 && <p>{rupees(money.checkingPaise)} UPI payment ki jaanch baaki hai. Owner ke dekhne ke baad yahan judega.</p>}</section>
    <dl className="mo-sums"><div><dt>Aaj ki kamai</dt><dd>{rupees(money.todayPaise)}</dd></div><div><dt>Is mahine</dt><dd>{rupees(money.monthPaise)}</dd></div><div><dt>Kul kamai</dt><dd>{rupees(money.totalPaise)}</dd></div></dl>
    <section><h2>Len-den</h2>{money.entries.length ? <ul className="mo-list">{money.entries.map(e => <Row key={e.id} entry={e} />)}</ul> : <p className="d-empty">Pehli job poori hote hi uska hisaab yahan dikhega. Har job ka {100 - money.commissionPercent}% aapka hai.</p>}</section>
  </>
}
