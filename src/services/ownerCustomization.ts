import type { RecordModel } from 'pocketbase'
import { requireOwnerSession } from '../lib/pocketbase'

export type WebsiteMedia = RecordModel & {
  title: string
  mediaType: 'logo'|'banner'|'service'|'category'
  image: string
  isActive: boolean
  sortOrder: number
  targetPath?: string
}

export async function listWebsiteMedia() {
  const pb = requireOwnerSession()
  return pb.collection('website_media').getFullList<WebsiteMedia>({ sort: 'mediaType,sortOrder,-created' })
}

export async function uploadWebsiteMedia(input: {title:string;mediaType:WebsiteMedia['mediaType'];file:File;sortOrder?:number;targetPath?:string}) {
  const pb = requireOwnerSession()
  const form = new FormData()
  form.set('title', input.title.trim())
  form.set('mediaType', input.mediaType)
  form.set('image', input.file)
  form.set('isActive', 'true')
  form.set('sortOrder', String(input.sortOrder ?? 0))
  if (input.targetPath) form.set('targetPath', input.targetPath)
  return pb.collection('website_media').create<WebsiteMedia>(form)
}

export async function updateWebsiteMedia(id:string, patch: Partial<Pick<WebsiteMedia,'title'|'isActive'|'sortOrder'|'targetPath'>>) {
  const pb = requireOwnerSession()
  return pb.collection('website_media').update<WebsiteMedia>(id, patch)
}

export async function deleteWebsiteMedia(id:string) {
  const pb = requireOwnerSession()
  await pb.collection('website_media').delete(id)
}

export async function listMechanicPhotoReviews() {
  const pb = requireOwnerSession()
  return pb.collection('mechanic_profiles').getFullList<RecordModel & {fullName:string;profilePhoto:string;profilePhotoApproved:boolean;approvalStatus:string;user:string}>({
    filter: 'profilePhoto != ""', sort: '-updated'
  })
}

export async function reviewMechanicPhoto(id:string, approved:boolean) {
  const pb = requireOwnerSession()
  return pb.collection('mechanic_profiles').update(id, { profilePhotoApproved: approved })
}

export async function replaceMechanicPhoto(id:string,file:File) {
  const pb = requireOwnerSession()
  const form = new FormData()
  form.set('profilePhoto', file)
  form.set('profilePhotoApproved', 'false')
  return pb.collection('mechanic_profiles').update(id, form)
}

export async function replaceWebsiteMedia(id:string,file:File) {
  const pb = requireOwnerSession()
  const form = new FormData()
  form.set('image', file)
  return pb.collection('website_media').update<WebsiteMedia>(id, form)
}

export type ServicePartnerKycReview = RecordModel & {
  fullName: string
  phone: string
  city: string
  skills: string
  approvalStatus: string
  kycStatus: string
  user: string
}

export async function listServicePartnerKycReviews() {
  const pb = requireOwnerSession()
  return pb.collection('mechanic_profiles').getFullList<ServicePartnerKycReview>({
    sort: '-updated'
  })
}

export async function reviewServicePartnerKyc(id: string, decision: 'approved'|'rejected'|'pending', reason = '') {
  const pb = requireOwnerSession()
  return pb.send('/api/fixkaro/mechanics/' + encodeURIComponent(id) + '/kyc/review', {
    method: 'POST',
    body: { decision, reason: reason.trim().slice(0, 1000) }
  })
}
