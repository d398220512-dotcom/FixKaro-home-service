import PocketBase from 'pocketbase'

const url = import.meta.env.VITE_POCKETBASE_URL
export const pocketbase = url ? new PocketBase(url) : null

export function requireOwnerSession() {
  const user = pocketbase?.authStore.model as ({ role?: string } | null) ?? null
  if (!pocketbase || !pocketbase.authStore.isValid || user?.role !== 'owner') {
    throw new Error('Owner access required. Sign in with an authorized Owner account.')
  }
  return pocketbase
}
