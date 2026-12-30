import { pocketbase } from '../lib/pocketbase'

function requireRole(role: 'customer' | 'mechanic' | 'owner') {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== role || !user.id) {
    throw new Error(`Sign in with an authorized ${role} account to continue.`)
  }
  return { client: pocketbase, user }
}

export type FinanceEntry = {
  id: string
  entryType: 'credit' | 'debit'
  amountPaise: number
  reference: string
  sourceType: string
  sourceId: string
  description: string
  created?: string
}
export type MechanicWallet = {
  walletType: 'mechanic'
  currency: 'INR'
  balancePaise: number
  entries: FinanceEntry[]
}

export async function loadMyFinanceWallet() {
  const { client } = requireRole('mechanic')
  return client.send<MechanicWallet>('/api/fixkaro/finance/wallet/mine', { method: 'GET' })
}
export async function loadMyMechanicDeposit(){const {client}=requireRole('mechanic');return client.send<{balancePaise:number;requiredPaise:number;entries:Array<{id:string;entryType:'deposit'|'refund';amountPaise:number;reason:string;reference:string;created?:string}>}>('/api/fixkaro/mechanic/deposit/mine',{method:'GET'})}
export async function requestMechanicPayout(amountPaise: number) {
  const { client } = requireRole('mechanic')
  return client.send<{ id: string; status: string; amountPaise: number }>('/api/fixkaro/mechanic/payouts/request', {
    method: 'POST', body: { amountPaise },
  })
}
export async function loadOwnerFinanceSummary() {
  const { client } = requireRole('owner')
  const summary = await client.send<{ companyBalancePaise: number; companySharePercent: number; servicePartnerSharePercent: number; servicePartnerLedgerRowsRead: number; servicePartnerLedgerMayBeTruncated: boolean; mechanicWallets: Array<{ mechanicId: string; balancePaise: number }> }>('/api/fixkaro/owner/finance/summary', { method: 'GET' })
  return {
    companyBalancePaise: summary.companyBalancePaise,
    companySharePercent: summary.companySharePercent,
    servicePartnerSharePercent: summary.servicePartnerSharePercent,
    servicePartnerLedgerRowsRead: summary.servicePartnerLedgerRowsRead,
    servicePartnerLedgerMayBeTruncated: summary.servicePartnerLedgerMayBeTruncated,
    servicePartnerWallets: summary.mechanicWallets.map(wallet => ({
      servicePartnerId: wallet.mechanicId,
      balancePaise: wallet.balancePaise,
    })),
  }
}
export async function settleCompletedBooking(bookingId: string) {
  const { client } = requireRole('owner')
  return client.send<{ bookingId: string; grossAmountPaise: number; companyCommissionPaise: number; mechanicSharePaise: number; settled: boolean; cashReconciliation: string }>(`/api/fixkaro/owner/bookings/${encodeURIComponent(bookingId)}/settle`, { method: 'POST', body: {} })
}
export async function recordMechanicDepositEntry(mechanicId: string, input: { entryType: 'deposit' | 'refund'; amountPaise: number; reason: string; reference: string }) {
  const { client } = requireRole('owner')
  return client.send<{ id: string; entryType: string; balancePaise: number; requiredPaise: number }>(`/api/fixkaro/owner/mechanics/${encodeURIComponent(mechanicId)}/deposit-entry`, { method: 'POST', body: input })
}
export async function recordCashCommissionRemittance(reconciliationId: string, amountPaise: number, note = '') {
  const { client } = requireRole('owner')
  return client.send<{ id: string; companyRemittedPaise: number; outstandingPaise: number; status: string }>(`/api/fixkaro/owner/cash-reconciliation/${encodeURIComponent(reconciliationId)}/record`, { method: 'POST', body: { amountPaise, note } })
}

export type OwnerPayout = {
  id: string
  servicePartnerId: string
  amountPaise: number
  currency: 'INR'
  provider: string
  status: 'requested' | 'approved' | 'processing' | 'paid' | 'failed' | 'rejected'
  providerReference?: string
  failureReason?: string
  requestedAt?: string
  paidAt?: string
}
export async function loadOwnerPayouts() {
  const { client } = requireRole('owner')
  const result = await client.send<{ items: OwnerPayout[] }>('/api/fixkaro/owner/payouts', { method: 'GET' })
  return result.items
}
export async function reviewOwnerPayout(id: string, decision: 'approve' | 'reject', reason = '') {
  const { client } = requireRole('owner')
  return client.send<{ id: string; status: string }>(`/api/fixkaro/owner/payouts/${encodeURIComponent(id)}/review`, {
    method: 'POST', body: { decision, reason },
  })
}
export async function completeOwnerPayout(id: string, transferReference: string) {
  const { client } = requireRole('owner')
  return client.send<{ id: string; status: string; amountPaise: number; transferReference: string }>(`/api/fixkaro/owner/payouts/${encodeURIComponent(id)}/complete`, {
    method: 'POST', body: { transferReference },
  })
}

export type OwnerDepositAccount = {
  servicePartnerId: string
  paidPaise: number
  refundedPaise: number
  balancePaise: number
  outstandingPaise: number
  entries: Array<{id:string;entryType:'deposit'|'refund';amountPaise:number;reason:string;reference:string;created?:string}>
}
export async function loadOwnerDeposits() {
  const { client } = requireRole('owner')
  return client.send<{requiredPaise:number;items:OwnerDepositAccount[]}>('/api/fixkaro/owner/deposits',{method:'GET'})
}
