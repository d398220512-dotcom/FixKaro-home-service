import { useMemo } from 'react'

export const INDIA_STATES_AND_UTS = [
'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'
] as const

const CITY_SUGGESTIONS: Record<string,string[]> = {
'Andhra Pradesh':['Visakhapatnam','Vijayawada','Guntur','Tirupati','Nellore','Kurnool','Rajahmundry','Kakinada'],
'Telangana':['Hyderabad','Warangal','Karimnagar','Nizamabad','Khammam','Mahbubnagar','Nalgonda','Siddipet'],
'Maharashtra':['Mumbai','Pune','Nagpur','Nashik','Thane','Navi Mumbai','Aurangabad','Kolhapur'],
'Karnataka':['Bengaluru','Mysuru','Mangaluru','Hubballi','Belagavi','Kalaburagi','Davanagere'],
'Tamil Nadu':['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli','Erode'],
'Delhi':['New Delhi','Delhi'],
'Uttar Pradesh':['Lucknow','Kanpur','Ghaziabad','Noida','Agra','Varanasi','Prayagraj','Meerut','Gorakhpur'],
'West Bengal':['Kolkata','Howrah','Durgapur','Siliguri','Asansol'],
'Gujarat':['Ahmedabad','Surat','Vadodara','Rajkot','Gandhinagar','Bhavnagar'],
'Rajasthan':['Jaipur','Jodhpur','Udaipur','Kota','Ajmer','Bikaner'],
'Madhya Pradesh':['Indore','Bhopal','Jabalpur','Gwalior','Ujjain','Sagar'],
'Kerala':['Thiruvananthapuram','Kochi','Kozhikode','Thrissur','Kollam'],
'Odisha':['Bhubaneswar','Cuttack','Rourkela','Sambalpur','Puri'],
'Bihar':['Patna','Gaya','Bhagalpur','Muzaffarpur','Darbhanga'],
'Punjab':['Ludhiana','Amritsar','Jalandhar','Patiala','Bathinda'],
'Haryana':['Gurugram','Faridabad','Panipat','Ambala','Hisar'],
'Chhattisgarh':['Raipur','Bhilai','Bilaspur','Korba','Durg'],
'Jharkhand':['Ranchi','Jamshedpur','Dhanbad','Bokaro'],
'Assam':['Guwahati','Silchar','Dibrugarh','Jorhat'],
'Goa':['Panaji','Margao','Vasco da Gama','Mapusa'],
'Himachal Pradesh':['Shimla','Dharamshala','Mandi','Solan'],
'Uttarakhand':['Dehradun','Haridwar','Roorkee','Haldwani'],
'Jammu and Kashmir':['Srinagar','Jammu','Anantnag'],
'Ladakh':['Leh','Kargil'],
'Puducherry':['Puducherry','Karaikal'],
'Chandigarh':['Chandigarh'],
'Andaman and Nicobar Islands':['Port Blair'],
'Arunachal Pradesh':['Itanagar','Naharlagun'],
'Meghalaya':['Shillong'],
'Manipur':['Imphal'],
'Mizoram':['Aizawl'],
'Nagaland':['Kohima','Dimapur'],
'Tripura':['Agartala'],
'Sikkim':['Gangtok'],
'Dadra and Nagar Haveli and Daman and Diu':['Daman','Silvassa'],
'Lakshadweep':['Kavaratti']
}

type Props={stateName:string;city:string;area:string;pincode:string;onStateChange:(v:string)=>void;onCityChange:(v:string)=>void;onAreaChange:(v:string)=>void;onPincodeChange:(v:string)=>void}
export default function IndiaLocationFields({stateName,city,area,pincode,onStateChange,onCityChange,onAreaChange,onPincodeChange}:Props){
 const cities=useMemo(()=>CITY_SUGGESTIONS[stateName]||[],[stateName])
 return <div className="india-location-fields">
  <label>State / UT<select value={stateName} onChange={e=>onStateChange(e.target.value)}><option value="">Select state / UT</option>{INDIA_STATES_AND_UTS.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
  <label>City / District<input list="fixkaro-city-suggestions" value={city} onChange={e=>onCityChange(e.target.value)} placeholder="Select or type your city"/><datalist id="fixkaro-city-suggestions">{cities.map(c=><option key={c} value={c}/>)}</datalist></label>
  <label>Area / Locality<input value={area} onChange={e=>onAreaChange(e.target.value)} placeholder="Area, colony, locality"/></label>
  <label>6-digit PIN code<input inputMode="numeric" autoComplete="postal-code" value={pincode} onChange={e=>onPincodeChange(e.target.value.replace(/\D/g,'').slice(0,6))} maxLength={6} placeholder="PIN code"/></label>
 </div>
}
