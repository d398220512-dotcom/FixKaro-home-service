import { Minus, Plus } from 'lucide-react'
import { MAX_QTY, qtyOf, setQty, useCart } from './services/cart'
import './ServicePage.css'

/** Add button that turns into a counter. */
export default function Qty({ category, service, add = 'Add' }: { category: string; service: string; add?: string }) {
  const qty = qtyOf(useCart(), category, service)
  if (!qty) return <button type="button" className="sv-add" onClick={() => setQty(category, service, 1)} aria-label={`${add}: ${service}`}>{add}</button>
  return <span className="sv-add sv-count" role="group" aria-label={service}><button type="button" aria-label={`${service} -1`} onClick={() => setQty(category, service, qty - 1)}><Minus size={17} /></button><b aria-live="polite">{qty}</b><button type="button" aria-label={`${service} +1`} disabled={qty >= MAX_QTY} onClick={() => setQty(category, service, qty + 1)}><Plus size={17} /></button></span>
}
