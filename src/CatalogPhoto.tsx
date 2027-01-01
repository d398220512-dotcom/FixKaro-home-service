import { useState } from 'react'
import { Wrench } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'

/** A photo, or a branded tile with the category's icon when there is none or it fails to load. */
export default function CatalogPhoto({ src, category, alt = '' }: { src: string; category: string; alt?: string }) {
  const [broken, setBroken] = useState('')
  const Icon = serviceCatalog.find(c => c.name === category)?.icon ?? Wrench
  return src && broken !== src
    ? <img className="cp-photo" src={src} alt={alt} loading="lazy" onError={() => setBroken(src)} />
    : <span className="cp-photo cp-empty" aria-hidden="true"><Icon size={30} /></span>
}
