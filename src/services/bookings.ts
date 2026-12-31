import { pocketbase } from '../lib/pocketbase'

function requireRole(role: 'customer' | 'mechanic' | 'owner') {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string; name?: string; phone?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== role || !user.id) {
    throw new Error(`Sign in with an authorized ${role} account to continue.`)
  }
  return { client: pocketbase, user }
}

export type BookingSummary = {
  id: string
  bookingCode: string
  serviceId: string
  scheduledAt: string
  status: string
  amountPaise: number
  mechanicId?: string | null
  paymentStatus: string
}

export async function createCustomerBooking(input: {
  serviceId: string
  scheduledAt: string
  address: string
  city: string
  state: string
  pincode: string
  customerIssue?: string
}) {
  const { client, user } = requireRole('customer')
  const profile = await client.collection('customer_profiles').getFirstListItem(`user = "${user.id}"`).catch(() => null)
  const fullName = String(profile?.fullName || user.name || 'Customer')
  const phone = String(profile?.phone || user.phone || '')
  if (!phone) throw new Error('Verified customer phone is required before booking.')
  const addressRecord = await client.collection('customer_addresses').create({
    customer: user.id,
    label: 'Booking address',
    recipientName: fullName,
    phone,
    line1: input.address.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    pincode: input.pincode.trim(),
    isDefault: false,
  })
  return client.send<{ id: string; bookingCode: string; status: string; amountPaise: number }>('/api/fixkaro/bookings/create', {
    method: 'POST',
    body: { serviceId: input.serviceId, addressId: addressRecord.id, scheduledAt: new Date(input.scheduledAt).toISOString(), customerIssue: input.customerIssue || '' },
  })
}

export async function loadMyCustomerBookings() {
  const { client } = requireRole('customer')
  return client.send<BookingSummary[]>('/api/fixkaro/bookings/mine', { method: 'GET' })
}

export async function confirmCashPayment(bookingId: string, amountPaise: number) {
  const { client } = requireRole('customer')
  return client.send<{ ok: boolean; completionOtpSent: boolean }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/payment-confirm`, {
    method: 'POST', body: { method: 'cash', amountPaise },
  })
}

export async function cancelCustomerBooking(bookingId: string, reason = 'Customer requested cancellation') {
  const { client } = requireRole('customer')
  return client.send<{ id: string; status: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST', body: { reason },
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
