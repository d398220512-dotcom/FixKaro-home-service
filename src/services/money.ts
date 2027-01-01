import { pocketbase } from '../lib/pocketbase'

export type PayMethod = 'cash' | 'upi'
export type PaymentInfo = { upiId: string; upiName: string }
export type MoneyEntry = { id: string; booking: string; bookingCode: string; title: string; kind: 'job' | 'payout' | 'collection'; method: PayMethod | ''; amountPaise: number; commissionPercent: number; commissionPaise: number; deltaPaise: number; confirmed: boolean; cancelled: boolean; note: string; created: string }
export type PartnerMoney = PaymentInfo & { commissionPercent: number; balancePaise: number; todayPaise: number; monthPaise: number; totalPaise: number; checkingPaise: number; entries: MoneyEntry[] }
export type PendingPayment = { id: string; bookingCode: string; serviceId: string; customer: string; partnerName: string; amountPaise: number; said: PayMethod | '' }
export type PartnerAccount = { user: string; name: string; phone: string; balancePaise: number; entries: MoneyEntry[] }
export type OwnerMoney = PaymentInfo & { commissionPercent: number; commissionMonthPaise: number; commissionTotalPaise: number; pending: PendingPayment[]; partners: PartnerAccount[] }

function send<T>(path: string, body?: object) {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase.send<T>('/api/fixkaro/' + path, body ? { method: 'POST', body } : { method: 'GET', requestKey: null })
}
export const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0 })
export const onDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })
export const loadPaymentInfo = () => send<PaymentInfo>('payment-info')
export const loadPartnerMoney = () => send<PartnerMoney>('partner/money')
export const loadOwnerMoney = () => send<OwnerMoney>('owner/money')
export const saveMoneySettings = (s: { commissionPercent: string; upiId: string; upiName: string }) => send('owner/money/settings', s)
export const settlePayment = (booking: string, method: PayMethod) => send('owner/money/bookings/' + encodeURIComponent(booking), { method })
export const addMoneyEntry = (e: { partner: string; kind: 'payout' | 'collection'; amountPaise: number; note: string; key: string }) => send('owner/money/entries', e)
export const cancelMoneyEntry = (id: string) => send(`owner/money/entries/${encodeURIComponent(id)}/cancel`, {})
/** One key per form, so a repeated press is saved only once. */
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12)

/** Opens the customer's own UPI app with the amount filled in. */
export const upiLink = (info: PaymentInfo, paise: number, code: string) =>
  `upi://pay?pa=${encodeURIComponent(info.upiId)}&pn=${encodeURIComponent(info.upiName)}&am=${(paise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(code)}`
