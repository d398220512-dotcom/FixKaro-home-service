import type { RecordModel } from 'pocketbase'
import { pocketbase, requireOwnerSession } from '../lib/pocketbase'

export const POLICY_CATALOG = [
  { slug:'privacy-policy', title:'Privacy Policy', category:'Legal & Privacy', audience:'Everyone' },
  { slug:'terms-and-conditions', title:'Terms & Conditions', category:'Legal & Privacy', audience:'Everyone' },
  { slug:'cancellation-policy', title:'Cancellation Policy', category:'Booking & Payments', audience:'Customers' },
  { slug:'refund-policy', title:'Refund Policy', category:'Booking & Payments', audience:'Customers' },
  { slug:'payment-policy', title:'Payment Policy', category:'Booking & Payments', audience:'Everyone' },
  { slug:'mechanic-policy', title:'Mechanic Policy', category:'Mechanic Rules', audience:'Mechanics' },
  { slug:'security-deposit-policy', title:'Security Deposit Policy', category:'Mechanic Rules', audience:'Mechanics' },
  { slug:'commission-payout-policy', title:'Commission & Payout Policy', category:'Mechanic Rules', audience:'Mechanics' },
  { slug:'booking-otp-policy', title:'Booking & OTP Policy', category:'Booking & Payments', audience:'Everyone' },
  { slug:'service-warranty-policy', title:'Service Warranty Policy', category:'Customer Protection', audience:'Everyone' },
  { slug:'customer-safety-policy', title:'Customer Safety Policy', category:'Customer Protection', audience:'Everyone' },
  { slug:'complaint-grievance-policy', title:'Complaint & Grievance Policy', category:'Customer Protection', audience:'Everyone' },
  { slug:'cookie-policy', title:'Cookie Policy', category:'Legal & Privacy', audience:'Everyone' },
  { slug:'review-rating-policy', title:'Review & Rating Policy', category:'Community Rules', audience:'Everyone' },
  { slug:'employee-access-policy', title:'Employee & Access Policy', category:'Internal Operations', audience:'Employees' },
  { slug:'website-disclaimer', title:'Website Disclaimer', category:'Legal & Privacy', audience:'Everyone' }
] as const

export type LegalPolicy = RecordModel & {
  slug:string; title:string; category:string; audience:string; content:string;
  status:'draft'|'published'|'archived'; version:number; publishedAt?:string
}

export async function listPublishedPolicies() {
  if (!pocketbase) return [] as LegalPolicy[]
  return pocketbase.collection('legal_policies').getFullList<LegalPolicy>({
    filter:'status = "published"', sort:'category,title'
  })
}

export async function listOwnerPolicies() {
  const pb=requireOwnerSession()
  return pb.collection('legal_policies').getFullList<LegalPolicy>({sort:'category,title'})
}

export async function listPolicyVersions(policyId:string) {
  const pb=requireOwnerSession()
  return pb.collection('legal_policy_versions').getFullList<RecordModel & {version:number;status:string}>({filter:`policy = "${policyId}"`,sort:'-version'})
}

export async function saveOwnerPolicy(id:string|null, data:Pick<LegalPolicy,'slug'|'title'|'category'|'audience'|'content'|'status'>) {
  const pb=requireOwnerSession()
  if (!data.title.trim() || !data.content.trim()) throw new Error('Policy title and complete policy text are required.')
  if (data.status==='published' && data.content.trim().length<80) throw new Error('Add the complete policy text before publishing. Very short placeholder text cannot be published.')
  const current=id ? await pb.collection('legal_policies').getOne<LegalPolicy>(id) : null
  const payload={...data,version:(current?.version||0)+1,publishedAt:data.status==='published'?(current?.publishedAt||new Date().toISOString()):''}
  const saved = current
    ? await pb.collection('legal_policies').update<LegalPolicy>(current.id,payload)
    : await pb.collection('legal_policies').create<LegalPolicy>(payload)
  await pb.collection('legal_policy_versions').create({policy:saved.id,slug:saved.slug,title:saved.title,content:saved.content,status:saved.status,version:saved.version,changedBy:pb.authStore.model?.id??''})
  return saved
}

export async function deleteOwnerPolicy(id:string) {
  await requireOwnerSession().collection('legal_policies').delete(id)
}
