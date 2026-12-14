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

export async function requestMechanicEmailOtp(email: string) {
  const normalized = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Enter a valid email address.')
  return requirePocketBase().send<{ ok: boolean; expiresInSeconds: number; resendAfterSeconds: number }>('/api/fixkaro/auth/email-otp/request', {
    method: 'POST', body: { email: normalized },
  })
}

export async function verifyMechanicEmailOtp(email: string, otp: string) {
  if (!/^\d{6}$/.test(otp)) throw new Error('Enter the six-digit email OTP.')
  return requirePocketBase().send<{ verified: boolean }>('/api/fixkaro/auth/email-otp/verify', {
    method: 'POST', body: { email: email.trim().toLowerCase(), otp },
  })
}
