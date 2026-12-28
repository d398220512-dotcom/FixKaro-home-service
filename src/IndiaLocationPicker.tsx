import { useEffect, useMemo, useState } from 'react'

const BASE='https://aniket-thapa.github.io/india-pincode-api'
type StateItem={name:string;slug:string;districtCount:number;officeCount:number}
type DistrictItem={name:string;slug:string;officeCount:number}
type Office={officeName:string;officeType:string;deliveryStatus:string;pincode:string;circleName?:string;regionName?:string;divisionName?:string}
type StateResponse={districts:DistrictItem[]}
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
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [stateName,setStateName]=useState('')
 const [districtName,setDistrictName]=useState('')
 useEffect(()=>{let live=true;fetch(BASE+'/states.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<StateItem[]>}).then(data=>{if(live)setStates(data)}).catch(()=>{if(live)setError('India location directory could not be loaded. Please retry.')});return()=>{live=false}},[])
 useEffect(()=>{if(!stateSlug){setDistricts([]);return}let live=true;setLoading(true);setDistricts([]);setOffices([]);setDistrictSlug('');setSelectedAreas([]);const selected=states.find(s=>s.slug===stateSlug);setStateName(selected?.name||'');fetch(BASE+'/states/'+encodeURIComponent(stateSlug)+'.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<StateResponse>}).then(data=>{if(live)setDistricts(data.districts||[])}).catch(()=>{if(live)setError('District list could not be loaded.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[stateSlug,states])
 useEffect(()=>{if(!districtSlug){setOffices([]);return}let live=true;setLoading(true);setOffices([]);setSelectedAreas([]);const selected=districts.find(d=>d.slug===districtSlug);setDistrictName(selected?.name||'');fetch(BASE+'/districts/'+encodeURIComponent(stateSlug)+'/'+encodeURIComponent(districtSlug)+'.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<DistrictResponse>}).then(data=>{if(live)setOffices(data.offices||[])}).catch(()=>{if(live)setError('City / locality list could not be loaded.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[districtSlug,stateSlug,districts])
 const localities=useMemo(()=>{const seen=new Map<string,Office>();for(const o of offices){const name=(o.officeName||'').replace(/\\s+(B\\.O|S\\.O|H\\.O)$/i,'').trim();if(name&&!seen.has(name))seen.set(name,o)}return [...seen.entries()].map(([name,office])=>({name,pincode:office.pincode,deliveryStatus:office.deliveryStatus})).sort((a,b)=>a.name.localeCompare(b.name))},[offices])
 const visible=useMemo(()=>localities.filter(x=>x.name.toLowerCase().includes(search.toLowerCase())||x.pincode.includes(search)),[localities,search])
 useEffect(()=>{onChange({state:stateName,district:districtName,subdistrict:'',areas:selectedAreas})},[stateName,districtName,selectedAreas,onChange])
 return <section className="india-location-picker">
  <h3>Work location in India</h3><p className="mechanic-form-hint">Select State → District / City → Locality, colony, town or village. You can select multiple areas.</p>
  <label>State / Union Territory<select value={stateSlug} onChange={e=>{setStateSlug(e.target.value);setError('')}} required><option value="">Select State / UT</option>{states.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
  <label>District / City<select value={districtSlug} onChange={e=>{setDistrictSlug(e.target.value);setError('')}} disabled={!stateSlug||loading} required><option value="">Select District / City</option>{districts.map(d=><option key={d.slug} value={d.slug}>{d.name}</option>)}</select></label>
  {districtSlug&&<><label>Search locality / area / village<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="e.g. LB Nagar, Kukatpally, Uppal"/></label><div className="india-location-options">{visible.slice(0,300).map(area=><label key={area.name+'-'+area.pincode}><input type="checkbox" checked={selectedAreas.includes(area.name)} onChange={e=>setSelectedAreas(old=>e.target.checked?[...old,area.name]:old.filter(x=>x!==area.name))}/><span>{area.name} · {area.pincode}</span></label>)}</div><small className="mechanic-form-hint">Showing up to 300 matches. Search by locality or PIN code. Selected: {selectedAreas.length}</small></>}
  {loading&&<p className="mechanic-form-hint">Loading India location list…</p>}{error&&<p className="workspace-notice" role="alert">{error}</p>}
  <p className="mechanic-form-hint">All States / UTs and district-level postal localities are loaded from the All India Pincode Directory. Post-office names are locality suggestions; some colonies and newer layouts may not have separate postal entries.</p>
 </section>
}
