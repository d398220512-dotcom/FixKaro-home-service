import { qrCells } from './qr'

export default function QrCode({ text, label }: { text: string; label: string }) {
  const cells = qrCells(text)
  if (!cells) return null
  const size = cells.length + 8
  const path = cells.flatMap((row, y) => row.map((dark, x) => dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')
  return <svg className="mo-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges"><rect width={size} height={size} fill="#fff" /><path d={path} fill="#000" /></svg>
}
