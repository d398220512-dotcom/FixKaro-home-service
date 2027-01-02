import { pocketbase } from '../lib/pocketbase'

export type OwnerBooking = {
  id: string; bookingCode: string; categoryId: string; serviceId: string; scheduledAt: string; created: string; status: string; amountPaise: number
  contactName: string; contactPhone: string; addressText: string; geo?: string; customerIssue: string; mechanicName: string; mechanicPhone: string; cancellationReason: string; declineNote?: string; cancelledBy?: string; visitPin?: string; items?: { name: string; qty: number; pricePaise: number }[]; rating?: number; review?: string
}
export type OwnerMechanic = { id: string; name: string; phone: string; skills?: string; city?: string }
export type BookingAction =
  | { action: 'assign'; mechanicId?: string; mechanicName?: string; mechanicPhone?: string }
  | { action: 'complete' }
  | { action: 'cancel'; reason: string }

function client() {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase
}

/** Decides what to show only. The server checks the Owner role on every request. */
export function isOwnerSignedIn() {
  return Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as { role?: string } | null)?.role === 'owner')
}

export async function loginOwner(email: string, password: string) {
  const pb = client()
  const auth = await pb.collection('users').authWithPassword(email.trim().toLowerCase(), password)
  if (auth.record.role !== 'owner') {
    pb.authStore.clear()
    throw new Error('Yeh Owner account nahi hai.')
  }
}

export const signOutOwner = () => pocketbase?.authStore.clear()
export const loadOwnerBookings = () => client().send<OwnerBooking[]>('/api/fixkaro/owner/bookings', { method: 'GET' })
export const loadOwnerMechanics = () => client().send<OwnerMechanic[]>('/api/fixkaro/owner/mechanics', { method: 'GET' })
export const updateOwnerBooking = (id: string, body: BookingAction) =>
  client().send<{ id: string; status: string }>(`/api/fixkaro/owner/bookings/${encodeURIComponent(id)}`, { method: 'POST', body })
