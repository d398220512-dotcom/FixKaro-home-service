import {useEffect,useState} from 'react'
import {loadMechanicLocation,type MechanicLocation} from './services/tracking'
export default function CustomerMechanicTracking({bookingId}:{bookingId:string}){
 const [location,setLocation]=useState<MechanicLocation|null>(null),[error,setError]=useState('')
 useEffect(()=>{
  let active=true
  const load=()=>loadMechanicLocation(bookingId).then(value=>{if(active){setLocation(value);setError('')}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Tracking unavailable.')})
  load();const timer=window.setInterval(load,15000)
  return()=>{active=false;window.clearInterval(timer)}
 },[bookingId])
 if(error)return <small>{error}</small>
 if(!location?.available)return <small>{location?.stale?'Last GPS update is older than 5 minutes.':'Mechanic GPS location will appear when sharing starts.'}</small>
 const destination=`${location.latitude},${location.longitude}`
 const mapsUrl=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`
 return <div className="customer-tracking"><b>Mechanic live location</b><small>Updated {location.recordedAt?new Date(location.recordedAt).toLocaleTimeString('en-IN'):''} · GPS accuracy ±{Math.round(location.accuracyMeters||0)} m</small><a href={mapsUrl} target="_blank" rel="noreferrer">Open live location in Google Maps ↗</a></div>
}
