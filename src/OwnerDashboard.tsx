import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, CalendarDays, Users, Wrench, IndianRupee, Wallet,
  ShieldCheck, Settings, Palette, Image, PanelsTopLeft, MapPin, Bell,
  FileText, Headset, Languages, BarChart3, Tags, Clock, Percent,
  Search, Plus, Eye, RotateCcw, Save, X,
  Upload, SlidersHorizontal, ClipboardList, UserCog, BadgeCheck, AlertTriangle,
  Building2, Menu
} from 'lucide-react'
import { serviceCatalog } from './data/serviceCatalog'
import { type DepositEntry, REQUIRED_MECHANIC_DEPOSIT_PAISE, formatINR, getDepositSummary, validateDepositCollection, validateDepositRefund } from './domain/finance'
import { loadOwnerSettings, saveOwnerSettings } from './services/ownerSettings'
import { approveMechanicPriceProposal, changeOwnerPrice, loadPendingMechanicPriceProposals, loadPriceAuditHistory, rejectMechanicPriceProposal } from './services/pricing'
import OwnerDispatchPanel from './OwnerDispatchPanel'
import { loadOwnerFinanceSummary } from './services/finance'
import OwnerCustomizationPanel from './OwnerCustomizationPanel'
import OwnerPolicyManager from './OwnerPolicyManager'
import './OwnerDashboard.css'

type Tab = { label:string; group:string; icon:any }
const tabs:Tab[] = [
 {label:'Overview',group:'BUSINESS',icon:LayoutDashboard},
 {label:'Bookings',group:'BUSINESS',icon:CalendarDays},
 {label:'Customers',group:'BUSINESS',icon:Users},
 {label:'Mechanics',group:'BUSINESS',icon:Wrench},
 {label:'Employees & Roles',group:'BUSINESS',icon:UserCog},
 {label:'Services & Categories',group:'CATALOG',icon:ClipboardList},
 {label:'Pricing & Taxes',group:'CATALOG',icon:IndianRupee},
 {label:'Commission Rules',group:'FINANCE',icon:Percent},
 {label:'Payments & Wallets',group:'FINANCE',icon:Wallet},
 {label:'Security Deposits',group:'FINANCE',icon:ShieldCheck},
 {label:'Payouts & Refunds',group:'FINANCE',icon:IndianRupee},
 {label:'Cancellations & Disputes',group:'OPERATIONS',icon:AlertTriangle},
 {label:'Service Areas & Locations',group:'OPERATIONS',icon:MapPin},
 {label:'Booking & Assignment Rules',group:'OPERATIONS',icon:Clock},
 {label:'Offers & Referrals',group:'GROWTH',icon:Tags},
 {label:'Branding & Logo',group:'CUSTOMIZE WEBSITE',icon:Building2},
 {label:'Theme & Colors',group:'CUSTOMIZE WEBSITE',icon:Palette},
 {label:'Homepage Builder',group:'CUSTOMIZE WEBSITE',icon:PanelsTopLeft},
 {label:'Banners & Photos',group:'CUSTOMIZE WEBSITE',icon:Image},
 {label:'Content & Pages',group:'CUSTOMIZE WEBSITE',icon:FileText},
 {label:'Policy Management',group:'SYSTEM',icon:ShieldCheck},
 {label:'Notifications & Templates',group:'COMMUNICATION',icon:Bell},
 {label:'Support Center',group:'COMMUNICATION',icon:Headset},
 {label:'Languages',group:'COMMUNICATION',icon:Languages},
 {label:'Reports & Analytics',group:'INSIGHTS',icon:BarChart3},
 {label:'Application Settings',group:'SYSTEM',icon:Settings},
 {label:'Audit Logs & Versions',group:'SYSTEM',icon:ShieldCheck}
]
const initialConfig = {
 brandName:'FixKaro', tagline:'Your Home, Our Care', primary:'#F07824', secondary:'#FFFFFF',
 background:'#F7F8FA', text:'#242424', companyShare:20, mechanicShare:80,
 securityDeposit:2000, visitingCharge:99, taxRate:18, bookingWindow:30,
 cancellationHours:2, supportEmail:'support@fixkaro.in', supportPhone:'',
 currency:'INR (₹)', defaultCity:'Hyderabad', defaultCountry:'India',
 languages:'English, Hindi, Telugu', allowCash:true, allowOnline:true,
 requireMechanicApproval:true, requireArrivalOtp:true, requireCompletionOtp:true
}
const sampleRows:Record<string,string[][]> = {
 Bookings:[['FK1024','AC Repair & Service','Customer demo','Hyderabad','Today · 4:00 PM','Assigned'],['FK1023','Plumbing','Customer demo','Hyderabad','Yesterday','Completed']],
 Customers:[['CU1001','Demo Customer','customer@example.com','Hyderabad','Active'],['CU1002','Sample User','—','Secunderabad','Active']],
 Mechanics:[['ME2001','Demo Mechanic','AC · Electrical','Hyderabad','Pending review'],['ME2002','Sample Technician','Plumbing','Secunderabad','Approved']],
 'Employees & Roles':[['EM3001','Operations Manager','Bookings, Mechanics','Active'],['EM3002','Support Executive','Customers, Complaints','Active']],
 'Payments & Wallets':[['TX5001','FK1024','₹1,000','Cash','Pending reconciliation'],['TX5002','FK1023','₹650','Online','Recorded']],
 'Security Deposits':[['ME2001','Demo Mechanic','₹2,000','Refundable','Held'],['ME2002','Sample Technician','₹2,000','Refundable','Held']],
 'Payouts & Refunds':[['PO7001','ME2002','₹520','UPI','Queued'],['RF8001','FK1023','₹100','Original method','Review']],
 'Cancellations & Disputes':[['CS9001','FK1024','Schedule change','Open'],['CS9002','FK1018','Service quality','Under review']],
 'Offers & Referrals':[['WELCOME10','10% off','New customers','Draft'],['REFER100','₹100 credit','Referral','Draft']],
 'Service Areas & Locations':[['Telangana','Hyderabad','Madhapur · 500081','Enabled'],['Telangana','Secunderabad','All areas','Draft']],
 'Audit Logs & Versions':[['—','No live audit events','Connect secure backend','Not available']]
}
const columns:Record<string,string[]> = {
 Bookings:['Booking ID','Service','Customer','City','Schedule','Status'],
 Customers:['Customer ID','Name','Email','City','Account'],
 Mechanics:['Mechanic ID','Name','Skills','Service area','Approval'],
 'Employees & Roles':['Employee ID','Name','Permissions','Status'],
 'Payments & Wallets':['Transaction','Booking','Amount','Method','Reconciliation'],
 'Security Deposits':['Mechanic','Name','Balance','Type','Ledger status'],
 'Payouts & Refunds':['Reference','Recipient','Amount','Method','Status'],
 'Cancellations & Disputes':['Case','Booking','Reason','Status'],
 'Offers & Referrals':['Code','Offer','Audience','Status'],
 'Service Areas & Locations':['State','City','Area / PIN','Status'],
 'Audit Logs & Versions':['Actor','Action','Source','Status']
}
const fieldSets:Record<string,{key:string;label:string;type?:string}[]> = {
 'Branding & Logo':[{key:'brandName',label:'Website / brand name'},{key:'tagline',label:'Tagline'}],
 'Theme & Colors':[{key:'primary',label:'Primary color',type:'color'},{key:'secondary',label:'Secondary color',type:'color'},{key:'background',label:'Background color',type:'color'},{key:'text',label:'Text color',type:'color'}],
 'Pricing & Taxes':[{key:'visitingCharge',label:'Visiting charge (₹)',type:'number'},{key:'taxRate',label:'Tax rate (%)',type:'number'}],
 'Commission Rules':[{key:'companyShare',label:'FixKaro company share (%)',type:'number'},{key:'mechanicShare',label:'Mechanic share (%)',type:'number'}],
 'Booking & Assignment Rules':[{key:'bookingWindow',label:'Advance booking window (days)',type:'number'},{key:'requireMechanicApproval',label:'Require admin approval for mechanics',type:'checkbox'},{key:'requireArrivalOtp',label:'Require arrival OTP before work',type:'checkbox'},{key:'requireCompletionOtp',label:'Require completion OTP',type:'checkbox'}],
 'Cancellations & Disputes':[{key:'cancellationHours',label:'Free cancellation cutoff (hours)',type:'number'}],
 'Support Center':[{key:'supportEmail',label:'Support email'},{key:'supportPhone',label:'Support phone'}],
 'Languages':[{key:'languages',label:'Enabled languages (comma separated)'}],
 'Application Settings':[{key:'currency',label:'Display currency'},{key:'defaultCountry',label:'Default country'},{key:'defaultCity',label:'Default launch city'}]
}
const moduleCopy:Record<string,string> = {
 'Homepage Builder':'Manage customer homepage sections, visibility and display order.',
 'Banners & Photos':'Upload and manage homepage banners, service photography and promotional media.',
 'Content & Pages':'Edit About Us, Contact Us, FAQs, Privacy Policy and Terms & Conditions.',
 'Notifications & Templates':'Manage customer and mechanic email, SMS and in-app notification templates.',
 'Reports & Analytics':'Business reporting widgets, booking trends, revenue and mechanic performance.',
 'Service Areas & Locations':'Configure states, cities, districts, areas, pincodes and mechanic coverage.',
 'Booking & Assignment Rules':'Set booking windows, time slots, mechanic matching and OTP requirements.',
 'Employees & Roles':'Create employee accounts and grant only the permissions required for their work.',
 'Mechanics':'Review KYC, approve or suspend mechanics and manage skills and service areas.',
 'Payments & Wallets':'Review company and mechanic ledgers, payment methods and reconciliation.',
 'Security Deposits':'Track the refundable ₹2,000 mechanic deposit separately from earnings.',
 'Payouts & Refunds':'Review payout requests, refund cases and settlement status.',
 'Commission Rules':'Company and mechanic shares must total exactly 100%. Effective dates and history belong in the backend.',
 'Audit Logs & Versions':'Track who changed settings, what changed and when. Restore a previous saved configuration.'
}
export default function OwnerDashboard({onClose}:{onClose:()=>void}) {
 const [tab,setTab]=useState('Overview')
 const [config,setConfig]=useState<Record<string,any>>(initialConfig)
 const [saved,setSaved]=useState<Record<string,any>>(initialConfig)
 const [search,setSearch]=useState('')
 const [notice,setNotice]=useState('PocketBase connection and Owner sign-in are required to load or save persistent settings.')
 const [preview,setPreview]=useState(false)
 const [rows,setRows]=useState(sampleRows)
 const [category,setCategory]=useState(serviceCatalog[0].name)
 const [managedCategories,setManagedCategories]=useState<Array<{id:string;name:string;categoryId:string;description?:string;isActive?:boolean;photo?:string}>>([])
 const [managedServices,setManagedServices]=useState<Array<{id:string;serviceId?:string;name:string;description?:string;price?:number;category?:string;file?:string;isActive?:boolean}>>([])
 const [newCategoryName,setNewCategoryName]=useState('')
 const [newCategoryDescription,setNewCategoryDescription]=useState('')
 const [newCategoryPhoto,setNewCategoryPhoto]=useState<File|null>(null)
 const [newServiceName,setNewServiceName]=useState('')
 const [newServiceDescription,setNewServiceDescription]=useState('')
 const [newServiceCategoryId,setNewServiceCategoryId]=useState('')
 const [newServicePrice,setNewServicePrice]=useState('')
 const [newServicePhoto,setNewServicePhoto]=useState<File|null>(null)
 const [catalogBusy,setCatalogBusy]=useState(false)
 const [priceDrafts,setPriceDrafts]=useState<Record<string,string>>({})
 const [activePriceOverrides,setActivePriceOverrides]=useState<Record<string,number>>({})
 const [priceHistory,setPriceHistory]=useState<Array<{id:string;service:string;oldPrice:number;newPrice:number;scope:string;actor:string;at:string;status:string}>>([])
 const [mechanicPriceProposals,setMechanicPriceProposals]=useState<Array<{id:string;mechanicId:string;category:string;service:string;amount:number;reason:string;status:'pending'|'approved'|'rejected';createdAt:string}>>([])
 const [overrideMechanicId,setOverrideMechanicId]=useState('ME2001')
 const [overrideCategory,setOverrideCategory]=useState(serviceCatalog[0].name)
 const [overrideService,setOverrideService]=useState(serviceCatalog[0].subcategories[0].name)
 const [overrideAmount,setOverrideAmount]=useState('')
 const [newItem,setNewItem]=useState('')
 const [showMobileNav,setShowMobileNav]=useState(false)
 const [settingsRevision,setSettingsRevision]=useState(0)
 const [backendLoading,setBackendLoading]=useState(true)
 const [financeSummary,setFinanceSummary]=useState<{companyBalancePaise:number;mechanicWallets:Array<{mechanicId:string;balancePaise:number}>}|null>(null)
 const [depositMechanicId,setDepositMechanicId]=useState('ME2001')
 const [depositAmount,setDepositAmount]=useState('')
 const [depositReason,setDepositReason]=useState('Security deposit collection')
 const [depositAction,setDepositAction]=useState<'deposit'|'refund'>('deposit')
 const [depositPreviewEntries,setDepositPreviewEntries]=useState<DepositEntry[]>([])
 const depositSummary=getDepositSummary(depositPreviewEntries,depositMechanicId)
 useEffect(()=>{let active=true;loadOwnerSettings().then(record=>{if(!active)return;if(record){setConfig({...initialConfig,...record.config});setSaved({...initialConfig,...record.config});setSettingsRevision(record.revision)}}).catch(error=>{if(active)setNotice(error instanceof Error?error.message:'Could not load Owner settings.')}).finally(()=>{if(active)setBackendLoading(false)});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadOwnerFinanceSummary().then(data=>{if(active)setFinanceSummary(data)}).catch(()=>{if(active)setFinanceSummary(null)});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadPendingMechanicPriceProposals().then(records=>{if(!active)return;setMechanicPriceProposals(records.map(p=>({id:p.id,mechanicId:p.mechanic||'',category:p.categoryId,service:p.serviceId,amount:p.amountPaise/100,reason:p.reason||'',status:'pending' as const,createdAt:p.created||''}))) }).catch(()=>{if(active)setNotice('Live mechanic price proposals are unavailable. Check PocketBase connection and collection rules.')});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadPriceAuditHistory().then(records=>{if(!active)return;setPriceHistory(records.map(record=>{let summary:Record<string,unknown>={};try{summary=JSON.parse(record.summary||'{}')}catch{};return{id:record.id,service:String(summary.serviceId||summary.categoryId||record.entityId||'Price change'),oldPrice:Number(summary.oldAmountPaise||0)/100,newPrice:Number(summary.newAmountPaise||summary.amountPaise||0)/100,scope:String(summary.mechanicId||'All mechanics · catalog'),actor:record.actor,at:record.created,status:record.action}}))}).catch(()=>{});return()=>{active=false}},[])
 useEffect(()=>{let active=true;try{const pb=requireOwnerSession();Promise.all([pb.collection('service_categories').getFullList({sort:'sortOrder,name'}),pb.collection('services').getFullList({sort:'name'})]).then(([cats,rows])=>{if(active){setManagedCategories(cats as any);setManagedServices(rows as any)}}).catch(error=>{if(active)setNotice(error instanceof Error?error.message:'Could not load PocketBase catalogue.')})}catch(error){setNotice(error instanceof Error?error.message:'Owner sign-in required to manage the catalogue.')}return()=>{active=false}},[])
 const groups=[...new Set(tabs.map(t=>t.group))]
 const service=serviceCatalog.find(s=>s.name===category)!
 const filteredServices=useMemo(()=>serviceCatalog.filter(s=>s.name.toLowerCase().includes(search.toLowerCase())),[search])
 const setField=(key:string,value:any)=>setConfig(c=>({...c,[key]:value}))
 const flash=(message:string)=>setNotice(message)
 const save=async()=>{if(Number(config.companyShare)+Number(config.mechanicShare)!==100){flash('Save blocked: company and mechanic commission must total exactly 100%.');return}const payload={...config};try{const record=await saveOwnerSettings(payload,settingsRevision);setSettingsRevision(record.revision);setSaved({...config});flash('Owner settings saved to PocketBase and audit entry created.')}catch(error){flash(error instanceof Error?error.message:'Unable to save Owner settings. No success was reported.')}}
 const restore=()=>{setConfig({...saved});flash('Restored the last in-session saved preview values.')}
 const addRow=()=>{if(!newItem.trim()){flash('Enter a name first.');return}setRows(r=>({...r,[tab]:[[newItem.trim(),'New record','Draft'],...(r[tab]||[])]}));setNewItem('');flash('Preview row added in this session only.')}
 const Field=({field}:{field:{key:string;label:string;type?:string}})=> <label className="owner-field">{field.label}{field.type==='checkbox'?<input type="checkbox" checked={!!config[field.key]} onChange={e=>setField(field.key,e.target.checked)}/>:<input type={field.type||'text'} value={config[field.key]??''} onChange={e=>setField(field.key,field.type==='number'?Number(e.target.value):e.target.value)}/>}</label>
 return <div className="owner-shell">
  <aside className={'owner-sidebar '+(showMobileNav?'owner-sidebar-open':'')}>
   <div className="owner-brand"><span>FK</span><b>FixKaro<small>OWNER CONTROL CENTER</small></b></div>
   <div className="owner-side-scroll">{groups.map(group=><div className="owner-nav-group" key={group}><small>{group}</small>{tabs.filter(t=>t.group===group).map(item=><button key={item.label} className={tab===item.label?'selected':''} onClick={()=>{setTab(item.label);setShowMobileNav(false)}}><item.icon size={16}/>{item.label}</button>)}</div>)}</div>
   <button className="owner-exit" onClick={onClose}><X size={16}/> Back to website</button>
  </aside>
  <main className="owner-main">
   <header className="owner-header"><button className="owner-menu" onClick={()=>setShowMobileNav(v=>!v)}><Menu/></button><div><span>FIXKARO / SUPER ADMIN</span><h1>{tab}</h1></div><div className="owner-header-right"><span className="owner-preview-pill">{backendLoading?'CONNECTING…':'OWNER CONTROL'}</span><button onClick={()=>setPreview(v=>!v)}><Eye size={16}/> Preview</button><div className="owner-avatar">O</div></div></header>
   <div className="owner-content">
    {notice&&<div className="owner-notice"><AlertTriangle size={16}/><span>{notice}</span><button onClick={()=>setNotice('')}><X size={15}/></button></div>}
    {tab==='Overview'&&<><div className="owner-hero"><div><span>YOUR HOME, OUR CARE</span><h2>Good day, Owner.</h2><p>Manage FixKaro operations, finances and customer experience from one place.</p></div><div className="owner-hero-mark">FK</div></div><div className="owner-metric-grid">{[['Total bookings','—','Live data connects with backend'],['Customers','—','Registered customer accounts'],['Mechanics','—','Approved service professionals'],['Employees','—','Team members'],['Gross revenue','₹—','Verified transactions only'],['Company commission','₹—','20% configured share']].map(([l,v,d])=><article key={l}><span>{l}</span><strong>{v}</strong><small>{d}</small></article>)}</div><div className="owner-grid-two"><section className="owner-card"><div className="owner-card-head"><h3>Quick management</h3><span>SHORTCUTS</span></div><div className="owner-shortcuts">{['Services & Categories','Mechanics','Employees & Roles','Theme & Colors','Commission Rules','Reports & Analytics'].map(x=><button key={x} onClick={()=>setTab(x)}><SlidersHorizontal size={16}/>{x}<b>→</b></button>)}</div></section><section className="owner-card"><div className="owner-card-head"><h3>Business configuration</h3><span>CURRENT PREVIEW</span></div><div className="owner-kv"><span>Brand</span><b>{config.brandName}</b></div><div className="owner-kv"><span>Company / mechanic</span><b>{config.companyShare}% / {config.mechanicShare}%</b></div><div className="owner-kv"><span>Refundable mechanic deposit</span><b>₹{Number(config.securityDeposit).toLocaleString('en-IN')}</b></div><div className="owner-kv"><span>Launch location</span><b>{config.defaultCity}, {config.defaultCountry}</b></div></section></div></>}
    {tab==='Policy Management'&&<OwnerPolicyManager onNotice={flash}/>}
    {tab==='Services & Categories'&&<div className="owner-card">
 <div className="owner-card-head"><div><h3>Service & Category Manager</h3><p>Add and publish categories and services with their own photos. Records are stored in PocketBase.</p></div><span>{managedCategories.length} CATEGORIES · {managedServices.length} SERVICES</span></div>
 <h4>Add category</h4><div className="owner-fields">
 <label className="owner-field">Category name<input value={newCategoryName} onChange={e=>setNewCategoryName(e.target.value)} placeholder="e.g. AC Repair & Service"/></label>
 <label className="owner-field">Description<input value={newCategoryDescription} onChange={e=>setNewCategoryDescription(e.target.value)} placeholder="Category description"/></label>
 <label className="owner-field">Category photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setNewCategoryPhoto(e.target.files?.[0]||null)}/></label></div>
 <div className="owner-actions"><button className="primary" disabled={catalogBusy} onClick={async()=>{const name=newCategoryName.trim();if(!name||!newCategoryPhoto){flash('Category name aur photo select karein.');return}setCatalogBusy(true);try{const pb=requireOwnerSession();const categoryId=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(managedCategories.some(x=>x.categoryId===categoryId))throw new Error('Category already exists.');const row=await pb.collection('service_categories').create({categoryId,name,description:newCategoryDescription.trim(),sortOrder:managedCategories.length+1,isActive:true,photo:newCategoryPhoto});setManagedCategories(a=>[...a,row as any]);setNewCategoryName('');setNewCategoryDescription('');setNewCategoryPhoto(null);flash('Category and photo saved to PocketBase.')}catch(e){flash(e instanceof Error?e.message:'Category save failed.')}finally{setCatalogBusy(false)}}}><Plus size={15}/> Save category</button></div>
 <div className="owner-category-list">{managedCategories.map(x=><div className="owner-sub-row" key={x.id}><span>{x.name}</span><label className="owner-price-edit">Replace photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const pb=requireOwnerSession();const row=await pb.collection('service_categories').update(x.id,{photo:file});setManagedCategories(a=>a.map(v=>v.id===x.id?row as any:v));flash('Category photo updated.')}catch(err){flash(err instanceof Error?err.message:'Photo update failed.')}finally{e.currentTarget.value=''}}}/></label><button onClick={async()=>{try{const pb=requireOwnerSession();const row=await pb.collection('service_categories').update(x.id,{isActive:x.isActive===false});setManagedCategories(a=>a.map(v=>v.id===x.id?row as any:v));flash('Category visibility updated.')}catch(err){flash(err instanceof Error?err.message:'Update failed.')}}}>{x.isActive===false?'Publish':'Hide'}</button></div>)}</div>
 <h4 style={{marginTop:24}}>Add service</h4><div className="owner-fields">
 <label className="owner-field">Category<select value={newServiceCategoryId} onChange={e=>setNewServiceCategoryId(e.target.value)}><option value="">Select category</option>{managedCategories.filter(x=>x.isActive!==false).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label className="owner-field">Service name<input value={newServiceName} onChange={e=>setNewServiceName(e.target.value)} placeholder="e.g. AC General Service"/></label>
 <label className="owner-field">Description<input value={newServiceDescription} onChange={e=>setNewServiceDescription(e.target.value)} placeholder="What is included?"/></label>
 <label className="owner-field">Starting price (₹)<input type="number" min="1" value={newServicePrice} onChange={e=>setNewServicePrice(e.target.value)} placeholder="499"/></label>
 <label className="owner-field">Service photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setNewServicePhoto(e.target.files?.[0]||null)}/></label></div>
 <div className="owner-actions"><button className="primary" disabled={catalogBusy} onClick={async()=>{const name=newServiceName.trim(),price=Number(newServicePrice);if(!newServiceCategoryId||!name||!newServiceDescription.trim()||!Number.isSafeInteger(price)||price<=0||!newServicePhoto){flash('Category, name, description, valid price aur photo required hain.');return}if(managedServices.some(x=>x.name.toLowerCase()===name.toLowerCase())){flash('Service already exists.');return}setCatalogBusy(true);try{const pb=requireOwnerSession();const serviceId=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');const row=await pb.collection('services').create({serviceId,name,description:newServiceDescription.trim(),category:newServiceCategoryId,price,isActive:true,file:newServicePhoto});setManagedServices(a=>[...a,row as any]);setNewServiceName('');setNewServiceDescription('');setNewServicePrice('');setNewServicePhoto(null);flash('Service, price and photo saved to PocketBase.')}catch(e){flash(e instanceof Error?e.message:'Service save failed. Check PocketBase fields and Owner permissions.')}finally{setCatalogBusy(false)}}}><Plus size={15}/> Save service</button></div>
 <h4 style={{marginTop:24}}>Saved services · {managedServices.length}</h4>{managedServices.map(x=><div className="owner-sub-row" key={x.id}><span style={{flex:1}}><b>{x.name}</b><small style={{display:'block'}}>₹{x.price??'—'} · {x.isActive===false?'Hidden':'Active'}</small></span>{x.file&&<img src={requireOwnerSession().files.getURL(x,x.file)} alt={x.name} style={{width:60,height:48,objectFit:'cover',borderRadius:6}}/>}<label className="owner-price-edit">Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const pb=requireOwnerSession();const row=await pb.collection('services').update(x.id,{file});setManagedServices(a=>a.map(v=>v.id===x.id?row as any:v));flash('Service photo updated.')}catch(err){flash(err instanceof Error?err.message:'Photo update failed.')}finally{e.currentTarget.value=''}}}/></label><button onClick={async()=>{try{const pb=requireOwnerSession();const row=await pb.collection('services').update(x.id,{isActive:x.isActive===false});setManagedServices(a=>a.map(v=>v.id===x.id?row as any:v));flash('Service visibility updated.')}catch(err){flash(err instanceof Error?err.message:'Update failed.')}}}>{x.isActive===false?'Publish':'Hide'}</button></div>)}
 </div>}
    {['Banners & Photos','Homepage Builder','Offers & Referrals','Cancellations & Disputes','Reports & Analytics','Mechanics'].includes(tab)&&<OwnerCustomizationPanel tab={tab} onNotice={flash}/>}
    {fieldSets[tab]&&<div className="owner-card owner-settings-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Configure this part of your FixKaro marketplace.'}</p></div><span>CONFIGURATION</span></div>{tab==='Commission Rules'&&<div className="owner-validation"><Percent size={17}/> Combined commission: {Number(config.companyShare)+Number(config.mechanicShare)}% {Number(config.companyShare)+Number(config.mechanicShare)===100?'— valid':'— must equal 100%'}</div>}<div className="owner-fields">{fieldSets[tab].map(field=><Field key={field.key} field={field}/>)}</div>
 {tab==='Pricing & Taxes'&&<div className="owner-pricing-admin">
  <div className="owner-validation"><ShieldCheck size={17}/> Owner controls catalog prices. A changed price replaces the previous active preview price for future bookings. Confirmed booking prices stay frozen.</div>
  <h4>Mechanic price proposals</h4><p className="owner-muted">Review requested prices. Only Owner-approved prices may become applicable. Live proposals load from PocketBase. Approvals and rejections are processed by the trusted server.</p>
  {mechanicPriceProposals.map(p=><div className="owner-proposal" key={p.id}><div><b>{p.service}</b><small>{p.category} · {p.mechanicId} · {p.createdAt}</small><p>{p.reason}</p></div><strong>₹{p.amount.toLocaleString('en-IN')}</strong><span className={'owner-status '+p.status}>{p.status}</span>{p.status==='pending'&&<div className="owner-proposal-actions"><button onClick={async()=>{try{await approveMechanicPriceProposal(p.id);setMechanicPriceProposals(a=>a.map(x=>x.id===p.id?{...x,status:'approved'}:x));const k=p.category+'::'+p.service+'::'+p.mechanicId;setActivePriceOverrides(a=>({...a,[k]:p.amount}));setPriceHistory(h=>[{id:'PRICE-'+Date.now(),service:p.service,oldPrice:0,newPrice:p.amount,scope:p.mechanicId,actor:'Owner',at:new Date().toLocaleString('en-IN'),status:'Approved · saved'},...h]);flash('Mechanic proposal approved and saved.')}catch(error){flash(error instanceof Error?error.message:'Approval failed.')}}}>Approve</button><button onClick={async()=>{try{await rejectMechanicPriceProposal(p.id,'Rejected by Owner');setMechanicPriceProposals(a=>a.map(x=>x.id===p.id?{...x,status:'rejected'}:x));flash('Proposal rejected and recorded.')}catch(error){flash(error instanceof Error?error.message:'Rejection failed.')}}}>Reject</button></div>}</div>)}
  <h4>Set a mechanic-specific price</h4><div className="owner-fields">
   <label className="owner-field">Mechanic ID<input value={overrideMechanicId} onChange={e=>setOverrideMechanicId(e.target.value)}/></label>
   <label className="owner-field">Category<select value={overrideCategory} onChange={e=>{setOverrideCategory(e.target.value);setOverrideService(serviceCatalog.find(x=>x.name===e.target.value)?.subcategories[0]?.name||'')}}>{serviceCatalog.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
   <label className="owner-field">Service / subcategory<select value={overrideService} onChange={e=>setOverrideService(e.target.value)}>{(serviceCatalog.find(c=>c.name===overrideCategory)?.subcategories||[]).map(s=><option key={s.name}>{s.name}</option>)}</select></label>
   <label className="owner-field">Approved price (₹)<input type="number" min="1" value={overrideAmount} onChange={e=>setOverrideAmount(e.target.value)} placeholder="Enter price"/></label>
  </div><div className="owner-actions"><button className="primary" onClick={async()=>{const amount=Number(overrideAmount);if(!overrideMechanicId.trim()||!Number.isSafeInteger(amount)||amount<=0){flash('Enter a mechanic ID and a valid whole-rupee price.');return}try{await changeOwnerPrice({categoryId:overrideCategory,serviceId:overrideService,amountPaise:amount*100,mechanicId:overrideMechanicId.trim()});const k=overrideCategory+'::'+overrideService+'::'+overrideMechanicId.trim();setActivePriceOverrides(a=>({...a,[k]:amount}));setPriceHistory(h=>[{id:'PRICE-'+Date.now(),service:overrideService,oldPrice:activePriceOverrides[k]||0,newPrice:amount,scope:overrideMechanicId.trim(),actor:'Owner',at:new Date().toLocaleString('en-IN'),status:'Approved · saved'},...h]);setOverrideAmount('');flash('Mechanic-specific approved price saved.')}catch(error){flash(error instanceof Error?error.message:'Price override was not saved.')}}}><Save size={15}/> Apply mechanic price</button></div>
  <h4>Internal price history</h4><div className="owner-table-wrap"><table className="owner-table"><thead><tr><th>Service</th><th>Old</th><th>New</th><th>Scope</th><th>Changed by</th><th>Time</th><th>Status</th></tr></thead><tbody>{priceHistory.map(h=><tr key={h.id}><td>{h.service}</td><td>₹{h.oldPrice}</td><td>₹{h.newPrice}</td><td>{h.scope}</td><td>{h.actor}</td><td>{h.at}</td><td>{h.status}</td></tr>)}</tbody></table></div>
 </div>}{tab==='Commission Rules'&&<p className="owner-muted">Commission updates must have an effective date, audit record and immutable historical ledger. No past transactions should be recalculated.</p>}{tab==='Branding & Logo'&&<div className="owner-upload"><Upload/><b>Upload logo / favicon</b><small>Image upload UI preview. Storage endpoint not connected yet.</small><input type="file" accept="image/*" onChange={()=>flash('File selection is local only; secure media upload is not connected.')}/></div>}{tab==='Branding & Logo'&&<OwnerCustomizationPanel tab="Branding & Logo" onNotice={flash}/>}{tab==='Theme & Colors'&&<div className="owner-theme-preview" style={{background:config.background,color:config.text}}><b>{config.brandName}</b><span>{config.tagline}</span><button style={{background:config.primary,color:config.secondary}}>Sample action</button></div>}{tab==='Booking & Assignment Rules'&&<div className="owner-validation"><ShieldCheck size={17}/> Two separate server-verified OTP checkpoints are required: arrival and work completion.</div>}<div className="owner-actions"><button onClick={()=>setConfig({...saved})}>Cancel</button><button onClick={()=>setPreview(true)}><Eye size={15}/> Preview</button><button className="primary" onClick={save}><Save size={15}/> Save settings</button><button onClick={restore}><RotateCcw size={15}/> Restore previous</button></div></div>}
    {tab==='Security Deposits'&&<div className="owner-card"><div className="owner-card-head"><div><h3>Mechanic security deposit manager</h3><p>Refundable ₹2,000 deposit. Kept completely separate from commission, earnings and payouts.</p></div><span>PREVIEW ONLY</span></div><div className="owner-fields"><label className="owner-field">Mechanic ID<input value={depositMechanicId} onChange={e=>setDepositMechanicId(e.target.value)} placeholder="Mechanic record ID"/></label><label className="owner-field">Action<select value={depositAction} onChange={e=>setDepositAction(e.target.value as 'deposit'|'refund')}><option value="deposit">Record deposit</option><option value="refund">Record refund</option></select></label><label className="owner-field">Amount (₹)<input type="number" min="1" step="0.01" value={depositAmount} onChange={e=>setDepositAmount(e.target.value)} placeholder="Enter amount"/></label><label className="owner-field">Reason<input value={depositReason} onChange={e=>setDepositReason(e.target.value)}/></label></div><div className="owner-metric-grid"><article><span>Required</span><strong>{formatINR(REQUIRED_MECHANIC_DEPOSIT_PAISE)}</strong><small>Per mechanic</small></article><article><span>Collected in this preview</span><strong>{formatINR(depositSummary.paid)}</strong><small>Not a real payment</small></article><article><span>Refundable balance</span><strong>{formatINR(depositSummary.balance)}</strong><small>{String(depositSummary.status).replace(/_/g,' ')}</small></article><article><span>Outstanding</span><strong>{formatINR(depositSummary.outstanding)}</strong><small>To reach ₹2,000 target</small></article></div><div className="owner-actions"><button className="primary" onClick={()=>{try{const amount=Math.round(Number(depositAmount)*100);if(!depositMechanicId.trim())throw new Error('Enter a mechanic ID.');if(depositAction==='deposit')validateDepositCollection(depositSummary.paid,amount);else validateDepositRefund(depositSummary.balance,amount);const entry:DepositEntry={id:'PREVIEW-'+Date.now(),mechanicId:depositMechanicId.trim(),type:depositAction,amount,reason:depositReason.trim()||'Owner recorded adjustment',createdAt:new Date().toISOString(),reference:'PREVIEW-REF-'+Date.now()};setDepositPreviewEntries(entries=>[...entries,entry]);setDepositAmount('');flash('Preview ledger entry added locally only. No payment or refund was processed.')}catch(error){flash(error instanceof Error?error.message:'Invalid deposit entry.')}}}>Add preview ledger entry</button><button onClick={()=>setDepositPreviewEntries([])}>Clear preview</button></div><p className="owner-muted">This interface validates amounts in the browser only. It does not collect money, issue refunds, save to PocketBase or verify payment. Live collection/refund must be performed by a trusted backend after provider verification.</p><div className="owner-table-wrap"><table className="owner-table"><thead><tr><th>Type</th><th>Amount</th><th>Reason</th><th>Reference</th></tr></thead><tbody>{depositPreviewEntries.filter(e=>e.mechanicId===depositMechanicId).map(e=><tr key={e.id}><td>{e.type}</td><td>{formatINR(e.amount)}</td><td>{e.reason}</td><td>{e.reference}</td></tr>)}</tbody></table></div></div>}{tab==='Bookings'&&<OwnerDispatchPanel/>}{tab==='Payments & Wallets'&&<div className="owner-card"><div className="owner-card-head"><div><h3>Verified finance wallets</h3><p>Server ledger balances only. No sample transactions are shown as real.</p></div><span>{financeSummary?'LIVE LEDGER':'BACKEND REQUIRED'}</span></div><div className="owner-metric-grid"><article><span>FixKaro company wallet</span><strong>{financeSummary?formatINR(financeSummary.companyBalancePaise):'—'}</strong><small>20% commission ledger</small></article><article><span>Mechanic wallets</span><strong>{financeSummary?financeSummary.mechanicWallets.length:'—'}</strong><small>Separate 80% balances</small></article><article><span>Total mechanic balance</span><strong>{financeSummary?formatINR(financeSummary.mechanicWallets.reduce((sum,x)=>sum+x.balancePaise,0)):'—'}</strong><small>Ledger total, before payouts</small></article></div><button onClick={async()=>{try{const data=await loadOwnerFinanceSummary();setFinanceSummary(data);flash('Finance summary refreshed from PocketBase.')}catch(error){flash(error instanceof Error?error.message:'Finance summary unavailable.')}}}><RotateCcw size={15}/> Refresh ledger</button><p className="owner-muted">Cash commission remittance, payout transfers, refunds and gateway webhook reconciliation are separate workflows; this summary does not imply those funds have reached the bank.</p></div>}{columns[tab]&&!['Security Deposits','Bookings','Payments & Wallets','Mechanics','Offers & Referrals','Cancellations & Disputes'].includes(tab)&&<div className="owner-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Review and manage records.'}</p></div><span>DEMO PLACEHOLDERS</span></div><div className="owner-toolbar"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records"/></label><button onClick={addRow}><Plus size={16}/> Add record</button></div><div className="owner-table-wrap"><table className="owner-table"><thead><tr>{(columns[tab]||[]).map(c=><th key={c}>{c}</th>)}<th>Action</th></tr></thead><tbody>{(rows[tab]||[]).filter(row=>row.join(' ').toLowerCase().includes(search.toLowerCase())).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}<td><button onClick={()=>flash('Record details and write actions will be secured by backend permissions.')}><Eye size={14}/></button></td></tr>)}</tbody></table></div><p className="owner-muted">These are illustrative rows, not live customer, mechanic or financial records. Backend APIs and permission checks are not connected yet.</p></div>}
    {!fieldSets[tab]&&!columns[tab]&&!['Banners & Photos','Homepage Builder','Offers & Referrals','Cancellations & Disputes','Reports & Analytics','Mechanics','Policy Management'].includes(tab)&&tab!=='Overview'&&<div className="owner-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Manage this area of the FixKaro platform.'}</p></div><span>OWNER TOOL</span></div>{tab==='Notifications & Templates'&&<div className="owner-fields"><label className="owner-field">Template name<input placeholder="Booking confirmation"/></label><label className="owner-field">Message<textarea placeholder="Your FixKaro booking is confirmed…"/></label><label className="owner-field">Channel<select><option>In-app</option><option>Email</option><option>SMS</option><option>WhatsApp</option></select></label></div>}{tab==='Content & Pages'&&<div className="owner-fields"><label className="owner-field">Select page<select><option>About Us</option><option>Contact Us</option><option>FAQs</option><option>Privacy Policy</option><option>Terms & Conditions</option></select></label><label className="owner-field">Page content<textarea rows={7} placeholder="Write page content…"/></label></div>}{tab==='Support Center'&&<div className="owner-fields"><Field field={{key:'supportEmail',label:'Support email'}}/><Field field={{key:'supportPhone',label:'Support phone'}}/><label className="owner-field">Support hours<input placeholder="Mon–Sat, 9 AM–6 PM"/></label></div>}{tab==='Service Areas & Locations'&&<div className="owner-fields"><Field field={{key:'defaultCountry',label:'Country'}}/><Field field={{key:'defaultCity',label:'Initial launch city'}}/><label className="owner-field">State<input placeholder="Select state"/></label><label className="owner-field">District<input placeholder="Select district"/></label><label className="owner-field">Area / locality<input placeholder="Enter area"/></label><label className="owner-field">Pincode<input inputMode="numeric" placeholder="6-digit pincode"/></label></div>}{tab==='Employees & Roles'&&<div className="owner-validation"><ShieldCheck/> Owner-controlled role grants only. Employee roles are separated into bookings, support, mechanic management, finance, marketing and complaints.</div>}{tab==='Mechanics'&&<div className="owner-validation"><BadgeCheck/> KYC review, approval and suspension actions must be performed through authenticated backend endpoints.</div>}{tab==='Audit Logs & Versions'&&<div className="owner-validation"><ShieldCheck/> Every saved configuration version should retain actor, timestamp, before/after values and rollback reference.</div>}<div className="owner-actions"><button onClick={()=>flash('No changes saved.')}>Cancel</button><button onClick={()=>setPreview(true)}><Eye size={15}/> Preview</button><button className="primary" onClick={save}><Save size={15}/> Save</button></div></div>}
    <footer className="owner-footer">FixKaro Owner Control Center · Secure backend authorization and database persistence are required before live operation.</footer>
   </div>
  </main>
  {preview&&<div className="owner-preview-overlay"><div className="owner-preview-modal"><button className="owner-modal-close" onClick={()=>setPreview(false)}><X/></button><span>PREVIEW MODE</span><h2>{config.brandName}</h2><p>{config.tagline}</p><div style={{background:config.primary,color:config.secondary,padding:20,borderRadius:9}}>Primary color preview · {config.primary}</div><p className="owner-muted">This preview does not publish or persist changes.</p><button className="primary" onClick={()=>setPreview(false)}>Close preview</button></div></div>}
 </div>
}
