import { useEffect, useState } from 'react'
import { Eye, EyeOff, Plus, Save, Trash2, LayoutTemplate, Megaphone } from 'lucide-react'
import './HomepageBuilderPanel.css'
import { defaultHomepageConfig, loadOwnerHomepageContent, saveOwnerHomepageContent, type HomepageConfig } from './services/homepageContent'

const templates = [
  {id:'orange-modern',name:'Orange Modern',description:'FixKaro orange hero with clean service cards.'},
  {id:'clean-minimal',name:'Clean Minimal',description:'Minimal white layout with calm spacing.'},
  {id:'promo-first',name:'Promo First',description:'Highlights active offers and promotional banners.'}
] as const

export default function HomepageBuilderPanel({onNotice}:{onNotice:(message:string)=>void}) {
  const [config,setConfig]=useState<HomepageConfig>(defaultHomepageConfig)
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  useEffect(()=>{let live=true;loadOwnerHomepageContent().then(result=>{if(live)setConfig(result.config)}).catch(error=>{if(live)onNotice(error instanceof Error?error.message:'Could not load homepage settings.')}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[])
  const patch=(value:Partial<HomepageConfig>)=>setConfig(current=>({...current,...value}))
  const save=async(publish:boolean)=>{setSaving(true);try{const next={...config,isPublished:publish};await saveOwnerHomepageContent(next);setConfig(next);onNotice(publish?'Customer homepage published. Active banners and offers can now appear to customers.':'Homepage draft saved. Customers will continue seeing the last published version.')}catch(error){onNotice(error instanceof Error?error.message:'Homepage settings were not saved.')}finally{setSaving(false)}}
  const addOffer=()=>patch({offers:[...config.offers,{title:'',description:'',code:'',discount:'',validUntil:'',isActive:false}]})
  const sectionLabels:Record<string,string>={hero:'Hero banner',banners:'Advertising banners',trust:'Trust strip',offers:'Offers and discounts',services:'Service catalogue','how-it-works':'How it works'}
  const moveSection=(index:number,delta:number)=>{const next=[...config.sectionOrder];const target=index+delta;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target],next[index]];patch({sectionOrder:next})}
  const updateOffer=(index:number,field:string,value:string|boolean)=>patch({offers:config.offers.map((offer,i)=>i===index?{...offer,[field]:value}:offer)})
  return <div className="owner-card">
    <div className="owner-card-head"><div><h3>Customer homepage builder</h3><p>Choose a template, arrange sections and publish banners/offers to the customer portal.</p></div><span>{loading?'LOADING':config.isPublished?'PUBLISHED':'DRAFT'}</span></div>
    <div className="owner-validation"><LayoutTemplate size={17}/> Changes stay in draft until you press Publish. No sample service or offer is published automatically.</div>
    <h4>Choose a homepage template</h4>
    <div className="home-template-grid">{templates.map(template=><button type="button" key={template.id} className={config.template===template.id?'selected':''} onClick={()=>patch({template:template.id})}><span className={'home-template-preview '+template.id}><i/><i/><i/></span><b>{template.name}</b><small>{template.description}</small></button>)}</div>
    <h4>Hero section</h4>
    <div className="owner-fields">
      <label className="owner-field">Small heading<input value={config.heroEyebrow} onChange={e=>patch({heroEyebrow:e.target.value})}/></label>
      <label className="owner-field">Main heading<input value={config.heroTitle} onChange={e=>patch({heroTitle:e.target.value})}/></label>
      <label className="owner-field">Description<textarea rows={3} value={config.heroSubtitle} onChange={e=>patch({heroSubtitle:e.target.value})}/></label>
    </div>
    <h4>Brand colours</h4>
    <div className="owner-fields">
      <label className="owner-field">Primary colour<input type="color" value={config.primaryColor} onChange={e=>patch({primaryColor:e.target.value})}/></label>
      <label className="owner-field">Page background<input type="color" value={config.backgroundColor} onChange={e=>patch({backgroundColor:e.target.value})}/></label>
    </div>
    <h4>Homepage sections</h4>
    <div className="home-section-toggles">
      {([['showHero','Hero banner'],['showServiceCatalogue','Service catalogue'],['showOffers','Offers and discounts'],['showHowItWorks','How it works'],['showTrustStrip','Trust and safety strip'],['showReviews','Customer reviews']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={config[key]} onChange={e=>patch({[key]:e.target.checked})}/><span>{label}</span></label>)}
    </div>
    <h4>Arrange homepage section order</h4>
    <div className="home-section-order">{config.sectionOrder.map((key,index)=><div key={key}><b>{index+1}. {sectionLabels[key]||key}</b><span><button type="button" disabled={index===0} onClick={()=>moveSection(index,-1)}>↑</button><button type="button" disabled={index===config.sectionOrder.length-1} onClick={()=>moveSection(index,1)}>↓</button></span></div>)}</div>
    <h4><Megaphone size={17}/> Customer offers and discounts</h4>
    <p className="owner-muted">Add an offer here. It appears to customers only after the homepage is published and the offer is active. This displays promotion details; booking-time coupon validation and discount deduction must be connected separately before launch.</p>
    {config.offers.map((offer,index)=><article className="home-offer-editor" key={index}>
      <div className="home-offer-editor-head"><b>Offer {index+1}</b><button type="button" onClick={()=>patch({offers:config.offers.filter((_,i)=>i!==index)})}><Trash2 size={15}/> Remove</button></div>
      <div className="owner-fields">
        <label className="owner-field">Offer title<input value={offer.title} onChange={e=>updateOffer(index,'title',e.target.value)} placeholder="Summer home care offer"/></label>
        <label className="owner-field">Discount shown<input value={offer.discount} onChange={e=>updateOffer(index,'discount',e.target.value)} placeholder="10% OFF or ₹100 OFF"/></label>
        <label className="owner-field">Offer description<input value={offer.description} onChange={e=>updateOffer(index,'description',e.target.value)} placeholder="Short offer details"/></label>
        <label className="owner-field">Coupon code<input value={offer.code} onChange={e=>updateOffer(index,'code',e.target.value.toUpperCase())} placeholder="FIX10"/></label>
        <label className="owner-field">Valid until<input type="date" value={offer.validUntil} onChange={e=>updateOffer(index,'validUntil',e.target.value)}/></label>
        <label className="owner-field">Visible to customers<select value={offer.isActive?'yes':'no'} onChange={e=>updateOffer(index,'isActive',e.target.value==='yes')}><option value="no">Hidden / Draft</option><option value="yes">Active</option></select></label>
      </div>
    </article>)}
    <button type="button" className="home-add-offer" onClick={addOffer}><Plus size={16}/> Add offer</button>
    <h4>Advertising banners</h4>
    <p className="owner-muted">Upload banner images in Owner Dashboard → Banners & Photos. Activate a banner there; active banners appear in the Customer Portal. Use the banner's target URL to open the relevant service or page.</p>
    <div className="owner-actions"><button onClick={()=>patch(defaultHomepageConfig)}>Reset editor</button><button disabled={saving||loading} onClick={()=>save(false)}><Save size={15}/> Save draft</button><button className="primary" disabled={saving||loading} onClick={()=>save(true)}><Eye size={15}/> Publish to customers</button></div>
  </div>
}
