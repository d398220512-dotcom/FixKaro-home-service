import { districtsOf, states, type Place } from './services/places'

export default function PlaceFields({ value, onChange }: { value: Place; onChange: (p: Place) => void }) {
  return <div className="place-fields">
    <label>Rajya (State)<select required value={value.state} onChange={e => onChange({ ...value, state: e.target.value, district: '' })}><option value="">Rajya chunein</option>{states.map(s => <option key={s}>{s}</option>)}</select></label>
    <label>Zila (District)<select required disabled={!value.state} value={value.district} onChange={e => onChange({ ...value, district: e.target.value })}><option value="">{value.state ? 'Zila chunein' : 'Pehle rajya chunein'}</option>{districtsOf(value.state).map(d => <option key={d}>{d}</option>)}</select></label>
    <label>Gaon / Shehar<input required maxLength={50} value={value.town} onChange={e => onChange({ ...value, town: e.target.value })} placeholder="Apne gaon ya shehar ka naam likhein" /></label>
  </div>
}
