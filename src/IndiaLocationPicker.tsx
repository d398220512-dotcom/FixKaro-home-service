import { useEffect, useMemo, useState } from 'react'

const BASE='https://aniket-thapa.github.io/india-pincode-api'
type StateItem={name:string;slug:string;districtCount:number;officeCount:number}
type DistrictItem={name:string;slug:string;officeCount:number}
type Office={officeName:string;officeType:string;deliveryStatus:string;pincode:string;circleName?:string;regionName?:string;divisionName?:string}
type StateResponse={name:string;slug:string;districts:DistrictItem[]}
type DistrictResponse={state:string;district:string;offices:Office[]}
type Props={onChange:(value:{state:string;district:string;subdistrict:string;areas:string[]})=>void}
export default function IndiaLocationPicker({onChange}:Props){
 const [states,setStates]=useState<StateItem[]>([])
 const [districts,setDistricts]=useState<DistrictItem[]>([])
 const [offices,setOffices]=useState<Office[]>([])
 const [stateSlug,setStateSlug]=useState('')
 const [districtSlug,setDistrictSlug]=useState('')
 const [selectedAreas,setSelectedAreas]=useState<string[]>([])
 const [search,setSearch]=useState('')
 const [districtsLoading,setDistrictsLoading]=useState(false)
 const [officesLoading,setOfficesLoading]=useState(false)
 const [error,setError]=useState('')
 const [statesLoading,setStatesLoading]=useState(true)
 const [retryKey,setRetryKey]=useState(0)
 const [stateName,setStateName]=useState('')
 const [districtName,setDistrictName]=useState('')
 useEffect(()=>{let live=true;setStatesLoading(true);setError('');fetch(BASE+'/states.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json() as Promise<unknown>}).then(data=>{if(!Array.isArray(data))throw new Error('Invalid states response');const rows=data.filter((x):x is StateItem=>!!x&&typeof x==='object'&&typeof (x as StateItem).name==='string'&&typeof (x as StateItem).slug==='string');if(!rows.length)throw new Error('No states returned');if(live)setStates(rows)}).catch(()=>{if(live){setStates([]);setError('State list load nahi hui. Internet connection check karke Retry dabayein.')}}).finally(()=>{if(live)setStatesLoading(false)});return()=>{live=false}},[retryKey])
 useEffect(()=>{if(!stateSlug){setDistricts([]);return}let live=true;setDistrictsLoading(true);setDistricts([]);setOffices([]);setDistrictSlug('');setSelectedAreas([]);const selected=states.find(s=>s.slug===stateSlug);setStateName(selected?.name||'');fetch(BASE+'/states/'+encodeURIComponent(stateSlug)+'.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json() as Promise<StateResponse>}).then(data=>{if(!Array.isArray(data.districts))throw new Error('Invalid district response');if(live){setDistricts(data.districts);setError(data.districts.length?'':'Is State ke liye district data available nahi hai.')}}).catch(()=>{if(live){setDistricts([]);setError('District / जिला list load nahi hui. Retry dabayein.')}}).finally(()=>{if(live)setDistrictsLoading(false)});return()=>{live=false}},[stateSlug,states])
 useEffect(()=>{if(!districtSlug){setOffices([]);return}let live=true;setOfficesLoading(true);setOffices([]);setSelectedAreas([]);const selected=districts.find(d=>d.slug===districtSlug);setDistrictName(selected?.name||'');fetch(BASE+'/districts/'+encodeURIComponent(stateSlug)+'/'+encodeURIComponent(districtSlug)+'.json').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json() as Promise<DistrictResponse>}).then(data=>{if(!Array.isArray(data.offices))throw new Error('Invalid locality response');if(live)setOffices(data.offices)}).catch(()=>{if(live)setError('Locality / Village list load nahi hui. Retry dabayein.')}).finally(()=>{if(live)setOfficesLoading(false)});return()=>{live=false}},[districtSlug,stateSlug,districts])
 const localities=useMemo(()=>{const seen=new Map<string,Office>();for(const o of offices){const name=(o.officeName||'').replace(/\\s+(B\\.O|S\\.O|H\\.O)$/i,'').trim();if(name&&!seen.has(name))seen.set(name,o)}return [...seen.entries()].map(([name,office])=>({name,pincode:office.pincode,deliveryStatus:office.deliveryStatus})).sort((a,b)=>a.name.localeCompare(b.name))},[offices])
 const visible=useMemo(()=>localities.filter(x=>x.name.toLowerCase().includes(search.toLowerCase())||x.pincode.includes(search)),[localities,search])
 useEffect(()=>{onChange({state:stateName,district:districtName,subdistrict:'',areas:selectedAreas})},[stateName,districtName,selectedAreas,onChange])
 return <section className="india-location-picker">
  <h3>Work location in India</h3><p className="mechanic-form-hint">Select State / UT → District / जिला → City / Locality, colony, town or village. You can select multiple areas.</p>
  <label>State / Union Territory<select value={stateSlug} onChange={e=>{setStateSlug(e.target.value);setError('')}} required><option value="">{statesLoading?'Loading states…':'Select State / UT ('+states.length+')'}</option>{states.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
  <label>District / जिला<select value={districtSlug} onChange={e=>{setDistrictSlug(e.target.value);setError('')}} disabled={!stateSlug||districtsLoading} required><option value="">{!stateSlug?'First select State':districtsLoading?'Loading districts…':districts.length?'Select District / जिला ('+districts.length+')':'No districts found'}</option>{districts.map(d=><option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
  {districtSlug&&<><label>Search locality / area / village<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="e.g. Bhilai, LB Nagar, Kukatpally, Uppal"/></label><div className="india-location-options">{visible.slice(0,300).map(area=><label key={area.name+'-'+area.pincode}><input type="checkbox" checked={selectedAreas.includes(area.name)} onChange={e=>setSelectedAreas(old=>e.target.checked?[...old,area.name]:old.filter(x=>x!==area.name))}/><span>{area.name} · {area.pincode}</span></label>)}</div><small className="mechanic-form-hint">Showing up to 300 matches. Search by locality or PIN code. Selected: {selectedAreas.length}</small></>}
  {statesLoading&&<p className="mechanic-form-hint">Loading all India states and Union Territories…</p>}{districtsLoading&&<p className="mechanic-form-hint">Loading districts…</p>}{officesLoading&&<p className="mechanic-form-hint">Loading city areas / villages…</p>}{error&&<div className="workspace-notice" role="alert">{error} <button type="button" onClick={()=>setRetryKey(x=>x+1)}>Retry</button></div>}
  <p className="mechanic-form-hint">All States / UTs and district-level postal localities are loaded from the All India Pincode Directory. Post-office names are locality suggestions; some colonies and newer layouts may not have separate postal entries.</p>
 </section>
}
