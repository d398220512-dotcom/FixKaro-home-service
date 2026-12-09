export type MoneyPaise = number
export type Split = {
  gross: MoneyPaise
  companyCommission: MoneyPaise
  mechanicEarning: MoneyPaise
  commissionRateBps: number
}

export function calculateCommission(gross: MoneyPaise, commissionRateBps = 2000): Split {
  if (!Number.isSafeInteger(gross) || gross < 0) throw new Error('Gross amount must be a non-negative integer in paise.')
  if (!Number.isInteger(commissionRateBps) || commissionRateBps < 0 || commissionRateBps > 10000) throw new Error('Commission rate must be between 0 and 10000 basis points.')
  const companyCommission = Math.round(gross * commissionRateBps / 10000)
  return { gross, companyCommission, mechanicEarning: gross - companyCommission, commissionRateBps }
}

/**
 * The mechanic security deposit is a refundable liability, not job income,
 * commission, wallet earnings or an amount available for payout.
 * All amounts are integer paise.
 */
export type DepositEntry = {
  id: string
  mechanicId: string
  type: 'deposit' | 'refund'
  amount: MoneyPaise
  reason: string
  createdAt: string
  reference: string
}

export type DepositStatus = 'not_paid' | 'partially_paid' | 'held' | 'partially_refunded' | 'refunded'

export type DepositSummary = {
  required: MoneyPaise
  paid: MoneyPaise
  refunded: MoneyPaise
  balance: MoneyPaise
  outstanding: MoneyPaise
  status: DepositStatus
}

export const REQUIRED_MECHANIC_DEPOSIT_PAISE = 200000 // ₹2,000

function assertValidLedgerEntry(entry: DepositEntry) {
  if (!entry.id || !entry.mechanicId || !entry.reason || !entry.reference || !entry.createdAt) {
    throw new Error('Deposit ledger entry is missing required audit details.')
  }
  if (!Number.isSafeInteger(entry.amount) || entry.amount <= 0) {
    throw new Error('Deposit ledger amounts must be positive integer paise.')
  }
}

export function getDepositBalance(entries: DepositEntry[], mechanicId: string): MoneyPaise {
  return entries.filter(entry => entry.mechanicId === mechanicId).reduce((balance, entry) => {
    assertValidLedgerEntry(entry)
    return balance + (entry.type === 'deposit' ? entry.amount : -entry.amount)
  }, 0)
}

export function getDepositSummary(entries: DepositEntry[], mechanicId: string): DepositSummary {
  const mechanicEntries = entries.filter(entry => entry.mechanicId === mechanicId)
  let paid = 0
  let refunded = 0
  for (const entry of mechanicEntries) {
    assertValidLedgerEntry(entry)
    if (entry.type === 'deposit') paid += entry.amount
    else refunded += entry.amount
  }
  const balance = paid - refunded
  if (balance < 0) throw new Error('Deposit ledger is invalid: refunds exceed deposits.')
  const outstanding = Math.max(0, REQUIRED_MECHANIC_DEPOSIT_PAISE - paid)
  const status: DepositStatus = paid === 0
    ? 'not_paid'
    : balance === 0
      ? 'refunded'
      : refunded > 0
        ? 'partially_refunded'
        : balance >= REQUIRED_MECHANIC_DEPOSIT_PAISE
          ? 'held'
          : 'partially_paid'
  return { required: REQUIRED_MECHANIC_DEPOSIT_PAISE, paid, refunded, balance, outstanding, status }
}

export function validateDepositCollection(currentPaid: MoneyPaise, amount: MoneyPaise) {
  if (!Number.isSafeInteger(currentPaid) || currentPaid < 0) throw new Error('Current deposit total is invalid.')
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Deposit collection must be positive integer paise.')
  if (currentPaid + amount > REQUIRED_MECHANIC_DEPOSIT_PAISE) throw new Error('Collection cannot exceed the required ₹2,000 security deposit.')
}

export function validateDepositRefund(balance: MoneyPaise, refund: MoneyPaise) {
  if (!Number.isSafeInteger(balance) || balance < 0 || !Number.isSafeInteger(refund) || refund <= 0 || refund > balance) {
    throw new Error('Refund must be positive and cannot exceed the available refundable deposit balance.')
  }
}

export function formatINR(paise: MoneyPaise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100)
}
