import type { RecordModel } from 'pocketbase'
import { requireOwnerSession } from '../lib/pocketbase'

export type OwnerSettings = RecordModel & {
  key: 'global'
  config: Record<string, unknown>
  revision: number
  updated?: string
  updatedBy?: string
}

export async function loadOwnerSettings() {
  const pb = requireOwnerSession()
  try {
    return await pb.collection('app_settings').getFirstListItem<OwnerSettings>('key = "global"')
  } catch (error) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) return null
    throw error
  }
}

export async function saveOwnerSettings(config: Record<string, unknown>, previousRevision = 0) {
  const pb = requireOwnerSession()
  return pb.send<OwnerSettings>('/api/fixkaro/owner/settings/save', {
    method: 'POST',
    body: { config, expectedRevision: previousRevision },
  })
}
