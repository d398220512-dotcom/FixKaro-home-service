import HomePage from './HomePage'
import OwnerPanel from './OwnerPanel'
import PartnerPortal from './PartnerPortal'

export default function App() { return /^\/owner(\/|$)/.test(window.location.pathname) ? <OwnerPanel /> : /^\/(partner|mechanic)(\/|$)/.test(window.location.pathname) ? <PartnerPortal /> : <HomePage /> }
