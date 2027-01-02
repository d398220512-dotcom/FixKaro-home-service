import { pocketbase } from '../lib/pocketbase'
import { shrink } from './catalog'
import { normalizePhone } from './customerAuth'

export type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type PartnerRecord = { id: string; collectionId: string; collectionName: string; fullName: string; phone: string; city: string; skills: string; experienceYears: number; documentType: 'aadhaar' | 'pan'; document: string; status: PartnerStatus; reviewNote: string }
export type OwnerPartner = Omit<PartnerRecord, 'collectionId' | 'collectionName'> & { user: string; email: string; created: string }
export type PartnerJob = { id: string; bookingCode: string; serviceId: string; categoryId: string; scheduledAt: string; status: string; amountPaise: number; sharePaise?: number; paymentStatus?: string; paymentMethod?: string; customerIssue: string; area: string; contactName: string; contactPhone: string; addressText: string; geo?: string; items?: { name: string; qty: number; pricePaise: number }[]; rating?: number; review?: string }
export type JobAction = 'accept' | 'decline' | 'travel' | 'arrive' | 'start' | 'complete'
export type PartnerDetails = { fullName: string; phone: string; city: string; skills: string[]; experienceYears: number; documentType: string }

function client() {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai.')
  return pocketbase
}
const user = () => client().authStore.model as { id: string; role?: string } | null

export const isPartnerSignedIn = () => Boolean(pocketbase?.authStore.isValid && user()?.role === 'mechanic')
export const signOutPartner = () => pocketbase?.authStore.clear()

export async function loginPartner(email: string, password: string) {
  const auth = await client().collection('users').authWithPassword(email.trim().toLowerCase(), password)
  if (auth.record.role !== 'mechanic') {
    client().authStore.clear()
    throw new Error('Yeh partner account nahi hai. Customer wala email yahan nahi chalega, doosre email se partner account banayein.')
  }
}

export async function createPartnerAccount(email: string, password: string, name: string) {
  const address = email.trim().toLowerCase()
  await client().collection('users').create({ email: address, password, passwordConfirm: password, name: name.trim(), role: 'mechanic' })
  await loginPartner(address, password)
}

export async function loadMyApplication(): Promise<PartnerRecord | null> {
  const pb = client(), me = user()
  if (!me) return null
  return (await pb.collection('partners').getList<PartnerRecord>(1, 1, { filter: pb.filter('user = {:id}', { id: me.id }), requestKey: null })).items[0] ?? null
}

/** Sends a new application, or corrections to one the Owner has not approved yet. */
export async function saveApplication(id: string | null, details: PartnerDetails, document: File | null) {
  const pb = client(), me = user()
  if (!me) throw new Error('Pehle login karein.')
  const phone = normalizePhone(details.phone)
  if (!phone) throw new Error('Sahi mobile number likhein, jaise 98765 43210.')
  if (!details.skills.length) throw new Error('Kam se kam ek kaam chunein.')
  const form = new FormData()
  const values: Record<string, string> = { fullName: details.fullName.trim(), phone, city: details.city, skills: details.skills.join(', '), experienceYears: String(details.experienceYears), documentType: details.documentType }
  if (!id) Object.assign(values, { user: me.id, status: 'pending', consent: 'true' })
  for (const [key, value] of Object.entries(values)) form.append(key, value)
  if (document) { const file = document.type === 'application/pdf' ? document : await shrink(document); form.append('document', file, file === document ? document.name : 'document.jpg') }
  await (id ? pb.collection('partners').update(id, form) : pb.collection('partners').create(form))
}

export function partnerError(e: unknown): string {
  const error = (e ?? {}) as { status?: number; message?: string; response?: { data?: Record<string, unknown> } }
  if (error.status === undefined) return error.message || 'Kuch galat ho gaya. Dobara try karein.'
  if (error.status === 0) return 'Server se connection nahi ho paya. Internet check karein.'
  if (error.response?.data?.document) return 'Document JPG, PNG, WebP ya PDF ho, 8 MB tak.'
  if (Object.keys(error.response?.data ?? {}).length) return 'Jaankari sahi se bharein aur dobara bhejein.'
  return error.message || 'Save nahi hua. Dobara try karein.'
}

export const loadJobs = () => client().send<PartnerJob[]>('/api/fixkaro/partner/jobs', { method: 'GET' })
export const updateJob = (id: string, action: JobAction, reason = '', payment = '', pin = '') => client().send<{ status: string }>(`/api/fixkaro/partner/jobs/${encodeURIComponent(id)}`, { method: 'POST', body: { action, reason, payment, pin } })
export const loadOwnerPartners = () => client().send<OwnerPartner[]>('/api/fixkaro/owner/partners', { method: 'GET' })
export const reviewPartner = (id: string, action: 'approve' | 'reject' | 'suspend', note = '') => client().send<{ status: PartnerStatus }>(`/api/fixkaro/owner/partners/${encodeURIComponent(id)}`, { method: 'POST', body: { action, note } })

/** ID documents are private: this link works for a few minutes, for the signed-in Owner or that partner only. */
export async function documentLink(id: string, file: string) {
  const pb = client()
  const token = await pb.files.getToken()
  return pb.files.getURL({ id, collectionId: 'partners', collectionName: 'partners' }, file, { token })
}
