import { useSyncExternalStore } from 'react'
import type { Catalog, CatalogService } from './catalog'

/** Services picked on this device, kept until they are booked. Prices always come from the catalog. */
export type CartLine = { category: string; service: string; qty: number }
export type CartItem = CartLine & { item: CatalogService }
export const MAX_QTY = 10
const KEY = 'fixkaro-cart'

const read = (): CartLine[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((l): l is CartLine => typeof l?.category === 'string' && typeof l?.service === 'string' && Number.isInteger(l?.qty) && l.qty > 0 && l.qty <= MAX_QTY) : []
  } catch { return [] }
}
let lines = read()
const listeners = new Set<() => void>()
function change(next: CartLine[]) {
  lines = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* the cart just lasts for this visit */ }
  listeners.forEach(l => l())
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export const useCart = () => useSyncExternalStore(subscribe, () => lines)
export const qtyOf = (cart: CartLine[], category: string, service: string) => cart.find(l => l.category === category && l.service === service)?.qty ?? 0
export function setQty(category: string, service: string, qty: number) {
  const next = Math.min(MAX_QTY, qty), known = lines.some(l => l.category === category && l.service === service)
  if (next <= 0) change(lines.filter(l => l.category !== category || l.service !== service))
  else change(known ? lines.map(l => l.category === category && l.service === service ? { ...l, qty: next } : l) : [...lines, { category, service, qty: next }])
}
export const clearCategory = (category: string) => change(lines.filter(l => l.category !== category))

/** Cart lines that can still be booked. A service the Owner has switched off is left out. */
export const cartItems = (cart: CartLine[], catalog: Catalog): CartItem[] => cart.flatMap(l => {
  const item = catalog.categories.find(c => c.name === l.category)?.services.find(s => s.name === l.service)
  return item ? [{ ...l, item }] : []
})
export const cartTotal = (items: CartItem[]) => items.reduce((sum, i) => sum + i.item.price * i.qty, 0)
