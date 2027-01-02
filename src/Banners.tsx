import type { Banner } from './services/catalog'

export default function Banners({ banners, onOpen }: { banners: Banner[]; onOpen: (target: { category: string; service: string }) => void }) {
  if (!banners.length) return null
  return <div className="bn-row" role="region" aria-label="Offers" tabIndex={0}>{banners.map(b => {
    const body = <><img src={b.photo} alt="" /><span className="bn-text"><strong>{b.title}</strong>{b.subtitle && <span>{b.subtitle}</span>}{b.target && <em>Book karein</em>}</span></>
    const target = b.target
    return target ? <button type="button" className="bn-card" key={b.id} onClick={() => onOpen(target)}>{body}</button> : <div className="bn-card" key={b.id}>{body}</div>
  })}</div>
}
