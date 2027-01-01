import { pocketbase } from '../lib/pocketbase'
import { shrink } from './catalog'

export type PayMethod = 'cash' | 'upi'
export type PaymentInfo = { upiId: string; upiName: string }
export type MoneyEntry = { id: string; partner: string; booking: string; bookingCode: string; title: string; kind: 'job' | 'payout' | 'collection'; method: PayMethod | ''; amountPaise: number; commissionPercent: number; commissionPaise: number; deltaPaise: number; confirmed: boolean; cancelled: boolean; note: string; utr?: string; proof?: string; created: string }
export type PartnerMoney = PaymentInfo & { commissionPercent: number; balancePaise: number; todayPaise: number; monthPaise: number; totalPaise: number; checkingPaise: number; claimedPaise?: number; dueLimitPaise?: number; blocked?: boolean; entries: MoneyEntry[] }
export type PendingPayment = { id: string; bookingCode: string; serviceId: string; customer: string; partnerName: string; amountPaise: number; said: PayMethod | '' }
export type PartnerAccount = { user: string; name: string; phone: string; balancePaise: number; entries: MoneyEntry[] }
export type OwnerMoney = PaymentInfo & { commissionPercent: number; commissionMonthPaise: number; commissionTotalPaise: number; dueLimitPaise?: number; claims?: MoneyEntry[]; pending: PendingPayment[]; partners: PartnerAccount[] }

function send<T>(path: string, body?: object) {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase.send<T>('/api/fixkaro/' + path, body ? { method: 'POST', body } : { method: 'GET', requestKey: null })
}
export const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0 })
export const onDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })
export const loadPaymentInfo = () => send<PaymentInfo>('payment-info')
export const loadPartnerMoney = () => send<PartnerMoney>('partner/money')
export const loadOwnerMoney = () => send<OwnerMoney>('owner/money')
export const saveMoneySettings = (s: { commissionPercent: string; upiId: string; upiName: string; dueLimitPaise?: number }) => send('owner/money/settings', s)
export const settlePayment = (booking: string, method: PayMethod) => send('owner/money/bookings/' + encodeURIComponent(booking), { method })
export const addMoneyEntry = (e: { partner: string; kind: 'payout' | 'collection'; amountPaise: number; note: string; key: string }) => send('owner/money/entries', e)
export const decidePayment = (id: string, received: boolean, note = '') => send(`owner/money/entries/${encodeURIComponent(id)}/decide`, { received, note })
export const cancelMoneyEntry = (id: string) => send(`owner/money/entries/${encodeURIComponent(id)}/cancel`, {})
/** One key per form, so a repeated press is saved only once. */
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12)

/** Opens the customer's own UPI app with the amount filled in. */
export const upiLink = (info: PaymentInfo, paise: number, code: string) =>
  `upi://pay?pa=${encodeURIComponent(info.upiId).replace('%40', '@')}&pn=${encodeURIComponent(info.upiName)}&am=${(paise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(code)}`

/** The partner reports money already sent to FixKaro. The Owner checks it before it counts. */
export async function reportPayment(p: { amountPaise: number; utr: string; proof: File | null; key: string }) {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  const form = new FormData()
  form.append('amountPaise', String(p.amountPaise)); form.append('utr', p.utr); form.append('key', p.key)
  if (p.proof) { const file = await shrink(p.proof); form.append('proof', file, file === p.proof ? p.proof.name : 'payment.jpg') }
  await pocketbase.send('/api/fixkaro/partner/money/pay', { method: 'POST', body: form })
}
export async function proofLink(e: MoneyEntry) {
  if (!pocketbase || !e.proof) throw new Error('Screenshot nahi hai.')
  return pocketbase.files.getURL({ id: e.id, collectionId: 'partner_ledger', collectionName: 'partner_ledger' }, e.proof, { token: await pocketbase.files.getToken() })
}
export function moneyError(e: unknown) {
  const error = (e ?? {}) as { status?: number; message?: string; response?: { data?: Record<string, unknown> } }
  if (error.status === 0) return 'Server se connection nahi ho paya. Internet check karein.'
  if (error.response?.data?.proof) return 'Screenshot JPG, PNG ya WebP photo ho, 8 MB tak.'
  return error.message || 'Save nahi hua. Dobara try karein.'
}
