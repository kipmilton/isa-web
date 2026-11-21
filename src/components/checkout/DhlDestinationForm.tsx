import { useState, useEffect } from 'react';
import { Loader2, Package, Plane, AlertCircle, MapPin, Truck, Globe, ChevronRight } from 'lucide-react';
import { KENYA_REST_OF_COUNTRY, SUPPORTED_INTERNATIONAL_COUNTRIES } from '@/data/dhlLocations';

import type { ShippingDestination, DeliveryZone } from '@/types/delivery';
export type { ShippingDestination, DeliveryZone } from '@/types/delivery';
const field='w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

function formatDhlErrorMessage(rawError: any): string {
  const str = typeof rawError === 'string' ? rawError : rawError?.message || rawError?.error || '';
  if (!str) return 'Delivery rates are temporarily unavailable. Please try again.';

  if (str === 'Try again' || (str.length < 70 && !str.includes('420') && !str.includes('DHL_') && !str.includes('{"'))) {
    return str;
  }

  if (str.includes('420505') || str.toLowerCase().includes('destination location is invalid') || str.toLowerCase().includes('destination location')) {
    return 'The selected town or postal code is not currently recognized by DHL Express. Please choose the nearest main town or verify your postal code.';
  }
  if (str.includes('420504') || str.toLowerCase().includes('origin location is invalid')) {
    return 'The vendor pickup location needs verification for DHL collection. Please contact support or try again.';
  }
  if (str.toLowerCase().includes('unauthorized') || str.includes('401')) {
    return 'Please sign in to proceed with delivery checkout.';
  }
  if (str.toLowerCase().includes('postal') || str.toLowerCase().includes('zip')) {
    return 'Please check the postal code for your selected delivery destination.';
  }
  if (str.toLowerCase().includes('cart') || str.toLowerCase().includes('unavailable')) {
    return 'One or more items in your cart are currently unavailable. Please review your cart.';
  }
  if (str.includes('DHL_400') || str.includes('Bad request')) {
    return 'Could not calculate delivery for this address. Please verify your county, town, and postal code.';
  }
  if (str.startsWith('DHL_') || str.includes('{"')) {
    return 'Could not calculate delivery for this destination. Please verify your address and try again.';
  }
  return str;
}

export function DeliveryZoneChoices({ onSelect }: { onSelect: (zone: DeliveryZone) => void }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Where should we deliver to?</h3>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {/* NAIROBI & ENVIRONS */}
        <button
          type="button"
          onClick={() => onSelect('nairobi')}
          className="flex w-full items-center justify-between py-4 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group px-1"
        >
          <div className="flex items-center gap-3.5">
            <MapPin className="h-5 w-5 text-slate-700 dark:text-slate-300 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white text-base">Nairobi & environs</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Nairobi, Kiambu, Rongai</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors shrink-0" />
        </button>

        {/* REST OF KENYA */}
        <button
          type="button"
          onClick={() => onSelect('rest_of_kenya')}
          className="flex w-full items-center justify-between py-4 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group px-1"
        >
          <div className="flex items-center gap-3.5">
            <Truck className="h-5 w-5 text-slate-700 dark:text-slate-300 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white text-base">Rest of Kenya</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">All other counties</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors shrink-0" />
        </button>

        {/* INTERNATIONAL */}
        <button
          type="button"
          onClick={() => onSelect('international')}
          className="flex w-full items-center justify-between py-4 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group px-1"
        >
          <div className="flex items-center gap-3.5">
            <Globe className="h-5 w-5 text-slate-700 dark:text-slate-300 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white text-base">International</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Worldwide</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors shrink-0" />
        </button>
      </div>
    </div>
  );
}

export default function DhlDestinationForm({zone,onBack,onQuoteRequest,initialName='',initialPhone=''}:{
 zone:'rest_of_kenya'|'international'; onBack:()=>void;
 onQuoteRequest:(destination:ShippingDestination,name:string,phone:string)=>Promise<void>;
 initialName?:string;initialPhone?:string;
}) {
 const [county,setCounty]=useState(''),[town,setTown]=useState(''),[street,setStreet]=useState('');
 const [country,setCountry]=useState('US'),[city,setCity]=useState(''),[state,setState]=useState(''),[postal,setPostal]=useState('');
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhone);
 useEffect(()=>{
  if(initialName)setName(prev=>prev||initialName);
  if(initialPhone)setPhone(prev=>prev||initialPhone);
 },[initialName,initialPhone]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const countyData=KENYA_REST_OF_COUNTRY.find(c=>c.county===county),townData=countyData?.towns.find(t=>`${t.name}|${t.postalCode}`===town);
 const international=zone==='international';
 return <form className="space-y-4" onSubmit={async event=>{
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try {
   const c=SUPPORTED_INTERNATIONAL_COUNTRIES.find(c=>c.code===country);
   const destination=international?{countryCode:country,country:c?.name,city:city.trim(),state:state.trim(),postalCode:postal.trim(),street:street.trim()}:
     {countryCode:'KE',country:'Kenya',county,town:townData?.name,city:townData?.name,state:county,street:street.trim(),postalCode:townData?.postalCode};
   await onQuoteRequest(destination,name.trim(),phone.trim());
  }catch(e){setError(formatDhlErrorMessage(e instanceof Error?e.message:'Could not fetch the delivery fee. Please try again.'));}finally{setBusy(false);}
 }}>
  <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">{international?'International delivery':'Rest of Kenya delivery'}</h3><button type="button" disabled={busy} className="text-sm font-semibold text-orange-600" onClick={onBack}>Change zone</button></div>
  <p className="text-sm text-muted-foreground">Delivery fee calculated at the next step.</p>
  {international?<>
   <label className="block space-y-1 text-sm"><span>Country</span><select className={field} value={country} onChange={e=>setCountry(e.target.value)}>{SUPPORTED_INTERNATIONAL_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
   <div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-sm"><span>City</span><input className={field} required maxLength={120} value={city} onChange={e=>setCity(e.target.value)}/></label><label className="space-y-1 text-sm"><span>State / province</span><input className={field} maxLength={120} value={state} onChange={e=>setState(e.target.value)}/></label></div>
   <label className="block space-y-1 text-sm"><span>Postal code (if applicable)</span><input className={field} maxLength={30} value={postal} onChange={e=>setPostal(e.target.value)}/></label>
  </>:<>
   <label className="block space-y-1 text-sm"><span>County</span><select required className={field} value={county} onChange={e=>{setCounty(e.target.value);setTown('');}}><option value="">Choose county</option>{KENYA_REST_OF_COUNTRY.map(c=><option key={c.county}>{c.county}</option>)}</select></label>
   <label className="block space-y-1 text-sm"><span>Town / centre</span><select required disabled={!county} className={field} value={town} onChange={e=>setTown(e.target.value)}><option value="">Choose town</option>{countyData?.towns.map(t=><option key={`${t.name}|${t.postalCode}`} value={`${t.name}|${t.postalCode}`}>{t.name} ({t.postalCode})</option>)}</select></label>
  </>}
  <label className="block space-y-1 text-sm"><span>Street, building or delivery landmark</span><input className={field} required minLength={3} maxLength={300} value={street} onChange={e=>setStreet(e.target.value)} placeholder="Building, street and apartment"/></label>
  {<><label className="block space-y-1 text-sm"><span>Recipient name</span><input required className={field} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block space-y-1 text-sm"><span>Phone number with country code</span><input required type="tel" className={field} minLength={7} maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254…"/></label></>}
  {error&&(
   <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-400">
    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
    <span className="flex-1 leading-snug">{error}</span>
   </div>
  )}
  <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{busy&&<Loader2 className="h-4 w-4 animate-spin"/>}{busy?'Getting delivery fee...':'Continue'}</button>
 </form>;
}
