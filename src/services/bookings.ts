import { pocketbase } from '../lib/pocketbase'

function requireRole(role: 'customer' | 'mechanic' | 'owner') {
  const user = pocketbase?.authStore.model as ({ id?: string; role?: string; name?: string; phone?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== role || !user.id) {
    throw new Error(`Sign in with an authorized ${role} account to continue.`)
  }
  return { client: pocketbase, user }
}

export type CustomerAddress = {
  id: string
  customer: string
  label: string
  recipientName: string
  phone: string
  line1: string
  line2?: string
  landmark?: string
  city: string
  district?: string
  state: string
  pincode: string
  isDefault: boolean
  created: string
}

export type CustomerAddressInput = Omit<CustomerAddress, 'id' | 'customer' | 'created'>

export type BookingSummary = {
  id: string
  bookingCode: string
  serviceId: string
  scheduledAt: string
  status: string
  amountPaise: number
  mechanicId?: string | null
  paymentStatus: string
  serviceName?: string
  servicePartner?: { name?: string; phone?: string } | null
  address?: string
  city?: string
  state?: string
  pincode?: string
  paymentMethod?: string
  invoice?: { invoiceNumber?: string; issuedAt?: string } | null
}

export type PublishedCustomerService = { id:string; serviceId:string; name:string; description:string; photo:string; categoryId:string; categoryName:string; categoryPhoto:string }

export async function loadPublishedCustomerServices() {
  const { client } = requireRole('customer')
  return client.send<PublishedCustomerService[]>('/api/fixkaro/services/active', { method: 'GET' })
}

export async function loadMyCustomerAddresses() {
  const { client, user } = requireRole('customer')
  return client.collection('customer_addresses').getFullList<CustomerAddress>({
    filter: `customer = "${user.id}"`,
    sort: '-isDefault,-created',
  })
}

export async function saveCustomerAddress(input: CustomerAddressInput, addressId?: string) {
  const { client, user } = requireRole('customer')
  const collection = client.collection('customer_addresses')
  const payload = {
    ...input,
    customer: user.id,
    label: input.label.trim() || 'Home',
    recipientName: input.recipientName.trim(),
    phone: input.phone.trim(),
    line1: input.line1.trim(),
    line2: input.line2?.trim() || '',
    landmark: input.landmark?.trim() || '',
    city: input.city.trim(),
    district: input.district?.trim() || '',
    state: input.state.trim(),
    pincode: input.pincode.trim(),
  }
  if (!payload.recipientName || !payload.phone || !payload.line1 || !payload.city || !payload.state || !/^\d{6}$/.test(payload.pincode)) {
    throw new Error('Name, phone, full address, city, state aur valid 6-digit PIN code zaroori hain.')
  }
  if (addressId) {
    const existing = await collection.getOne<CustomerAddress>(addressId)
    if (existing.customer !== user.id) throw new Error('You can only edit your own saved address.')
    return collection.update<CustomerAddress>(addressId, payload)
  }
  const existing = await loadMyCustomerAddresses()
  const record = await collection.create<CustomerAddress>({ ...payload, isDefault: existing.length === 0 || input.isDefault })
  if (record.isDefault) await setDefaultCustomerAddress(record.id)
  return record
}

export async function setDefaultCustomerAddress(addressId: string) {
  const { client, user } = requireRole('customer')
  const collection = client.collection('customer_addresses')
  const target = await collection.getOne<CustomerAddress>(addressId)
  if (target.customer !== user.id) throw new Error('You can only change your own saved addresses.')
  const addresses = await loadMyCustomerAddresses()
  for (const address of addresses) {
    if (address.id !== addressId && address.isDefault) await collection.update(address.id, { isDefault: false })
  }
  return collection.update<CustomerAddress>(addressId, { isDefault: true })
}

export async function deleteCustomerAddress(addressId: string) {
  const { client, user } = requireRole('customer')
  const collection = client.collection('customer_addresses')
  const target = await collection.getOne<CustomerAddress>(addressId)
  if (target.customer !== user.id) throw new Error('You can only delete your own saved addresses.')
  await collection.delete(addressId)
  if (target.isDefault) {
    const remaining = await loadMyCustomerAddresses()
    if (remaining[0]) await collection.update(remaining[0].id, { isDefault: true })
  }
}

export async function createCustomerBooking(input: {
  serviceId: string
  scheduledAt: string
  address: string
  city: string
  state: string
  pincode: string
  customerIssue?: string
  addressId?: string
}) {
  const { client, user } = requireRole('customer')
  const profile = await client.collection('customer_profiles').getFirstListItem(`user = "${user.id}"`).catch(() => null)
  const fullName = String(profile?.fullName || user.name || 'Customer')
  let addressId = input.addressId
  if (addressId) {
    const savedAddress = await client.collection('customer_addresses').getOne<CustomerAddress>(addressId)
    if (savedAddress.customer !== user.id) throw new Error('You can only book using your own saved address.')
    if (!savedAddress.phone.trim()) throw new Error('Selected saved address needs a contact phone number. Edit the address and add a phone number.')
  } else {
    const phone = String(profile?.phone || user.phone || '').trim()
    if (!phone) throw new Error('Please add a saved address with your contact phone number before booking.')
    const addressRecord = await client.collection('customer_addresses').create({
      customer: user.id, label: 'Booking address', recipientName: fullName, phone,
      line1: input.address.trim(), city: input.city.trim(), state: input.state.trim(),
      pincode: input.pincode.trim(), isDefault: false,
    })
    addressId = addressRecord.id
  }
  return client.send<{ id: string; bookingCode: string; status: string; amountPaise: number }>('/api/fixkaro/bookings/create', {
    method: 'POST',
    body: { serviceId: input.serviceId, addressId, scheduledAt: new Date(input.scheduledAt).toISOString(), customerIssue: input.customerIssue || '' },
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

export async function uploadCustomerBookingEvidence(bookingId: string, photo?: File | null, voiceNote?: File | null) {
  const { client, user } = requireRole('customer')
  if (!photo && !voiceNote) return
  if (photo && (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 10 * 1024 * 1024)) {
    throw new Error('Photo must be JPG, PNG or WebP and no larger than 10 MB.')
  }
  if (voiceNote && (!['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'].includes(voiceNote.type) || voiceNote.size > 20 * 1024 * 1024)) {
    throw new Error('Voice note must be MP3, M4A, AAC, WAV, WebM or OGG and no larger than 20 MB.')
  }
  await client.collection('booking_media').create({
    booking: bookingId,
    uploadedBy: user.id,
    photos: photo || undefined,
    voiceNote: voiceNote || undefined,
    caption: 'Customer booking issue evidence',
    visibility: 'owner',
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

export async function cancelCustomerBooking(bookingId: string) {
  const { client } = requireRole('customer')
  return client.send<{ id: string; status: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' })
}

export async function rescheduleCustomerBooking(bookingId: string, scheduledAt: string) {
  const { client } = requireRole('customer')
  return client.send<{ id: string; scheduledAt: string; status: string }>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
    method: 'POST', body: { scheduledAt: new Date(scheduledAt).toISOString() },
  })
}

export type CustomerComplaint = { id: string; bookingId: string; category: string; description: string; status: string; created: string }
export async function loadMyCustomerComplaints() {
  const { client } = requireRole('customer')
  return client.send<CustomerComplaint[]>('/api/fixkaro/complaints/mine', { method: 'GET' })
}

export async function loadCustomerInvoice(bookingId: string) {
  const { client } = requireRole('customer')
  return client.send<{ invoiceNumber: string; serviceName: string; amountPaise: number; paymentMethod: string; issuedAt: string }>(
    `/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/invoice`, { method: 'GET' },
  )
}

export type CustomerProfile = { id:string; fullName:string; phone:string; phoneVerified:boolean }
export async function loadCustomerProfile() {
  const { client } = requireRole('customer')
  return client.send<CustomerProfile>('/api/fixkaro/customer/profile/ensure', { method: 'POST' })
}
export async function updateCustomerProfile(input:{fullName:string;phone:string}) {
  const { client } = requireRole('customer')
  return client.send<CustomerProfile>('/api/fixkaro/customer/profile', { method: 'PATCH', body: input })
}
