import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { validatePriceAmount, type PriceRecord } from '../domain/pricing'

type PriceRecordModel = RecordModel & {
  categoryId: string
  serviceId: string
  amount: number
  amountPaise: number
  source: 'catalog' | 'mechanic'
  status: 'pending' | 'approved' | 'rejected' | 'superseded'
  mechanic?: string
  approvedBy?: string
  effectiveAt?: string
}

/**
 * Read the persisted price records visible to the current authenticated account.
 * PocketBase collection rules must enforce the actual row-level access.
 */
export async function loadPriceRecords() {
  if (!pocketbase || !pocketbase.authStore.isValid) {
    throw new Error('Sign in before loading FixKaro prices.')
  }
  return pocketbase.collection('price_records').getFullList<PriceRecordModel>({
    sort: '-created',
  })
}

/** Customer-facing price lookup: only approved, effective records are returned. */
export async function loadApprovedPrices() {
  const records = await loadPriceRecords()
  const now = Date.now()
  return records.filter(record =>
    record.status === 'approved' &&
    !!record.effectiveAt &&
    Number.isFinite(Date.parse(record.effectiveAt)) &&
    Date.parse(record.effectiveAt!) <= now,
  )
}

/**
 * Mechanic proposals are always created as pending and bound to the signed-in
 * mechanic. The client cannot choose an Owner, approval state or effective date.
 */
export async function submitMechanicPriceProposal(input: {
  categoryId: string
  serviceId: string
  amountPaise: number
  reason: string
}) {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== 'mechanic' || !user.id) {
    throw new Error('Sign in with an approved mechanic account to submit a price proposal.')
  }
  validatePriceAmount(input.amountPaise)
  if (!input.categoryId.trim() || !input.serviceId.trim() || !input.reason.trim()) {
    throw new Error('Choose a service and provide a reason for the proposed price.')
  }
  return pocketbase.collection('price_records').create<PriceRecordModel>({
    categoryId: input.categoryId,
    serviceId: input.serviceId,
    amountPaise: input.amountPaise,
    source: 'mechanic',
    status: 'pending',
    mechanic: user.id,
    reason: input.reason.trim(),
  })
}

/** Owner queue reader. Approval/rejection writes require a trusted server endpoint. */
export async function loadPendingMechanicPriceProposals() {
  const user = pocketbase?.authStore.model as ({ role?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== 'owner') {
    throw new Error('Owner access required to review mechanic price proposals.')
  }
  return pocketbase.collection('price_records').getFullList<PriceRecordModel>({
    filter: 'source = "mechanic" && status = "pending"',
    sort: 'created',
  })
}

/**
 * Deliberately fail closed until a trusted server-side approval endpoint exists.
 * Never approve prices by writing status/approvedBy from browser code.
 */
export async function approveMechanicPriceProposal(_proposalId: string, _effectiveAt: string): Promise<never> {
  throw new Error('Price approval is not connected. Configure the trusted Owner approval endpoint before enabling live price changes.')
}

/** Existing confirmed bookings must store their immutable price snapshot server-side. */
export async function saveBookingPriceSnapshot(_snapshot: PriceRecord): Promise<never> {
  throw new Error('Booking price snapshots must be written by the trusted booking API; client-side writes are disabled.')
}
