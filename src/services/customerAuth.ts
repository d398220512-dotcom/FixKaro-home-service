import { pocketbase } from '../lib/pocketbase'

export type CustomerProfile = { id: string; fullName: string; phone: string }

function client() {
  if (!pocketbase) throw new Error('Backend se connection set nahi hai. FixKaro support se sampark karein.')
  return pocketbase
}

/**
 * Converts a typed number to one canonical form, e.g. +919876543210.
 * A 10-digit Indian mobile number (with or without a leading 0) gets +91.
 * Returns null when the number is not usable.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s().-]/g, '')
  if (/^0?[6-9]\d{9}$/.test(compact)) return '+91' + compact.slice(-10)
  if (/^(\+|00)?91[6-9]\d{9}$/.test(compact)) return '+91' + compact.slice(-10)
  if (/^\+(?!91)[1-9]\d{7,14}$/.test(compact)) return compact
  return null
}

/** Turns PocketBase errors into a message a customer can act on. */
export function authErrorMessage(error: unknown, mode: 'login' | 'signup'): string {
  const e = (error ?? {}) as { status?: number; message?: string; response?: { data?: Record<string, { code?: string; message?: string }> } }
  if (e.status === undefined) return e.message || 'Kuch galat ho gaya. Dobara try karein.'
  if (e.status === 0) return 'Server se connection nahi ho paya. Internet check karke dobara try karein.'
  if (e.status === 429) return 'Bahut baar try kiya gaya. Thodi der baad dobara try karein.'
  const data = e.response?.data ?? {}
  if (mode === 'signup') {
    if (data.email?.code === 'validation_not_unique') return 'Is email se account pehle se bana hai. Login karein.'
    if (data.email) return 'Sahi email address enter karein.'
    if (data.password) return 'Yeh password accept nahi hua. Kam se kam 8 characters ka doosra password chunein.'
    return 'Account nahi ban paya. Thodi der baad dobara try karein.'
  }
  if (e.status === 400) return 'Email ya password galat hai.'
  return 'Login nahi ho paya. Thodi der baad dobara try karein.'
}

export function isCustomerSignedIn(): boolean {
  return Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as { role?: string } | null)?.role === 'customer')
}

export function signOutCustomer() {
  pocketbase?.authStore.clear()
}

export async function loadCustomerProfile(): Promise<CustomerProfile | null> {
  const pb = client()
  const user = pb.authStore.model as { id?: string } | null
  if (!user?.id) return null
  const rows = await pb.collection('customer_profiles').getList<CustomerProfile>(1, 1, { filter: pb.filter('user = {:id}', { id: user.id }) })
  return rows.items[0] ?? null
}

export async function saveCustomerProfile(input: { fullName: string; phone: string }): Promise<CustomerProfile> {
  const pb = client()
  const user = pb.authStore.model as { id?: string } | null
  if (!user?.id) throw new Error('Pehle login karein.')
  const fullName = input.fullName.trim()
  if (!fullName || fullName.length > 120) throw new Error('Apna poora naam enter karein (120 characters tak).')
  const phone = normalizePhone(input.phone)
  if (!phone) throw new Error('Sahi mobile number enter karein, jaise 98765 43210.')
  const existing = await loadCustomerProfile()
  const profiles = pb.collection('customer_profiles')
  return existing
    ? profiles.update<CustomerProfile>(existing.id, { user: user.id, fullName, phone })
    : profiles.create<CustomerProfile>({ user: user.id, fullName, phone })
}

export async function loginCustomer(email: string, password: string) {
  const pb = client()
  const auth = await pb.collection('users').authWithPassword(email.trim().toLowerCase(), password)
  if (auth.record.role !== 'customer') {
    pb.authStore.clear()
    throw new Error('Yeh Customer account nahi hai. Sahi portal se login karein.')
  }
}

/** Mobile number is saved as contact detail only. It is not verified and is never used to sign in. */
export async function signUpCustomer(input: { fullName: string; email: string; phone: string; password: string; passwordConfirm: string }) {
  const pb = client()
  const email = input.email.trim().toLowerCase()
  await pb.collection('users').create({
    email,
    password: input.password,
    passwordConfirm: input.passwordConfirm,
    name: input.fullName.trim(),
    role: 'customer',
  })
  await loginCustomer(email, input.password)
  // The account exists now. If this fails, the customer can complete it in the Profile tab.
  await saveCustomerProfile(input).catch(() => null)
}
