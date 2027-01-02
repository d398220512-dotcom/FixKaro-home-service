import { useState } from 'react'
import { Wrench } from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'

/** A photo, or a branded tile with the category's icon when there is none or it fails to load. */
export default function CatalogPhoto({ src: full, category, alt = '', small = false, first = false, preview = '' }: { src: string; category: string; alt?: string; small?: boolean; first?: boolean; /** Smaller copy, shown until the big one has loaded. */ preview?: string }) {
  // Lists use the small copy in public/services/s, and load it at once so that nobody scrolls past empty boxes. The big picture on top comes before them.
  const src = small ? full.replace(/^\/services\/(?!s\/)/, '/services/s/') : full
  const [broken, setBroken] = useState('')
  const Icon = serviceCatalog.find(c => c.name === category)?.icon ?? Wrench
  return src && broken !== src
    ? <img className="cp-photo" src={src} alt={alt} loading={small || first ? 'eager' : 'lazy'} decoding="async" style={preview ? { backgroundImage: `url("${preview}")` } : undefined} {...(small || first ? { fetchpriority: first ? 'high' : 'low' } : {})} onError={() => setBroken(src)} />
    : <span className="cp-photo cp-empty" aria-hidden="true"><Icon size={30} /></span>
}
