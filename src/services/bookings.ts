import { pocketbase } from '../lib/pocketbase'

function requireRole(role: 'customer' | 'mechanic' | 'owner') {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string; name?: string; phone?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== role || !user.id) {
    throw new Error(`Sign in with an authorized ${role} account to continue.`)
  }
  return { client: pocketbase, user }
}

export type BookedItem = { name: string; qty: number; pricePaise: number }

export type BookingSummary = {
  id: string
  bookingCode: string
  categoryId?: string
  serviceId: string
  addressText?: string
  /** "lat,lng" */
  geo?: string
  scheduledAt: string
  status: string
  amountPaise: number
  mechanicId?: string | null
  mechanicName?: string
  mechanicPhone?: string
  cancellationReason?: string
  visitPin?: string
  items?: BookedItem[]
  rating?: number
  review?: string
  paymentStatus: string
}

/** The server saves the address, and takes the price, name and phone from its own records. */
export async function createCustomerBooking(input: {
  categoryId: string
  items: { serviceId: string; qty: number }[]
  scheduledAt: string
  address: string
  city: string
  state: string
  pincode: string
  geo?: string
  customerIssue?: string
}) {
  const { client } = requireRole('customer')
  return client.send<{ id: string; bookingCode: string; status: string; amountPaise: number }>('/api/fixkaro/bookings/create', {
    method: 'POST',
    body: { ...input, scheduledAt: new Date(input.scheduledAt).toISOString(), customerIssue: input.customerIssue || '' },
  })
}

export async function loadMyCustomerBookings() {
  const { client } = requireRole('customer')
  return client.send<BookingSummary[]>('/api/fixkaro/bookings/mine', { method: 'GET' })
}

/** Allowed until the partner has arrived. The server decides. */
export async function cancelCustomerBooking(bookingId: string, reason: string) {
  const { client } = requireRole('customer')
  return client.send<{ id: string; status: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST', body: { reason } })
}

export async function confirmCashPayment(bookingId: string, amountPaise: number) {
  const { client } = requireRole('customer')
  return client.send<{ ok: boolean; completionOtpSent: boolean }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/payment-confirm`, {
    method: 'POST', body: { method: 'cash', amountPaise },
  })
}

export async function submitBookingRating(bookingId: string, score: number, comment: string) {
  const { client } = requireRole('customer')
  return client.send<{ id: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/rating`, {
    method: 'POST', body: { score, comment },
  })
}

export async function submitBookingComplaint(bookingId: string, category: string, description: string) {
  const { client } = requireRole('customer')
  return client.send<{ id: string; status: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/complaint`, {
    method: 'POST', body: { category, description },
  })
}

export async function createOnlinePaymentOrder(bookingId: string, provider: 'cashfree' | 'razorpay') {
  const { client } = requireRole('customer')
  return client.send<{ provider: string; providerOrderId: string; amountPaise: number; paymentSessionId: string; checkoutUrl: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/payment-order`, {
    method: 'POST', body: { provider },
  })
}
export async function verifyOnlinePayment(bookingId: string, providerOrderId: string) {
  const { client } = requireRole('customer')
  return client.send<{ verified: boolean; status: string; completionOtpSent?: boolean; amountPaise?: number; provider?: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/payment-verify`, {
    method: 'POST', body: { providerOrderId },
  })
}
