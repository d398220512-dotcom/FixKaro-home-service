import HomePage from './HomePage'
import MechanicPortal from './MechanicPortal'
import OwnerPanel from './OwnerPanel'

export default function App() { return /^\/owner(\/|$)/.test(window.location.pathname) ? <OwnerPanel /> : window.location.pathname.startsWith('/mechanic') ? <MechanicPortal /> : <HomePage /> }
