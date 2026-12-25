import type { RecordModel } from 'pocketbase'
import { pocketbase, requireOwnerSession } from '../lib/pocketbase'

export type HomepageContent = RecordModel & {
  key: string
  contentJson: string
  isPublished: boolean
  updatedBy?: string
}

export type HomepageConfig = {
  template: 'orange-modern' | 'clean-minimal' | 'promo-first'
  heroTitle: string
  heroSubtitle: string
  heroEyebrow: string
  showHero: boolean
  showServiceCatalogue: boolean
  showOffers: boolean
  showHowItWorks: boolean
  showTrustStrip: boolean
  showReviews: boolean
  offerTitle: string
  offerDescription: string
  offerCode: string
  offerDiscount: string
  offerValidUntil: string
  offers: Array<{title:string;description:string;code:string;discount:string;validUntil:string;isActive:boolean}>
  sectionOrder: string[]
  primaryColor: string
  backgroundColor: string
  isPublished: boolean
}

export const defaultHomepageConfig: HomepageConfig = {
  template: 'orange-modern',
  heroTitle: 'Home care, made simple.',
  heroSubtitle: 'Explore trusted home services from the FixKaro team.',
  heroEyebrow: 'YOUR HOME, OUR CARE',
  showHero: true,
  showServiceCatalogue: true,
  showOffers: true,
  showHowItWorks: true,
  showTrustStrip: true,
  showReviews: false,
  offerTitle: '',
  offerDescription: '',
  offerCode: '',
  offerDiscount: '',
  offerValidUntil: '',
  offers: [],
  sectionOrder: ['hero','banners','trust','offers','services','how-it-works'],
  primaryColor: '#F07824',
  backgroundColor: '#F7F8FA',
  isPublished: false
}

export async function loadPublicHomepageContent() {
  if (!pocketbase) return null
  try {
    const record = await pocketbase.collection('homepage_content').getFirstListItem<HomepageContent>('key = "global" && isPublished = true')
    return { ...defaultHomepageConfig, ...JSON.parse(record.contentJson) } as HomepageConfig
  } catch {
    return null
  }
}

export async function loadOwnerHomepageContent() {
  const pb = requireOwnerSession()
  try {
    const record = await pb.collection('homepage_content').getFirstListItem<HomepageContent>('key = "global"')
    let parsed = {}
    try { parsed = JSON.parse(record.contentJson) } catch {}
    return { record, config: { ...defaultHomepageConfig, ...parsed } as HomepageConfig }
  } catch (error) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) return { record: null, config: defaultHomepageConfig }
    throw error
  }
}

export async function saveOwnerHomepageContent(config: HomepageConfig) {
  const pb = requireOwnerSession()
  const existing = await loadOwnerHomepageContent()
  const payload = {
    key: 'global',
    contentJson: JSON.stringify(config),
    isPublished: config.isPublished,
    updatedBy: pb.authStore.model?.id ?? ''
  }
  const saved = existing.record
    ? await pb.collection('homepage_content').update<HomepageContent>(existing.record.id, payload)
    : await pb.collection('homepage_content').create<HomepageContent>(payload)
  await pb.collection('audit_logs').create({
    actor: pb.authStore.model?.id ?? '',
    action: config.isPublished ? 'homepage.published' : 'homepage.saved_draft',
    entity: 'homepage_content',
    entityId: saved.id,
    summary: 'Owner updated customer homepage layout and promotions'
  })
  return saved
}
