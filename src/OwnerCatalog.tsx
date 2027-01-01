import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ImagePlus, Plus } from 'lucide-react'
import CatalogPhoto from './CatalogPhoto'
import { catalogError, categoryPhoto, deleteBanner, loadCatalogRows, photoUrl, saveBanner, saveCategory, saveService, serviceRowPhoto, type BannerRow, type CategoryRow, type ServiceRow } from './services/catalog'

type Rows = { categories: CategoryRow[]; services: ServiceRow[]; banners: BannerRow[] }
type Flash = (text: string) => void
const nextOrder = (rows: { sortOrder: number }[]) => Math.max(0, ...rows.map(r => r.sortOrder || 0)) + 10

function useRows(flash: Flash) {
  const [rows, setRows] = useState<Rows | null>(null)
  const [failed, setFailed] = useState(false)
  const reload = useCallback(async () => { try { setRows(await loadCatalogRows()); setFailed(false) } catch { setFailed(true) } }, [])
  useEffect(() => { void reload() }, [reload])
  /** Runs one save, refreshes the list and reports the result. */
  const run = useCallback(async (work: () => Promise<unknown>, done: string) => {
    try { await work(); await reload(); flash(done); return true } catch (e) { flash(catalogError(e)); return false }
  }, [flash, reload])
  return { rows, failed, run }
}

export function PhotoField({ file, current, category, onPick, required }: { file: File | null; current: string; category: string; onPick: (f: File | null) => void; required?: boolean }) {
  const [preview, setPreview] = useState('')
  useEffect(() => { if (!file) { setPreview(''); return } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url) }, [file])
  return <label className="oc-photo"><CatalogPhoto src={preview || current} category={category} /><span><ImagePlus size={16} /> {preview || current ? 'Photo badlein' : 'Photo lagayein'}</span>
    <input type="file" accept="image/jpeg,image/png,image/webp" required={required && !current} onChange={e => onPick(e.target.files?.[0] ?? null)} /></label>
}

function ServiceForm({ service, category, sections, order, run, onDone }: { service: ServiceRow | null; category: CategoryRow; sections: string[]; order: number; run: ReturnType<typeof useRows>['run']; onDone: () => void }) {
  const [name, setName] = useState(service?.name ?? '')
  const [price, setPrice] = useState(service ? String(service.price) : '')
  const [section, setSection] = useState(service?.section ?? '')
  const [minutes, setMinutes] = useState(service?.minutes ? String(service.minutes) : '')
  const [includes, setIncludes] = useState(service?.includes ?? '')
  const [excludes, setExcludes] = useState(service?.excludes ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const values = { name: name.trim(), price: Number(price), section: section.trim(), minutes: Number(minutes) || 0, includes: includes.trim(), excludes: excludes.trim(), ...(service ? {} : { category: category.id, sortOrder: order, hidden: false }) }
    if (await run(() => saveService(service?.id ?? null, values, file), `${name.trim()} save ho gaya.`)) onDone()
    setBusy(false)
  }
  return <form className="oc-form" onSubmit={submit}>
    <PhotoField file={file} current={service ? serviceRowPhoto(service, category) : ''} category={category.name} onPick={setFile} />
    <label>Service ka naam<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
    <label>Daam (₹)<input required type="number" inputMode="numeric" min={1} max={1000000} step={1} value={price} onChange={e => setPrice(e.target.value)} /></label>
    <label>Section (page par kis hisse mein dikhe)<input maxLength={60} list="oc-sections" value={section} onChange={e => setSection(e.target.value)} placeholder="Jaise: Fan" /></label><datalist id="oc-sections">{sections.map(x => <option key={x} value={x} />)}</datalist>
    <label>Kitna samay lagega (minute)<input type="number" inputMode="numeric" min={0} max={20000} step={1} value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="45" /></label>
    <label>Kya-kya shamil hai (har line mein ek baat)<textarea rows={4} maxLength={1000} value={includes} onChange={e => setIncludes(e.target.value)} /></label>
    <label>Kya shamil nahi hai (har line mein ek baat)<textarea rows={3} maxLength={1000} value={excludes} onChange={e => setExcludes(e.target.value)} /></label>
    <div className="d-row"><button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Save karein'}</button><button type="button" onClick={onDone}>Rehne dein</button></div>
  </form>
}

export function OwnerServices({ flash }: { flash: Flash }) {
  const { rows, failed, run } = useRows(flash)
  const [categoryId, setCategoryId] = useState('')
  const [editing, setEditing] = useState('')
  const [newCategory, setNewCategory] = useState('')
  if (!rows) return <p className="d-empty">{failed ? 'Services load nahi hui. Page refresh karein.' : 'Services load ho rahi hain…'}</p>
  const category = rows.categories.find(c => c.id === categoryId) ?? rows.categories[0]
  const services = category ? rows.services.filter(s => s.category === category.id) : []
  const sections = [...new Set(services.map(s => s.section ?? '').filter(Boolean))]
  const moveUp = () => {
    const list = [...rows.categories], i = list.findIndex(c => c.id === category.id); [list[i - 1], list[i]] = [list[i], list[i - 1]]
    void run(() => Promise.all(list.map((c, n) => c.sortOrder === (n + 1) * 10 ? null : saveCategory(c.id, { sortOrder: (n + 1) * 10 }))), 'Category ka kram badal gaya.')
  }
  const addCategory = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    if (await run(async () => { id = (await saveCategory(null, { name: newCategory.trim(), hidden: false, sortOrder: nextOrder(rows.categories) })).id }, 'Nayi category ban gayi. Ab isme service jodein.')) { setCategoryId(id); setEditing('new') }
  }
  return <>
    <div className="d-chips" role="group" aria-label="Category">{rows.categories.map(c => <button key={c.id} className={c.id === category?.id && editing !== 'category' ? 'active' : ''} onClick={() => { setCategoryId(c.id); setEditing('') }}>{c.name}{c.hidden ? ' (band)' : ''}</button>)}<button onClick={() => { setNewCategory(''); setEditing('category') }}><Plus size={15} /> Nayi category</button></div>
    {editing === 'category' ? <form className="oc-form" onSubmit={addCategory}><label>Category ka naam<input required maxLength={100} value={newCategory} onChange={e => setNewCategory(e.target.value)} /></label><div className="d-row"><button className="d-primary">Category banayein</button><button type="button" onClick={() => setEditing('')}>Rehne dein</button></div></form>
    : category && <>
      <section className="oc-head"><PhotoField file={null} current={categoryPhoto(category)} category={category.name} onPick={f => { if (f) void run(() => saveCategory(category.id, {}, f), `${category.name} ki photo lag gayi.`) }} />
        <div><h2>{category.name}</h2>{category.hidden ? <p className="oc-hidden">Yeh category band hai, customer ko nahi dikh rahi.</p> : <p>{services.length} services</p>}<div className="d-row"><button className="d-primary" onClick={() => setEditing('new')}><Plus size={16} /> Nayi service</button>{rows.categories[0]?.id !== category.id && <button onClick={() => moveUp()}>Pehle laayein</button>}<button onClick={() => void run(() => saveCategory(category.id, { hidden: !category.hidden }), category.hidden ? 'Category chalu ho gayi.' : 'Category band ho gayi. Customer ko nahi dikhegi.')}>{category.hidden ? 'Chalu karein' : 'Category band karein'}</button></div></div></section>
      {editing === 'new' && <ServiceForm key="new" service={null} category={category} sections={sections} order={nextOrder(rows.services)} run={run} onDone={() => setEditing('')} />}
      {services.map(s => editing === s.id ? <ServiceForm key={s.id} service={s} category={category} sections={sections} order={0} run={run} onDone={() => setEditing('')} />
        : <article key={s.id} className={'oc-row' + (s.hidden ? ' oc-off' : '')}><CatalogPhoto src={serviceRowPhoto(s, category)} category={category.name} /><div><b>{s.name}</b><small>₹{s.price.toLocaleString('en-IN')}{s.section ? ' · ' + s.section : ''}{s.hidden ? ' · Band hai' : ''}</small></div><div className="d-row"><button onClick={() => setEditing(s.id)} aria-label={s.name + ' badlein'}>Badlein</button><button onClick={() => void run(() => saveService(s.id, { hidden: !s.hidden }), `${s.name} ${s.hidden ? 'chalu' : 'band'} ho gaya.`)} aria-label={`${s.name} ${s.hidden ? 'chalu' : 'band'} karein`}>{s.hidden ? 'Chalu karein' : 'Band karein'}</button></div></article>)}
    </>}
  </>
}

function BannerForm({ banner, rows, run, onDone }: { banner: BannerRow | null; rows: Rows; run: ReturnType<typeof useRows>['run']; onDone: () => void }) {
  const [title, setTitle] = useState(banner?.title ?? '')
  const [subtitle, setSubtitle] = useState(banner?.subtitle ?? '')
  const [service, setService] = useState(banner?.service ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const values = { title: title.trim(), subtitle: subtitle.trim(), service, ...(banner ? {} : { hidden: false, sortOrder: nextOrder(rows.banners) }) }
    if (await run(() => saveBanner(banner?.id ?? null, values, file), 'Banner save ho gaya.')) onDone()
    setBusy(false)
  }
  return <form className="oc-form" onSubmit={submit}>
    <PhotoField file={file} current={banner ? photoUrl(banner, '1200x500') : ''} category="" onPick={setFile} required />
    <p>Chaudi photo lein. Zaroori cheez beech mein rakhein, kinare kat sakte hain.</p>
    <label>Title<input required maxLength={80} value={title} onChange={e => setTitle(e.target.value)} placeholder="Garmi se pehle AC service" /></label>
    <label>Chhoti line (zaroori nahi)<input maxLength={140} value={subtitle} onChange={e => setSubtitle(e.target.value)} /></label>
    <label>Dabane par kaunsi service khule?<select value={service} onChange={e => setService(e.target.value)}><option value="">Kuch nahi</option>{rows.categories.map(c => <optgroup key={c.id} label={c.name}>{rows.services.filter(s => s.category === c.id).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}</select></label>
    <div className="d-row"><button className="d-primary" disabled={busy}>{busy ? 'Saving…' : 'Save karein'}</button><button type="button" onClick={onDone}>Rehne dein</button></div>
  </form>
}

export function OwnerBanners({ flash }: { flash: Flash }) {
  const { rows, failed, run } = useRows(flash)
  const [editing, setEditing] = useState('')
  const [deleting, setDeleting] = useState('')
  if (!rows) return <p className="d-empty">{failed ? 'Banners load nahi hue. Page refresh karein.' : 'Banners load ho rahe hain…'}</p>
  const move = (i: number) => { // rewrite the order so records added in PocketBase (no order yet) sort correctly too
    const list = [...rows.banners]; [list[i - 1], list[i]] = [list[i], list[i - 1]]
    void run(() => Promise.all(list.map((b, n) => b.sortOrder === (n + 1) * 10 ? null : saveBanner(b.id, { sortOrder: (n + 1) * 10 }))), 'Banner ka kram badal gaya.')
  }
  return <>
    <div className="oc-bar"><p>Banner homepage par aur customer ke dashboard mein sabse upar dikhte hain.</p><button className="d-primary" onClick={() => setEditing('new')}><Plus size={16} /> Naya banner</button></div>
    {editing === 'new' && <BannerForm key="new" banner={null} rows={rows} run={run} onDone={() => setEditing('')} />}
    {!rows.banners.length && editing !== 'new' && <p className="d-empty">Abhi koi banner nahi hai. Pehla banner jodein.</p>}
    {rows.banners.map((b, i) => editing === b.id ? <BannerForm key={b.id} banner={b} rows={rows} run={run} onDone={() => setEditing('')} />
      : <article key={b.id} className={'oc-row oc-banner' + (b.hidden ? ' oc-off' : '')}><CatalogPhoto src={photoUrl(b, '1200x500')} category="" /><div><b>{b.title}</b><small>{b.subtitle}{b.hidden ? ' · Band hai' : ''}</small></div>
        <div className="d-row">{i > 0 && <button onClick={() => move(i)}>Upar karein</button>}<button onClick={() => setEditing(b.id)}>Badlein</button><button onClick={() => void run(() => saveBanner(b.id, { hidden: !b.hidden }), b.hidden ? 'Banner chalu ho gaya.' : 'Banner band ho gaya.')}>{b.hidden ? 'Chalu karein' : 'Band karein'}</button>
          {deleting === b.id ? <button className="d-danger" onClick={() => void run(() => deleteBanner(b.id), 'Banner hat gaya.')}>Haan, hata dein</button> : <button className="d-danger" onClick={() => setDeleting(b.id)}>Hatayein</button>}</div></article>)}
  </>
}
