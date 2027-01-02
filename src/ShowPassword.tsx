export default function ShowPassword({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
    <input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} style={{ flex: 'none', width: 20, height: 20, minHeight: 20, margin: 0, accentColor: '#f45a00' }} />Likha hua dikhayein</label>
}
