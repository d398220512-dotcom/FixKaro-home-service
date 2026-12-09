import OwnerDashboard from './OwnerDashboard'
import CustomerDashboard from './CustomerDashboard'
import MechanicDashboard from './MechanicDashboard'
import EmployeeDashboard from './EmployeeDashboard'

type Role = 'customer' | 'mechanic' | 'owner' | 'employee'

export default function Dashboard({role,onClose}:{role:Role,onClose:()=>void}) {
  if(role==='owner') return <OwnerDashboard onClose={onClose}/>
  if(role==='customer') return <CustomerDashboard onClose={onClose}/>
  if(role==='mechanic') return <MechanicDashboard onClose={onClose}/>
  return <EmployeeDashboard onClose={onClose}/>
}
