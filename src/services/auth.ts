import type { RecordAuthResponse } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'

export type OtpPurpose = 'login' | 'signup' | 'password_reset'

function requirePocketBase() {
  if (!pocketbase) throw new Error('PocketBase URL is not configured.')
  return pocketbase
}

export async function requestCustomerOtp(phone: string, purpose: OtpPurpose = 'login') {
  const normalized = phone.trim()
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error('Enter your phone number with country code, for example +91XXXXXXXXXX.')
  }
  return requirePocketBase().send<{
    ok: boolean
    expiresInSeconds: number
    resendAfterSeconds: number
  }>('/api/fixkaro/auth/otp/request', {
    method: 'POST',
    body: { phone: normalized, purpose },
  })
}

export async function verifyCustomerOtp(phone: string, otp: string, purpose: OtpPurpose = 'login') {
  if (!/^\d{6}$/.test(otp)) throw new Error('Enter the six-digit OTP.')
  return requirePocketBase().send<{
    verified: boolean
    accountExists?: boolean
    next: string
  }>('/api/fixkaro/auth/otp/verify', {
    method: 'POST',
    body: { phone: phone.trim(), otp, purpose },
  })
}

/** PocketBase built-in email reset; SMTP must be configured on the server. */
export async function requestPasswordReset(email: string) {
  const client = requirePocketBase()
  if (!email.trim()) throw new Error('Enter your registered email address.')
  await client.collection('users').requestPasswordReset(email.trim())
}

/** Email/password auth helper for accounts provisioned through trusted onboarding. */
export async function loginWithPassword(email: string, password: string): Promise<RecordAuthResponse<any>> {
  return requirePocketBase().collection('users').authWithPassword(email.trim(), password)
}


/** Register a customer with email/password only. Contact details are collected at booking time. */
export async function registerCustomerWithEmail(email: string, password: string): Promise<RecordAuthResponse<any>> {
  const client = requirePocketBase()
  const normalizedEmail = email.trim().toLowerCase()
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.')
  }
  if (password.length < 8) throw new Error('Password must be at least 8 characters long.')
  await client.collection('users').create({
    email: normalizedEmail,
    password,
    passwordConfirm: password,
    emailVisibility: true,
    role: 'customer',
  })
  return client.collection('users').authWithPassword(normalizedEmail, password)
}

/** Save the name and contact number supplied in the booking form to the signed-in customer's profile. */
export async function saveCustomerContact(fullName: string, phone: string) {
  const client = requirePocketBase()
  const user = client.authStore.model as ({ id?: string; role?: string } | null)
  if (!client.authStore.isValid || user?.role !== 'customer' || !user.id) {
    throw new Error('Please sign in with your customer account first.')
  }
  const name = fullName.trim()
  const mobile = phone.trim()
  if (!name) throw new Error('Enter your full name.')
  if (!/^\\+?[0-9]{10,15}$/.test(mobile)) throw new Error('Enter a valid mobile number.')
  const profiles = client.collection('customer_profiles')
  const existing = await profiles.getFirstListItem(`user = "${user.id}"`).catch(() => null)
  if (existing) {
    return profiles.update(existing.id, { fullName: name, phone: mobile })
  }
  return profiles.create({ user: user.id, fullName: name, phone: mobile })
}
