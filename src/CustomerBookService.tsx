import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Search, Wrench, LogIn } from 'lucide-react'
import Dashboard from './Dashboard'
import CustomerDashboard from './CustomerDashboard'
import { pocketbase } from './lib/pocketbase'
import { loadApprovedPrices, type PersistedPrice } from './services/pricing'

type ServiceRecord = { id:string; serviceId?:string; name:string; description?:string; category:string | {id?:string;name?:string}; expand?:{category?:{id?:string;name?:string}}; photo?:string; image?:string; file?:string; image_url?:string; url?:string; startingPricePaise?:number; price?:number; isActive?:boolean } & Record<string, any>
type ServicePhoto = {id:string;title:string;mediaType:string;image:string;isActive:boolean}
export default function CustomerBookService() {
  const [services,setServices]=useState<ServiceRecord[]>([])
  const [prices,setPrices]=useState<PersistedPrice[]>([])
  const [photos,setPhotos]=useState<ServicePhoto[]>([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState<ServiceRecord|null>(null)
  const [showLogin,setShowLogin]=useState(false)
  const [showDashboard,setShowDashboard]=useState(false)
  const requestedServiceId = new URLSearchParams(window.location.search).get('serviceId') || ''
  const requestedServiceName = new URLSearchParams(window.location.search).get('service') || ''

  useEffect(()=>{let live=true;(async()=>{try{
    if(!pocketbase)throw new Error('PocketBase URL configured nahi hai.')
    const rows=await pocketbase.collection('services').getFullList<ServiceRecord>({sort:'name'})
    if(!live)return
    setServices(rows)
    const [approvedResult,mediaResult]=await Promise.allSettled([
      loadApprovedPrices(),
      pocketbase.collection('website_media').getFullList<ServicePhoto>({sort:'-created'})
    ])
    if(!live)return
    setPrices(approvedResult.status==='fulfilled'?approvedResult.value:[])
    setPhotos(mediaResult.status==='fulfilled'?mediaResult.value:[])
    const chosen=rows.find(row=>(row.serviceId||row.id)===requestedServiceId||(requestedServiceName&&row.name.trim().toLowerCase()===requestedServiceName.trim().toLowerCase()))
    if(chosen)setSelected(chosen)
  }catch(e){if(live)setError(e instanceof Error?e.message:'Services load nahi ho paayi.')}finally{if(live)setLoading(false)}})();return()=>{live=false}},[])
  const visible=useMemo(()=>services.filter(s=>(s.name+' '+(s.description||'')+' '+(s.expand?.category?.name||'')).toLowerCase().includes(query.toLowerCase())),[services,query])
  const categoryName=(s:ServiceRecord)=>typeof s.category==='string'?s.category:s.expand?.category?.name||s.category?.name||'Service'
  const imageFor=(s:ServiceRecord)=>{const n=s.name.trim().toLowerCase(),c=categoryName(s).trim().toLowerCase();const m=photos.find(x=>x.mediaType==='service'&&x.title.trim().toLowerCase()===n)||photos.find(x=>x.mediaType==='category'&&x.title.trim().toLowerCase()===c);if(m&&pocketbase)return pocketbase.files.getURL(m,m.image);if(pocketbase&&s.file)return pocketbase.files.getURL(s,s.file);return s.image_url||s.url||s.image||s.photo||''}
  const activePrice=(s:ServiceRecord)=>prices.filter(p=>p.serviceId===(s.serviceId||s.id) && p.source==='catalog' && !p.mechanic && p.status==='approved' && p.effectiveAt && Date.parse(p.effectiveAt)<=Date.now()).sort((a,b)=>Date.parse(b.effectiveAt||'')-Date.parse(a.effectiveAt||''))[0]
  const isCustomer=Boolean(pocketbase?.authStore.isValid && (pocketbase.authStore.model as {role?:string}|null)?.role==='customer')
  if(showDashboard && isCustomer) return <CustomerDashboard onClose={()=>setShowDashboard(false)} initialServiceName={selected?.name||requestedServiceName} openBooking={Boolean(selected||requestedServiceName)}/>
  return <main style={{minHeight:'100vh',background:'#fffaf6',color:'#252a31',fontFamily:'DM Sans, sans-serif'}}>
    <header style={{padding:'18px clamp(18px,5vw,64px)',background:'#fff',display:'flex',alignItems:'center',justifyContent:'space-between',borderBottom:'1px solid #f0e5dc'}}>
      <a href="/" style={{fontWeight:900,fontSize:22,color:'#f07824',textDecoration:'none'}}>FixKaro <small style={{display:'block',fontSize:10,color:'#777',fontWeight:500}}>Your Home, Our Care</small></a>
      <button onClick={()=>isCustomer?setShowDashboard(true):setShowLogin(true)} style={primary}>{isCustomer?'My Dashboard':'Login / Sign Up'} <LogIn size={16}/></button>
    </header>
    <section style={{padding:'38px clamp(18px,5vw,64px) 24px'}}>
      <a href="/" style={{color:'#a65a28',textDecoration:'none',fontSize:13}}><ArrowLeft size={14} style={{verticalAlign:'middle'}}/> Main website</a>
      <p style={{color:'#f07824',fontWeight:800,letterSpacing:2,fontSize:11,marginTop:28}}>FIXKARO CUSTOMER PORTAL</p>
      <h1 style={{fontSize:'clamp(30px,5vw,48px)',margin:'8px 0'}}>What service does your home need?</h1>
      <p style={{color:'#747b84',maxWidth:620,lineHeight:1.7}}>Browse services published by FixKaro. Only active services and Owner-approved prices are shown.</p>
      <label style={{display:'flex',gap:10,alignItems:'center',maxWidth:520,padding:'13px 15px',background:'#fff',border:'1px solid #eadfd7',borderRadius:12,marginTop:22}}><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search services or categories" style={{border:0,outline:0,width:'100%',fontSize:15}}/></label>
    </section>
    <section style={{padding:'8px clamp(18px,5vw,64px) 60px'}}>
      {loading?<p>Published services load ho rahi hain…</p>:error?<p role="alert" style={{color:'#a33'}}>{error}</p>:services.length===0?<div style={panel}><Wrench/><h3>Abhi koi service publish nahi hui hai</h3><p>Owner ya authorized Employee service publish karega to yahan dikhegi.</p></div>:visible.length===0?<p>Koi matching service nahi mili.</p>:<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:16}}>
        {visible.map(s=>{const price=activePrice(s);const directPrice=typeof s.price==='number'?s.price:typeof s.startingPricePaise==='number'?s.startingPricePaise/100:undefined;return <article key={s.id} style={panel}>
          <div style={{fontSize:11,color:'#f07824',fontWeight:800}}>{categoryName(s)}</div>
          <h3 style={{fontSize:20,margin:'10px 0'}}>{s.name}</h3>{imageFor(s)&&<img src={imageFor(s)} alt={s.name} style={{width:'100%',height:150,objectFit:'cover',borderRadius:10}}/>}<p style={{color:'#727982',lineHeight:1.6,minHeight:48}}>{s.description||'Service details FixKaro team se confirm karein.'}</p>
          <div style={{borderTop:'1px solid #f0e6df',paddingTop:14,marginTop:12,display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
            <span style={{fontSize:13}}>{price?<><small>Approved price</small><b style={{display:'block',fontSize:20}}>₹{(price.amountPaise/100).toLocaleString('en-IN')}</b></>:directPrice!==undefined?<><small>Listed price</small><b style={{display:'block',fontSize:20}}>₹{directPrice.toLocaleString('en-IN')}</b></>:<small>Price not published</small>}</span>
            <button onClick={()=>setSelected(s)} style={primary}>View details <ArrowRight size={15}/></button>
          </div>
        </article>})}
      </div>}
    </section>
    {selected&&<div style={overlay}><section style={{...panel,width:'min(520px,94vw)',position:'relative'}}>
      <button onClick={()=>setSelected(null)} style={{position:'absolute',right:14,top:14,border:0,background:'#f4eee9',borderRadius:8,padding:8}}>✕</button>
      <small style={{color:'#f07824',fontWeight:800}}>{categoryName(selected)}</small><h2>{selected.name}</h2><p style={{color:'#6e7680',lineHeight:1.7}}>{selected.description||'Service details will be confirmed by FixKaro.'}</p>
      <p><b>Price: </b>{activePrice(selected)?'₹'+(activePrice(selected)!.amountPaise/100).toLocaleString('en-IN'):'Owner-approved price not available yet'}</p>
      <button onClick={()=>{if(isCustomer)setShowDashboard(true);else setShowLogin(true)}} style={{...primary,width:'100%'}}>Book Now <ArrowRight size={16}/></button>
      
    </section></div>}
    {showLogin&&<div style={overlay}><div style={{width:'min(540px,96vw)'}}><Dashboard role="customer" onClose={()=>setShowLogin(false)} onAuthenticated={()=>{setShowLogin(false);setShowDashboard(true)}}/></div></div>}
  </main>
}
const primary:React.CSSProperties={display:'inline-flex',alignItems:'center',justifyContent:'center',gap:8,background:'#f07824',color:'#fff',border:0,borderRadius:10,padding:'12px 16px',fontWeight:800,cursor:'pointer'}
const panel:React.CSSProperties={background:'#fff',border:'1px solid #f0e5dc',borderRadius:16,padding:20,boxShadow:'0 8px 25px #37201208'}
const overlay:React.CSSProperties={position:'fixed',inset:0,zIndex:50,background:'#17171799',display:'grid',placeItems:'center',padding:16}
