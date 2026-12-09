import { pocketbase } from '../lib/pocketbase'
function requireRole(role:'customer'|'mechanic'){
 const user=pocketbase?.authStore.model as {id?:string;role?:string}|null
 if(!pocketbase||!pocketbase.authStore.isValid||user?.role!==role||!user.id)throw new Error(`Sign in as ${role} to use live tracking.`)
 return pocketbase
}
export type MechanicLocation={available:boolean;latitude?:number;longitude?:number;accuracyMeters?:number;recordedAt?:string;stale?:boolean}
export async function publishMechanicLocation(input:{bookingId:string;latitude:number;longitude:number;accuracyMeters:number;heading:number;speedMps:number}){
 const pb=requireRole('mechanic')
 return pb.send<{ok:boolean;recordedAt:string}>('/api/fixkaro/mechanic/location',{method:'POST',body:input})
}
export async function loadMechanicLocation(bookingId:string){
 const pb=requireRole('customer')
 return pb.send<MechanicLocation>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/mechanic-location`,{method:'GET'})
}
