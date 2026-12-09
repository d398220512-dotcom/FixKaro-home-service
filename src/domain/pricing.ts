import type { MoneyPaise } from './finance'

export type PriceSource = 'catalog' | 'mechanic'
export type PriceApprovalStatus = 'pending' | 'approved' | 'rejected' | 'superseded'

export type PriceRecord = {
  id: string
  categoryId: string
  serviceId: string
  amount: MoneyPaise
  source: PriceSource
  status: PriceApprovalStatus
  mechanicId?: string
  approvedBy?: string
  effectiveAt?: string
  createdAt: string
}

export type BookingPriceSnapshot = {
  categoryId: string
  serviceId: string
  mechanicId: string
  amount: MoneyPaise
  priceRecordId: string
  agreedAt: string
}

export function validatePriceAmount(amount: MoneyPaise) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Price must be a positive integer amount in paise.')
  }
}

export function approvePriceProposal(
  proposal: PriceRecord,
  ownerId: string,
  effectiveAt: string,
): PriceRecord {
  if (proposal.source !== 'mechanic' || proposal.status !== 'pending') {
    throw new Error('Only a pending mechanic price proposal can be approved.')
  }
  if (!ownerId.trim() || !Number.isFinite(Date.parse(effectiveAt))) {
    throw new Error('Owner approval and a valid effective date are required.')
  }
  validatePriceAmount(proposal.amount)
  return { ...proposal, status: 'approved', approvedBy: ownerId, effectiveAt }
}

/** Returns only the latest effective Owner-approved price for the requested mechanic. */
export function getActivePrice(
  records: PriceRecord[],
  categoryId: string,
  serviceId: string,
  mechanicId: string,
  asOf = new Date().toISOString(),
): PriceRecord | undefined {
  const cutoff = Date.parse(asOf)
  const applicable = records.filter(record =>
    record.categoryId === categoryId &&
    record.serviceId === serviceId &&
    record.status === 'approved' &&
    record.source !== undefined &&
    (!record.mechanicId || record.mechanicId === mechanicId) &&
    !!record.effectiveAt &&
    Date.parse(record.effectiveAt) <= cutoff &&
    Number.isFinite(Date.parse(record.effectiveAt)),
  )
  applicable.sort((a, b) => {
    const scopeA = a.mechanicId === mechanicId ? 1 : 0
    const scopeB = b.mechanicId === mechanicId ? 1 : 0
    return scopeB - scopeA ||
      Date.parse(b.effectiveAt!) - Date.parse(a.effectiveAt!) ||
      b.createdAt.localeCompare(a.createdAt)
  })
  return applicable[0]
}

/** Freeze the agreed price at confirmation; later catalog edits cannot mutate this snapshot. */
export function createBookingPriceSnapshot(
  activePrice: PriceRecord,
  mechanicId: string,
  agreedAt: string,
): BookingPriceSnapshot {
  if (activePrice.status !== 'approved') throw new Error('Only an approved price can be booked.')
  validatePriceAmount(activePrice.amount)
  if (!mechanicId.trim() || !Number.isFinite(Date.parse(agreedAt))) {
    throw new Error('Mechanic and booking agreement timestamp are required.')
  }
  return {
    categoryId: activePrice.categoryId,
    serviceId: activePrice.serviceId,
    mechanicId,
    amount: activePrice.amount,
    priceRecordId: activePrice.id,
    agreedAt,
  }
}
