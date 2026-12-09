import {useEffect,useState} from 'react'
import {publishMechanicLocation} from './services/tracking'
export default function MechanicGpsTracker({bookingId}:{bookingId:string}){
 const [watching,setWatching]=useState(false),[message,setMessage]=useState('GPS sharing is off.'),[watchId,setWatchId]=useState<number|null>(null)
 useEffect(()=>()=>{if(watchId!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watchId)},[watchId])
 const start=()=>{
  if(!navigator.geolocation){setMessage('This browser does not support GPS location.');return}
  const id=navigator.geolocation.watchPosition(async position=>{
   try{await publishMechanicLocation({bookingId,latitude:position.coords.latitude,longitude:position.coords.longitude,accuracyMeters:position.coords.accuracy,heading:position.coords.heading??0,speedMps:position.coords.speed??0});setMessage('Location updated at '+new Date().toLocaleTimeString('en-IN'))}
   catch(error){setMessage(error instanceof Error?error.message:'Location update failed.')}
  },error=>setMessage(error.message||'GPS permission or signal unavailable.'),{enableHighAccuracy:true,maximumAge:5000,timeout:15000})
  setWatchId(id);setWatching(true);setMessage('GPS sharing started for this active booking.')
 }
 const stop=()=>{if(watchId!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watchId);setWatchId(null);setWatching(false);setMessage('GPS sharing stopped.')}
 return <div className="workspace-panel"><h3>Live GPS location</h3><p className="workspace-muted">Your live location is shared with this customer only while this job is active. Keep GPS permission enabled during travel.</p><button className="workspace-primary" onClick={watching?stop:start}>{watching?'Stop location sharing':'Start live location sharing'}</button><small>{message}</small></div>
}
