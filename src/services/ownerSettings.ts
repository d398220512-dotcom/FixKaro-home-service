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
  const existing = await loadOwnerSettings()
  const currentRevision = existing?.revision ?? 0
  if (currentRevision !== previousRevision) {
    throw new Error('Settings changed in another session. Reload before saving to avoid overwriting newer changes.')
  }
  const payload = {
    key: 'global' as const,
    config,
    revision: currentRevision + 1,
    updatedBy: pb.authStore.model?.id ?? ''
  }
  const saved = existing
    ? await pb.collection('app_settings').update<OwnerSettings>(existing.id, payload)
    : await pb.collection('app_settings').create<OwnerSettings>(payload)

  await pb.collection('audit_logs').create({
    actor: pb.authStore.model?.id ?? '',
    action: 'owner_settings.updated',
    entity: 'app_settings',
    entityId: saved.id,
    revision: saved.revision,
    summary: 'Owner updated global application settings'
  })
  return saved
}
