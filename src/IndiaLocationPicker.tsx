import { useEffect, useMemo, useState } from 'react'

const BASE='https://mchittineni.github.io/india-village-finder/api/v1'
type StateRef={code:number;slug:string;name:string}
type DistrictRef={code:number;name:string;url:string}
type SubdistrictRef={code:number;name:string;url:string}
type Village={code:number;name:string;category:'rural'|'urban';pincode:string|null}
type ApiIndex={states:StateRef[]}
type ApiState={districts:DistrictRef[]}
type ApiDistrict={subdistricts:SubdistrictRef[]}
type ApiSubdistrict={villages:Village[]}

type Props={onChange:(value:{state:string;district:string;subdistrict:string;areas:string[]})=>void}
export default function IndiaLocationPicker({onChange}:Props){
 const [states,setStates]=useState<StateRef[]>([])
 const [districts,setDistricts]=useState<DistrictRef[]>([])
 const [subdistricts,setSubdistricts]=useState<SubdistrictRef[]>([])
 const [villages,setVillages]=useState<Village[]>([])
 const [stateSlug,setStateSlug]=useState('')
 const [districtCode,setDistrictCode]=useState('')
 const [subdistrictCode,setSubdistrictCode]=useState('')
 const [selectedAreas,setSelectedAreas]=useState<string[]>([])
 const [search,setSearch]=useState('')
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 useEffect(()=>{let live=true;fetch(BASE+'/index.json').then(r=>{if(!r.ok)throw new Error('Location directory is unavailable');return r.json() as Promise<ApiIndex>}).then(data=>{if(live)setStates(data.states||[])}).catch(()=>{if(live)setError('Location directory could not be loaded. Please try again.')});return()=>{live=false}},[])
 useEffect(()=>{if(!stateSlug){setDistricts([]);return}let live=true;setLoading(true);setDistricts([]);setSubdistricts([]);setVillages([]);setDistrictCode('');setSubdistrictCode('');setSelectedAreas([]);fetch(BASE+'/states/'+encodeURIComponent(stateSlug)+'.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<ApiState>}).then(data=>{if(live)setDistricts(data.districts||[])}).catch(()=>{if(live)setError('District list could not be loaded.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[stateSlug])
 useEffect(()=>{if(!districtCode){setSubdistricts([]);return}let live=true;setLoading(true);setSubdistricts([]);setVillages([]);setSubdistrictCode('');setSelectedAreas([]);fetch(BASE+'/districts/'+districtCode+'.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<ApiDistrict>}).then(data=>{if(live)setSubdistricts(data.subdistricts||[])}).catch(()=>{if(live)setError('Mandal / Taluk list could not be loaded.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[districtCode])
 useEffect(()=>{if(!subdistrictCode){setVillages([]);return}let live=true;setLoading(true);setVillages([]);setSelectedAreas([]);fetch(BASE+'/subdistricts/'+subdistrictCode+'.json').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<ApiSubdistrict>}).then(data=>{if(live)setVillages(data.villages||[])}).catch(()=>{if(live)setError('Village list could not be loaded.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[subdistrictCode])
 const stateName=states.find(x=>x.slug===stateSlug)?.name||''
 const districtName=districts.find(x=>String(x.code)===districtCode)?.name||''
 const subdistrictName=subdistricts.find(x=>String(x.code)===subdistrictCode)?.name||''
 const visibleVillages=useMemo(()=>villages.filter(v=>v.name.toLowerCase().includes(search.toLowerCase())),[villages,search])
 useEffect(()=>{onChange({state:stateName,district:districtName,subdistrict:subdistrictName,areas:selectedAreas})},[stateName,districtName,subdistrictName,selectedAreas,onChange])
 return <section className="india-location-picker">
  <h3>Work location in India</h3><p className="mechanic-form-hint">Choose State → District → Mandal / Taluk → villages or localities. Select multiple work areas.</p>
  <label>State / Union Territory<select value={stateSlug} onChange={e=>{setStateSlug(e.target.value);setError('')}} required><option value="">Select State / UT</option>{states.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
  <label>District / City<select value={districtCode} onChange={e=>{setDistrictCode(e.target.value);setError('')}} disabled={!stateSlug||loading} required><option value="">Select District / City</option>{districts.map(d=><option key={d.code} value={d.code}>{d.name}</option>)}</select></label>
  <label>Mandal / Taluk / Sub-district<select value={subdistrictCode} onChange={e=>{setSubdistrictCode(e.target.value);setError('')}} disabled={!districtCode||loading}><option value="">Select Mandal / Taluk</option>{subdistricts.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label>
  {subdistrictCode&&<><label>Search village / area<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Type village or locality name"/></label><div className="india-location-options">{visibleVillages.slice(0,250).map(v=><label key={v.code}><input type="checkbox" checked={selectedAreas.includes(v.name)} onChange={e=>setSelectedAreas(old=>e.target.checked?[...old,v.name]:old.filter(x=>x!==v.name))}/><span>{v.name}{v.pincode?' · '+v.pincode:''}</span></label>)}</div><small className="mechanic-form-hint">Showing up to 250 matches. Use search to find more. Selected: {selectedAreas.length}</small></>}
  {loading&&<p className="mechanic-form-hint">Loading location list…</p>}{error&&<p className="workspace-notice" role="alert">{error}</p>}
  <p className="mechanic-form-hint">Directory data is currently available for Andhra Pradesh, Telangana, Karnataka, Kerala and Tamil Nadu. Other states will appear when verified LGD village data is added. Source: Government of India LGD open data.</p>
 </section>
}
