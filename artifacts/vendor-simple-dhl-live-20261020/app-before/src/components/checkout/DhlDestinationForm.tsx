import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, Package, Plane } from 'lucide-react';
import { KENYA_REST_OF_COUNTRY, SUPPORTED_INTERNATIONAL_COUNTRIES } from '@/data/dhlLocations';

import type { ShippingDestination, DeliveryZone } from '@/types/delivery';
export type { ShippingDestination, DeliveryZone } from '@/types/delivery';
const field='w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export function DeliveryZoneChoices({onSelect}:{onSelect:(zone:DeliveryZone)=>void}) {
 return <div className="space-y-3"><h3 className="text-2xl font-bold">Where should we deliver?</h3>{([
  ['nairobi','Nairobi & environs','Direct rider delivery'],
  ['rest_of_kenya','Rest of Kenya','DHL delivery · KSh 2,000 per store'],
  ['international','International','Request a shipping quote before payment'],
 ] as const).map(([zone,title,description])=><button key={zone} type="button" onClick={()=>onSelect(zone)} className="flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition hover:border-orange-500"><span className="rounded-full bg-orange-50 p-3 text-orange-600">{zone==='international'?<Plane className="h-5 w-5"/>:<Package className="h-5 w-5"/>}</span><span><span className="block font-semibold">{title}</span><span className="text-xs text-muted-foreground">{description}</span></span></button>)}</div>;
}

export default function DhlDestinationForm({zone,onBack,onDomestic,onInternational,initialName='',initialPhone=''}:{
 zone:'rest_of_kenya'|'international'; onBack:()=>void;
 onDomestic:(destination:ShippingDestination)=>Promise<void>;
 onInternational:(destination:ShippingDestination,name:string,phone:string,requestId:string)=>Promise<string>;
 initialName?:string;initialPhone?:string;
}) {
 const [county,setCounty]=useState(''),[town,setTown]=useState(''),[street,setStreet]=useState('');
 const [country,setCountry]=useState('US'),[city,setCity]=useState(''),[state,setState]=useState(''),[postal,setPostal]=useState('');
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhone);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[submitted,setSubmitted]=useState(false);
 const requestId=useRef(crypto.randomUUID());
 const countyData=KENYA_REST_OF_COUNTRY.find(c=>c.county===county),townData=countyData?.towns.find(t=>`${t.name}|${t.postalCode}`===town);
 const international=zone==='international';
 if(submitted)return <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:bg-emerald-950/20"><CheckCircle2 className="h-9 w-9 text-emerald-600"/><h3 className="text-xl font-bold">Shipping quote requested</h3><p className="text-sm">We’ll reply in Help &amp; Support. No payment is due yet.</p><button className="font-semibold text-orange-600" type="button" onClick={onBack}>Back to delivery options</button></div>;
 return <form className="space-y-4" onSubmit={async event=>{
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try {
   if(international){const c=SUPPORTED_INTERNATIONAL_COUNTRIES.find(c=>c.code===country);await onInternational({countryCode:country,country:c?.name,city:city.trim(),state:state.trim(),postalCode:postal.trim(),street:street.trim()},name.trim(),phone.trim(),requestId.current);setSubmitted(true);}
   else await onDomestic({countryCode:'KE',country:'Kenya',county,town:townData?.name,street:street.trim(),postalCode:townData?.postalCode});
  }catch(e){setError(e instanceof Error?e.message:'Could not save delivery details. Please try again.');}finally{setBusy(false);}
 }}>
  <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">{international?'International delivery':'Rest of Kenya delivery'}</h3><button type="button" disabled={busy} className="text-sm font-semibold text-orange-600" onClick={onBack}>Change zone</button></div>
  <p className="text-sm text-muted-foreground">{international?'Get a shipping quote before placing and paying for your order.':'KSh 2,000 per store. Arrival date confirmed after booking.'}</p>
  {international?<>
   <label className="block space-y-1 text-sm"><span>Country</span><select className={field} value={country} onChange={e=>setCountry(e.target.value)}>{SUPPORTED_INTERNATIONAL_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
   <div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-sm"><span>City</span><input className={field} required maxLength={120} value={city} onChange={e=>setCity(e.target.value)}/></label><label className="space-y-1 text-sm"><span>State / province</span><input className={field} maxLength={120} value={state} onChange={e=>setState(e.target.value)}/></label></div>
   <label className="block space-y-1 text-sm"><span>Postal code (if applicable)</span><input className={field} maxLength={30} value={postal} onChange={e=>setPostal(e.target.value)}/></label>
  </>:<>
   <label className="block space-y-1 text-sm"><span>County</span><select required className={field} value={county} onChange={e=>{setCounty(e.target.value);setTown('');}}><option value="">Choose county</option>{KENYA_REST_OF_COUNTRY.map(c=><option key={c.county}>{c.county}</option>)}</select></label>
   <label className="block space-y-1 text-sm"><span>Town / centre</span><select required disabled={!county} className={field} value={town} onChange={e=>setTown(e.target.value)}><option value="">Choose town</option>{countyData?.towns.map(t=><option key={`${t.name}|${t.postalCode}`} value={`${t.name}|${t.postalCode}`}>{t.name} ({t.postalCode})</option>)}</select></label>
  </>}
  <label className="block space-y-1 text-sm"><span>Street, building or delivery landmark</span><input className={field} required minLength={3} maxLength={300} value={street} onChange={e=>setStreet(e.target.value)} placeholder="Building, street and apartment"/></label>
  {international&&<><label className="block space-y-1 text-sm"><span>Recipient name</span><input required className={field} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block space-y-1 text-sm"><span>Phone number with country code</span><input required type="tel" className={field} minLength={7} maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254…"/></label></>}
  {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
  <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{busy&&<Loader2 className="h-4 w-4 animate-spin"/>}{international?'Request shipping quote':'Confirm delivery address'}</button>
 </form>;
}
