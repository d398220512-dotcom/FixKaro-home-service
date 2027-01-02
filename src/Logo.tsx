import { Wrench } from 'lucide-react'

export default function Logo({ tagline = false }: { tagline?: boolean }) {
  return <span className="logo"><span className="logo-mark" aria-hidden="true"><svg viewBox="0 0 48 46"><path d="M21.6 2.4a4 4 0 0 1 4.8 0L36 9.700V7.500A2.500 2.500 0 0 1 38.500 5h1A2.500 2.500 0 0 1 42 7.500v6.800l3.300 2.500c2.100 1.600 1.600 4.200-1.300 4.700V38a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7V21.500c-2.900-.5-3.400-3.100-1.300-4.700Z" fill="currentColor" /></svg><Wrench size={20} /></span>
    <span><span className="logo-name">Fix<b>Karo</b></span>{tagline && <small>Your Home, Our Care</small>}</span></span>
}
