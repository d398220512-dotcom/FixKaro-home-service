import type { RecordModel } from 'pocketbase'
import { pocketbase, requireOwnerSession } from '../lib/pocketbase'
import { validatePriceAmount } from '../domain/pricing'

export type PersistedPrice = RecordModel & {
  categoryId: string
  serviceId: string
  amountPaise: number
  source: 'catalog' | 'mechanic'
  status: 'pending' | 'approved' | 'rejected' | 'superseded'
  mechanic?: string
  approvedBy?: string
  effectiveAt?: string
  reason?: string
}

function requireSignedInRole(role: 'mechanic' | 'customer') {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== role || !user.id) {
    throw new Error(`Sign in with an authorized ${role} account to continue.`)
  }
  return user
}

export async function loadPriceRecords() {
  if (!pocketbase || !pocketbase.authStore.isValid) throw new Error('Sign in before loading FixKaro prices.')
  return pocketbase.collection('price_records').getFullList<PersistedPrice>({ sort: '-created' })
}

/** Public route returns only effective approved records, never pending/rejected/superseded prices. */
export async function loadApprovedPrices() {
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<PersistedPrice[]>('/api/fixkaro/prices/active', { method: 'GET' })
}

export async function submitMechanicPriceProposal(input: {
  categoryId: string
  serviceId: string
  amountPaise: number
  reason: string
}) {
  requireSignedInRole('mechanic')
  validatePriceAmount(input.amountPaise)
  if (!input.categoryId.trim() || !input.serviceId.trim() || !input.reason.trim()) {
    throw new Error('Choose a service and provide a reason for the proposed price.')
  }
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<{ id: string; status: 'pending' }>('/api/fixkaro/prices/propose', {
    method: 'POST',
    body: input,
  })
}

export async function loadPendingMechanicPriceProposals() {
  requireOwnerSession()
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.collection('price_records').getFullList<PersistedPrice>({
    filter: 'source = "mechanic" && status = "pending"',
    sort: 'created',
  })
}

export async function changeOwnerPrice(input: {
  categoryId: string
  serviceId: string
  amountPaise: number
  mechanicId?: string
  effectiveAt?: string
}) {
  requireOwnerSession()
  validatePriceAmount(input.amountPaise)
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<{ id: string; status: 'approved' }>('/api/fixkaro/prices/owner-change', {
    method: 'POST',
    body: input,
  })
}

export async function approveMechanicPriceProposal(proposalId: string, effectiveAt?: string) {
  requireOwnerSession()
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<{ id: string; status: 'approved' }>(
    `/api/fixkaro/prices/${encodeURIComponent(proposalId)}/approve`,
    { method: 'POST', body: { effectiveAt: effectiveAt || '' } },
  )
}

export async function rejectMechanicPriceProposal(proposalId: string, reason: string) {
  requireOwnerSession()
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<{ id: string; status: 'rejected' }>(
    `/api/fixkaro/prices/${encodeURIComponent(proposalId)}/reject`,
    { method: 'POST', body: { reason } },
  )
}

export async function createConfirmedBookingPriceSnapshot(input: {
  bookingId: string
  priceRecordId: string
  mechanicId: string
}) {
  requireSignedInRole('customer')
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.send<{ id: string; amountPaise: number }>('/api/fixkaro/bookings/price-snapshot', {
    method: 'POST',
    body: input,
  })
}


export type PriceAuditRecord = RecordModel & {
  actor: string
  action: string
  entity: string
  entityId?: string
  summary: string
  created: string
}

export async function loadPriceAuditHistory() {
  requireOwnerSession()
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.collection('audit_logs').getFullList<PriceAuditRecord>({
    filter: 'entity = "price_records" || entity = "booking_price_snapshots"',
    sort: '-created',
    perPage: 200,
  })
}


export async function loadMyPriceProposals() {
  const user = requireSignedInRole('mechanic')
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase.collection('price_records').getFullList<PersistedPrice>({
    filter: `source = "mechanic" && mechanic = "${user.id}"`,
    sort: '-created',
  })
}
