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
import { approveMechanicPriceProposal as approveServicePartnerPriceProposal, changeOwnerPrice, loadPendingMechanicPriceProposals as loadPendingServicePartnerPriceProposals, loadPriceAuditHistory, rejectMechanicPriceProposal as rejectServicePartnerPriceProposal } from './services/pricing'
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
 {label:'Service Partners',group:'BUSINESS',icon:Wrench},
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
 background:'#F7F8FA', text:'#242424', companyShare:20, servicePartnerShare:80,
 securityDeposit:2000, visitingCharge:99, taxRate:18, bookingWindow:30,
 cancellationHours:2, supportEmail:'support@fixkaro.store', supportPhone:'',
 currency:'INR (₹)', defaultCity:'Hyderabad', defaultCountry:'India',
 languages:'English, Hindi, Telugu', allowCash:true, allowOnline:true,
 requireServicePartnerApproval:true, requireArrivalOtp:true, requireCompletionOtp:true
}
const sampleRows:Record<string,string[][]> = {
 Bookings:[],
 Customers:[],
 'Service Partners':[],
 'Employees & Roles':[],
 'Payments & Wallets':[],
 'Security Deposits':[],
 'Payouts & Refunds':[],
 'Cancellations & Disputes':[],
 'Offers & Referrals':[],
 'Service Areas & Locations':[],
 'Audit Logs & Versions':[]
}
const columns:Record<string,string[]> = {
 Bookings:['Booking ID','Service','Customer','City','Schedule','Status'],
 Customers:['Customer ID','Name','Email','City','Account'],
 'Service Partners':['Service Partner ID','Name','Skills','Service area','Approval'],
 'Employees & Roles':['Employee ID','Name','Permissions','Status'],
 'Payments & Wallets':['Transaction','Booking','Amount','Method','Reconciliation'],
 'Security Deposits':['Service Partner','Name','Balance','Type','Ledger status'],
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
 'Commission Rules':[{key:'companyShare',label:'FixKaro company share (%)',type:'number'},{key:'servicePartnerShare',label:'Service Partner share (%)',type:'number'}],
 'Booking & Assignment Rules':[{key:'bookingWindow',label:'Advance booking window (days)',type:'number'},{key:'requireServicePartnerApproval',label:'Require Owner approval for Service Partners',type:'checkbox'},{key:'requireArrivalOtp',label:'Require arrival OTP before work',type:'checkbox'},{key:'requireCompletionOtp',label:'Require completion OTP',type:'checkbox'}],
 'Cancellations & Disputes':[{key:'cancellationHours',label:'Free cancellation cutoff (hours)',type:'number'}],
 'Support Center':[{key:'supportEmail',label:'Support email'},{key:'supportPhone',label:'Support phone'}],
 'Languages':[{key:'languages',label:'Enabled languages (comma separated)'}],
 'Application Settings':[{key:'currency',label:'Display currency'},{key:'defaultCountry',label:'Default country'},{key:'defaultCity',label:'Default launch city'}]
}
const moduleCopy:Record<string,string> = {
 'Homepage Builder':'Manage customer homepage sections, visibility and display order.',
 'Banners & Photos':'Upload and manage homepage banners, service photography and promotional media.',
 'Content & Pages':'Edit About Us, Contact Us, FAQs, Privacy Policy and Terms & Conditions.',
 'Notifications & Templates':'Manage customer and Service Partner email, SMS and in-app notification templates.',
 'Reports & Analytics':'Business reporting widgets, booking trends, revenue and Service Partner performance.',
 'Service Areas & Locations':'Configure states, cities, districts, areas, pincodes and Service Partner coverage.',
 'Booking & Assignment Rules':'Set booking windows, time slots, Service Partner matching and OTP requirements.',
 'Employees & Roles':'Create employee accounts and grant only the permissions required for their work.',
 'Service Partners':'Review KYC, approve or suspend Service Partners and manage skills and service areas.',
 'Payments & Wallets':'Review company and Service Partner ledgers, payment methods and reconciliation.',
 'Security Deposits':'Track the refundable ₹2,000 Service Partner deposit separately from earnings.',
 'Payouts & Refunds':'Review payout requests, refund cases and settlement status.',
 'Commission Rules':'Company and Service Partner shares must total exactly 100%. Effective dates and history belong in the backend.',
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
 const [priceDrafts,setPriceDrafts]=useState<Record<string,string>>({})
 const [activePriceOverrides,setActivePriceOverrides]=useState<Record<string,number>>({})
 const [priceHistory,setPriceHistory]=useState<Array<{id:string;service:string;oldPrice:number;newPrice:number;scope:string;actor:string;at:string;status:string}>>([])
 const [servicePartnerPriceProposals,setServicePartnerPriceProposals]=useState<Array<{id:string;servicePartnerId:string;category:string;service:string;amount:number;reason:string;status:'pending'|'approved'|'rejected';createdAt:string}>>([])
 const [overrideServicePartnerId,setOverrideServicePartnerId]=useState('')
 const [overrideCategory,setOverrideCategory]=useState(serviceCatalog[0].name)
 const [overrideService,setOverrideService]=useState(serviceCatalog[0].subcategories[0].name)
 const [overrideAmount,setOverrideAmount]=useState('')
 const [newItem,setNewItem]=useState('')
 const [showMobileNav,setShowMobileNav]=useState(false)
 const [settingsRevision,setSettingsRevision]=useState(0)
 const [backendLoading,setBackendLoading]=useState(true)
 const [financeSummary,setFinanceSummary]=useState<{companyBalancePaise:number;servicePartnerWallets:Array<{servicePartnerId:string;balancePaise:number}>}|null>(null)
 const [depositServicePartnerId,setDepositServicePartnerId]=useState('ME2001')
 const [depositAmount,setDepositAmount]=useState('')
 const [depositReason,setDepositReason]=useState('Security deposit collection')
 const [depositAction,setDepositAction]=useState<'deposit'|'refund'>('deposit')
 const [depositPreviewEntries,setDepositPreviewEntries]=useState<DepositEntry[]>([])
 const depositSummary=getDepositSummary(depositPreviewEntries,depositServicePartnerId)
 useEffect(()=>{let active=true;loadOwnerSettings().then(record=>{if(!active)return;if(record){setConfig({...initialConfig,...record.config});setSaved({...initialConfig,...record.config});setSettingsRevision(record.revision)}}).catch(error=>{if(active)setNotice(error instanceof Error?error.message:'Could not load Owner settings.')}).finally(()=>{if(active)setBackendLoading(false)});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadOwnerFinanceSummary().then(data=>{if(active)setFinanceSummary(data)}).catch(()=>{if(active)setFinanceSummary(null)});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadPendingServicePartnerPriceProposals().then(records=>{if(!active)return;setServicePartnerPriceProposals(records.map(p=>({id:p.id,servicePartnerId:p.mechanic||'',category:p.categoryId,service:p.serviceId,amount:p.amountPaise/100,reason:p.reason||'',status:'pending' as const,createdAt:p.created||''}))) }).catch(()=>{if(active)setNotice('Live Service Partner price proposals are unavailable. Check PocketBase connection and collection rules.')});return()=>{active=false}},[])
 useEffect(()=>{let active=true;loadPriceAuditHistory().then(records=>{if(!active)return;setPriceHistory(records.map(record=>{let summary:Record<string,unknown>={};try{summary=JSON.parse(record.summary||'{}')}catch{};return{id:record.id,service:String(summary.serviceId||summary.categoryId||record.entityId||'Price change'),oldPrice:Number(summary.oldAmountPaise||0)/100,newPrice:Number(summary.newAmountPaise||summary.amountPaise||0)/100,scope:String(summary.servicePartnerId||'All Service Partners · catalog'),actor:record.actor,at:record.created,status:record.action}}))}).catch(()=>{});return()=>{active=false}},[])
 const groups=[...new Set(tabs.map(t=>t.group))]
 const service=serviceCatalog.find(s=>s.name===category)!
 const filteredServices=useMemo(()=>serviceCatalog.filter(s=>s.name.toLowerCase().includes(search.toLowerCase())),[search])
 const setField=(key:string,value:any)=>setConfig(c=>({...c,[key]:value}))
 const flash=(message:string)=>setNotice(message)
 const save=async()=>{if(Number(config.companyShare)+Number(config.servicePartnerShare)!==100){flash('Save blocked: company and Service Partner commission must total exactly 100%.');return}const payload={...config};try{const record=await saveOwnerSettings(payload,settingsRevision);setSettingsRevision(record.revision);setSaved({...config});flash('Owner settings saved to PocketBase and audit entry created.')}catch(error){flash(error instanceof Error?error.message:'Unable to save Owner settings. No success was reported.')}}
 const restore=()=>{setConfig({...saved});flash('Restored the last in-session saved preview values.')}
 const addRow=()=>{if(!newItem.trim()){flash('Enter a name first.');return}setNewItem('');flash('Record creation is disabled until a verified Owner-only backend endpoint is connected.')}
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
    {tab==='Overview'&&<><div className="owner-hero"><div><span>YOUR HOME, OUR CARE</span><h2>Good day, Owner.</h2><p>Manage FixKaro operations, finances and customer experience from one place.</p></div><div className="owner-hero-mark">FK</div></div><div className="owner-metric-grid">{[['Total bookings','—','Live data connects with backend'],['Customers','—','Registered customer accounts'],['Service Partners','—','Approved service professionals'],['Employees','—','Team members'],['Gross revenue','₹—','Verified transactions only'],['Company commission','₹—','20% configured share']].map(([l,v,d])=><article key={l}><span>{l}</span><strong>{v}</strong><small>{d}</small></article>)}</div><div className="owner-grid-two"><section className="owner-card"><div className="owner-card-head"><h3>Quick management</h3><span>SHORTCUTS</span></div><div className="owner-shortcuts">{['Services & Categories','Service Partners','Employees & Roles','Theme & Colors','Commission Rules','Reports & Analytics'].map(x=><button key={x} onClick={()=>setTab(x)}><SlidersHorizontal size={16}/>{x}<b>→</b></button>)}</div></section><section className="owner-card"><div className="owner-card-head"><h3>Business configuration</h3><span>CURRENT PREVIEW</span></div><div className="owner-kv"><span>Brand</span><b>{config.brandName}</b></div><div className="owner-kv"><span>Company / Service Partner</span><b>{config.companyShare}% / {config.servicePartnerShare}%</b></div><div className="owner-kv"><span>Refundable Service Partner deposit</span><b>₹{Number(config.securityDeposit).toLocaleString('en-IN')}</b></div><div className="owner-kv"><span>Launch location</span><b>{config.defaultCity}, {config.defaultCountry}</b></div></section></div></>}
    {tab==='Policy Management'&&<OwnerPolicyManager onNotice={flash}/>}
    {tab==='Services & Categories'&&<div className="owner-card"><div className="owner-card-head"><div><h3>Service catalog manager</h3><p>Manage main categories, subcategories and starting prices.</p></div><span>{serviceCatalog.length} MAIN CATEGORIES</span></div><div className="owner-toolbar"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search categories"/></label><button onClick={()=>flash('Adding categories requires the persistent backend API; not saved in this preview.')}><Plus size={16}/> Add category</button></div><div className="owner-catalog-layout"><div className="owner-category-list">{filteredServices.map(s=><button className={category===s.name?'active':''} key={s.name} onClick={()=>setCategory(s.name)}>{s.name}<span>{s.subcategories.length}</span></button>)}</div><div className="owner-subcategory"><h4>{service.name}</h4><p>Starting price: ₹{service.startingPrice}</p>{service.subcategories.map(s=>{const key=category+'::'+s.name;const value=priceDrafts[key]??String(s.startingPrice);return <div className="owner-sub-row" key={s.name}><span>{s.name}</span><label className="owner-price-edit"><span>₹</span><input aria-label={'Starting price for '+s.name} type="number" min="1" step="1" value={value} onChange={e=>setPriceDrafts(d=>({...d,[key]:e.target.value}))}/></label><button onClick={async()=>{const amount=Number(value);if(!Number.isSafeInteger(amount)||amount<=0){flash('Enter a valid whole-rupee price greater than zero.');return}try{await changeOwnerPrice({categoryId:category,serviceId:s.name,amountPaise:amount*100});setActivePriceOverrides(p=>({...p,[key]:amount}));setPriceHistory(h=>[{id:'PRICE-'+Date.now(),service:s.name,oldPrice:Number(s.startingPrice),newPrice:amount,scope:'All Service Partners · catalog',actor:'Owner',at:new Date().toLocaleString('en-IN'),status:'Approved · saved'},...h]);flash('Approved catalog price saved. It is now active for future customer price lookups.')}catch(error){flash(error instanceof Error?error.message:'Price was not saved.')}}}><Save size={14}/></button></div>})}<div className="owner-inline-add"><input value={newItem} onChange={e=>setNewItem(e.target.value)} placeholder="New subcategory name"/><button onClick={()=>flash('Subcategory creation requires backend persistence; this preview does not save it.')}><Plus size={15}/> Add</button></div></div></div></div>}
    {['Banners & Photos','Homepage Builder','Offers & Referrals','Cancellations & Disputes','Reports & Analytics','Service Partners'].includes(tab)&&<OwnerCustomizationPanel tab={tab} onNotice={flash}/>}
    {fieldSets[tab]&&<div className="owner-card owner-settings-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Configure this part of your FixKaro marketplace.'}</p></div><span>CONFIGURATION</span></div>{tab==='Commission Rules'&&<div className="owner-validation"><Percent size={17}/> Combined commission: {Number(config.companyShare)+Number(config.servicePartnerShare)}% {Number(config.companyShare)+Number(config.servicePartnerShare)===100?'— valid':'— must equal 100%'}</div>}<div className="owner-fields">{fieldSets[tab].map(field=><Field key={field.key} field={field}/>)}</div>
 {tab==='Pricing & Taxes'&&<div className="owner-pricing-admin">
  <div className="owner-validation"><ShieldCheck size={17}/> Owner controls catalog prices. A changed price replaces the previous active preview price for future bookings. Confirmed booking prices stay frozen.</div>
  <h4>Service Partner price proposals</h4><p className="owner-muted">Review requested prices. Only Owner-approved prices may become applicable. Live proposals load from PocketBase. Approvals and rejections are processed by the trusted server.</p>
  {servicePartnerPriceProposals.map(p=><div className="owner-proposal" key={p.id}><div><b>{p.service}</b><small>{p.category} · {p.servicePartnerId} · {p.createdAt}</small><p>{p.reason}</p></div><strong>₹{p.amount.toLocaleString('en-IN')}</strong><span className={'owner-status '+p.status}>{p.status}</span>{p.status==='pending'&&<div className="owner-proposal-actions"><button onClick={async()=>{try{await approveServicePartnerPriceProposal(p.id);setServicePartnerPriceProposals(a=>a.map(x=>x.id===p.id?{...x,status:'approved'}:x));const k=p.category+'::'+p.service+'::'+p.servicePartnerId;setActivePriceOverrides(a=>({...a,[k]:p.amount}));setPriceHistory(h=>[{id:'PRICE-'+Date.now(),service:p.service,oldPrice:0,newPrice:p.amount,scope:p.servicePartnerId,actor:'Owner',at:new Date().toLocaleString('en-IN'),status:'Approved · saved'},...h]);flash('Service Partner proposal approved and saved.')}catch(error){flash(error instanceof Error?error.message:'Approval failed.')}}}>Approve</button><button onClick={async()=>{try{await rejectServicePartnerPriceProposal(p.id,'Rejected by Owner');setServicePartnerPriceProposals(a=>a.map(x=>x.id===p.id?{...x,status:'rejected'}:x));flash('Proposal rejected and recorded.')}catch(error){flash(error instanceof Error?error.message:'Rejection failed.')}}}>Reject</button></div>}</div>)}
  <h4>Set a Service Partner-specific price</h4><div className="owner-fields">
   <label className="owner-field">Service Partner ID<input value={overrideServicePartnerId} onChange={e=>setOverrideServicePartnerId(e.target.value)}/></label>
   <label className="owner-field">Category<select value={overrideCategory} onChange={e=>{setOverrideCategory(e.target.value);setOverrideService(serviceCatalog.find(x=>x.name===e.target.value)?.subcategories[0]?.name||'')}}>{serviceCatalog.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
   <label className="owner-field">Service / subcategory<select value={overrideService} onChange={e=>setOverrideService(e.target.value)}>{(serviceCatalog.find(c=>c.name===overrideCategory)?.subcategories||[]).map(s=><option key={s.name}>{s.name}</option>)}</select></label>
   <label className="owner-field">Approved price (₹)<input type="number" min="1" value={overrideAmount} onChange={e=>setOverrideAmount(e.target.value)} placeholder="Enter price"/></label>
  </div><div className="owner-actions"><button className="primary" onClick={async()=>{const amount=Number(overrideAmount);if(!overrideServicePartnerId.trim()||!Number.isSafeInteger(amount)||amount<=0){flash('Enter a Service Partner ID and a valid whole-rupee price.');return}try{await changeOwnerPrice({categoryId:overrideCategory,serviceId:overrideService,amountPaise:amount*100,servicePartnerId:overrideServicePartnerId.trim()});const k=overrideCategory+'::'+overrideService+'::'+overrideServicePartnerId.trim();setActivePriceOverrides(a=>({...a,[k]:amount}));setPriceHistory(h=>[{id:'PRICE-'+Date.now(),service:overrideService,oldPrice:activePriceOverrides[k]||0,newPrice:amount,scope:overrideServicePartnerId.trim(),actor:'Owner',at:new Date().toLocaleString('en-IN'),status:'Approved · saved'},...h]);setOverrideAmount('');flash('Service Partner-specific approved price saved.')}catch(error){flash(error instanceof Error?error.message:'Price override was not saved.')}}}><Save size={15}/> Apply Service Partner price</button></div>
  <h4>Internal price history</h4><div className="owner-table-wrap"><table className="owner-table"><thead><tr><th>Service</th><th>Old</th><th>New</th><th>Scope</th><th>Changed by</th><th>Time</th><th>Status</th></tr></thead><tbody>{priceHistory.map(h=><tr key={h.id}><td>{h.service}</td><td>₹{h.oldPrice}</td><td>₹{h.newPrice}</td><td>{h.scope}</td><td>{h.actor}</td><td>{h.at}</td><td>{h.status}</td></tr>)}</tbody></table></div>
 </div>}{tab==='Commission Rules'&&<p className="owner-muted">Commission updates must have an effective date, audit record and immutable historical ledger. No past transactions should be recalculated.</p>}{tab==='Branding & Logo'&&<div className="owner-upload"><Upload/><b>Upload logo / favicon</b><small>Image upload UI preview. Storage endpoint not connected yet.</small><input type="file" accept="image/*" onChange={()=>flash('File selection is local only; secure media upload is not connected.')}/></div>}{tab==='Branding & Logo'&&<OwnerCustomizationPanel tab="Branding & Logo" onNotice={flash}/>}{tab==='Theme & Colors'&&<div className="owner-theme-preview" style={{background:config.background,color:config.text}}><b>{config.brandName}</b><span>{config.tagline}</span><button style={{background:config.primary,color:config.secondary}}>Sample action</button></div>}{tab==='Booking & Assignment Rules'&&<div className="owner-validation"><ShieldCheck size={17}/> Two separate server-verified OTP checkpoints are required: arrival and work completion.</div>}<div className="owner-actions"><button onClick={()=>setConfig({...saved})}>Cancel</button><button onClick={()=>setPreview(true)}><Eye size={15}/> Preview</button><button className="primary" onClick={save}><Save size={15}/> Save settings</button><button onClick={restore}><RotateCcw size={15}/> Restore previous</button></div></div>}
    {tab==='Security Deposits'&&<div className="owner-card"><div className="owner-card-head"><div><h3>Service Partner security deposit manager</h3><p>Refundable ₹2,000 deposit. Kept completely separate from commission, earnings and payouts.</p></div><span>PREVIEW ONLY</span></div><div className="owner-fields"><label className="owner-field">Service Partner ID<input value={depositServicePartnerId} onChange={e=>setDepositServicePartnerId(e.target.value)} placeholder="Service Partner record ID"/></label><label className="owner-field">Action<select value={depositAction} onChange={e=>setDepositAction(e.target.value as 'deposit'|'refund')}><option value="deposit">Record deposit</option><option value="refund">Record refund</option></select></label><label className="owner-field">Amount (₹)<input type="number" min="1" step="0.01" value={depositAmount} onChange={e=>setDepositAmount(e.target.value)} placeholder="Enter amount"/></label><label className="owner-field">Reason<input value={depositReason} onChange={e=>setDepositReason(e.target.value)}/></label></div><div className="owner-metric-grid"><article><span>Required</span><strong>{formatINR(REQUIRED_MECHANIC_DEPOSIT_PAISE)}</strong><small>Per Service Partner</small></article><article><span>Collected in this preview</span><strong>{formatINR(depositSummary.paid)}</strong><small>Not a real payment</small></article><article><span>Refundable balance</span><strong>{formatINR(depositSummary.balance)}</strong><small>{String(depositSummary.status).replace(/_/g,' ')}</small></article><article><span>Outstanding</span><strong>{formatINR(depositSummary.outstanding)}</strong><small>To reach ₹2,000 target</small></article></div><div className="owner-actions"><button className="primary" onClick={()=>{try{const amount=Math.round(Number(depositAmount)*100);if(!depositServicePartnerId.trim())throw new Error('Enter a Service Partner ID.');if(depositAction==='deposit')validateDepositCollection(depositSummary.paid,amount);else validateDepositRefund(depositSummary.balance,amount);const entry:DepositEntry={id:'PREVIEW-'+Date.now(),servicePartnerId:depositServicePartnerId.trim(),type:depositAction,amount,reason:depositReason.trim()||'Owner recorded adjustment',createdAt:new Date().toISOString(),reference:'PREVIEW-REF-'+Date.now()};setDepositPreviewEntries(entries=>[...entries,entry]);setDepositAmount('');flash('Preview ledger entry added locally only. No payment or refund was processed.')}catch(error){flash(error instanceof Error?error.message:'Invalid deposit entry.')}}}>Add preview ledger entry</button><button onClick={()=>setDepositPreviewEntries([])}>Clear preview</button></div><p className="owner-muted">This interface validates amounts in the browser only. It does not collect money, issue refunds, save to PocketBase or verify payment. Live collection/refund must be performed by a trusted backend after provider verification.</p><div className="owner-table-wrap"><table className="owner-table"><thead><tr><th>Type</th><th>Amount</th><th>Reason</th><th>Reference</th></tr></thead><tbody>{depositPreviewEntries.filter(e=>e.servicePartnerId===depositServicePartnerId).map(e=><tr key={e.id}><td>{e.type}</td><td>{formatINR(e.amount)}</td><td>{e.reason}</td><td>{e.reference}</td></tr>)}</tbody></table></div></div>}{tab==='Bookings'&&<OwnerDispatchPanel/>}{tab==='Payments & Wallets'&&<div className="owner-card"><div className="owner-card-head"><div><h3>Verified finance wallets</h3><p>Server ledger balances only. No sample transactions are shown as real.</p></div><span>{financeSummary?'LIVE LEDGER':'BACKEND REQUIRED'}</span></div><div className="owner-metric-grid"><article><span>FixKaro company wallet</span><strong>{financeSummary?formatINR(financeSummary.companyBalancePaise):'—'}</strong><small>20% commission ledger</small></article><article><span>Service Partner wallets</span><strong>{financeSummary?financeSummary.servicePartnerWallets.length:'—'}</strong><small>Separate 80% balances</small></article><article><span>Total Service Partner balance</span><strong>{financeSummary?formatINR(financeSummary.servicePartnerWallets.reduce((sum,x)=>sum+x.balancePaise,0)):'—'}</strong><small>Ledger total, before payouts</small></article></div><button onClick={async()=>{try{const data=await loadOwnerFinanceSummary();setFinanceSummary(data);flash('Finance summary refreshed from PocketBase.')}catch(error){flash(error instanceof Error?error.message:'Finance summary unavailable.')}}}><RotateCcw size={15}/> Refresh ledger</button><p className="owner-muted">Cash commission remittance, payout transfers, refunds and gateway webhook reconciliation are separate workflows; this summary does not imply those funds have reached the bank.</p></div>}{columns[tab]&&!['Security Deposits','Bookings','Payments & Wallets','Service Partners','Offers & Referrals','Cancellations & Disputes'].includes(tab)&&<div className="owner-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Review and manage records.'}</p></div><span>LIVE DATA NOT CONNECTED</span></div><div className="owner-toolbar"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records"/></label><button disabled title="Connect the Owner-only backend endpoint first"><Plus size={16}/> Add record</button></div><div className="owner-table-wrap"><table className="owner-table"><thead><tr>{(columns[tab]||[]).map(c=><th key={c}>{c}</th>)}<th>Action</th></tr></thead><tbody>{(rows[tab]||[]).filter(row=>row.join(' ').toLowerCase().includes(search.toLowerCase())).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}<td><button onClick={()=>flash('Record details and write actions will be secured by backend permissions.')}><Eye size={14}/></button></td></tr>)}</tbody></table></div><p className="owner-muted">Live records are not connected for this section yet. No sample records are displayed. Connect a verified Owner-only backend endpoint before enabling record actions.</p></div>}
    {!fieldSets[tab]&&!columns[tab]&&!['Banners & Photos','Homepage Builder','Offers & Referrals','Cancellations & Disputes','Reports & Analytics','Service Partners','Policy Management'].includes(tab)&&tab!=='Overview'&&<div className="owner-card"><div className="owner-card-head"><div><h3>{tab}</h3><p>{moduleCopy[tab]||'Manage this area of the FixKaro platform.'}</p></div><span>OWNER TOOL</span></div>{tab==='Notifications & Templates'&&<div className="owner-fields"><label className="owner-field">Template name<input placeholder="Booking confirmation"/></label><label className="owner-field">Message<textarea placeholder="Your FixKaro booking is confirmed…"/></label><label className="owner-field">Channel<select><option>In-app</option><option>Email</option><option>SMS</option><option>WhatsApp</option></select></label></div>}{tab==='Content & Pages'&&<div className="owner-fields"><label className="owner-field">Select page<select><option>About Us</option><option>Contact Us</option><option>FAQs</option><option>Privacy Policy</option><option>Terms & Conditions</option></select></label><label className="owner-field">Page content<textarea rows={7} placeholder="Write page content…"/></label></div>}{tab==='Support Center'&&<div className="owner-fields"><Field field={{key:'supportEmail',label:'Support email'}}/><Field field={{key:'supportPhone',label:'Support phone'}}/><label className="owner-field">Support hours<input placeholder="Mon–Sat, 9 AM–6 PM"/></label></div>}{tab==='Service Areas & Locations'&&<div className="owner-fields"><Field field={{key:'defaultCountry',label:'Country'}}/><Field field={{key:'defaultCity',label:'Initial launch city'}}/><label className="owner-field">State<input placeholder="Select state"/></label><label className="owner-field">District<input placeholder="Select district"/></label><label className="owner-field">Area / locality<input placeholder="Enter area"/></label><label className="owner-field">Pincode<input inputMode="numeric" placeholder="6-digit pincode"/></label></div>}{tab==='Employees & Roles'&&<div className="owner-validation"><ShieldCheck/> Owner-controlled role grants only. Employee roles are separated into bookings, support, Service Partner management, finance, marketing and complaints.</div>}{tab==='Service Partners'&&<div className="owner-validation"><BadgeCheck/> KYC review, approval and suspension actions must be performed through authenticated backend endpoints.</div>}{tab==='Audit Logs & Versions'&&<div className="owner-validation"><ShieldCheck/> Every saved configuration version should retain actor, timestamp, before/after values and rollback reference.</div>}<div className="owner-actions"><button onClick={()=>flash('No changes saved.')}>Cancel</button><button onClick={()=>setPreview(true)}><Eye size={15}/> Preview</button><button className="primary" onClick={save}><Save size={15}/> Save</button></div></div>}
    <footer className="owner-footer">FixKaro Owner Control Center · Secure backend authorization and database persistence are required before live operation.</footer>
   </div>
  </main>
  {preview&&<div className="owner-preview-overlay"><div className="owner-preview-modal"><button className="owner-modal-close" onClick={()=>setPreview(false)}><X/></button><span>PREVIEW MODE</span><h2>{config.brandName}</h2><p>{config.tagline}</p><div style={{background:config.primary,color:config.secondary,padding:20,borderRadius:9}}>Primary color preview · {config.primary}</div><p className="owner-muted">This preview does not publish or persist changes.</p><button className="primary" onClick={()=>setPreview(false)}>Close preview</button></div></div>}
 </div>
}
