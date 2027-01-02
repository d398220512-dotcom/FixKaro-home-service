const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN')

/** The services inside one booking. A booking of a single service needs no list. */
export default function BookedItems({ items }: { items?: { name: string; qty: number; pricePaise: number }[] }) {
  if (!items || (items.length < 2 && (items[0]?.qty ?? 1) < 2)) return null
  return <ul className="bk-items">{items.map(i => <li key={i.name}><span>{i.name}{i.qty > 1 && <b> × {i.qty}</b>}</span><span>{rupees(i.pricePaise * i.qty)}</span></li>)}</ul>
}
