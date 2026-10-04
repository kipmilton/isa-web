import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const statusOptions=['driver_assigned','picked_up','in_transit','delivered','cancelled','delivery_failed'];
const label=(s?:string)=>s?.replaceAll('_',' ') || 'Not yet available';
function Location({value}:{value:any}) {
 const lat=value?.latitude,lng=value?.longitude;
 return <div className="space-y-1 break-words"><p>{value?.address || 'Address unavailable'}</p><p>Location code: {value?.code || value?.plus_code || value?.google_place_id || 'Not saved'}</p>
 {lat!=null && lng!=null && <a className="text-orange-700 underline" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(`${lat},${lng}`)}>{lat}, {lng} · Open map</a>}</div>;
}
function Contact({value}:{value:any}) {return <div className="break-words"><p className="font-semibold">{value?.name || 'Name unavailable'}</p>{value?.phone && <a className="block underline" href={'tel:'+value.phone.replace(/[^+0-9]/g,'')}>{value.phone}</a>}<p>{value?.email || 'Email unavailable'}</p></div>;}
function Parcel({row,onSaved}:{row:any;onSaved:()=>void}) {
 const d=row.delivery,f=row.fulfillment;
 const [editing,setEditing]=useState(false),[provider,setProvider]=useState(d?.courier_provider || 'other');
 const [reference,setReference]=useState(d?.courier_reference || d?.little_cab_trip_id || ''),[link,setLink]=useState(d?.tracking_url || '');
 const [status,setStatus]=useState(d && statusOptions.includes(d.status)?d.status:'driver_assigned'),[note,setNote]=useState('');
 const [reconciled,setReconciled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const canManage=row.verified_payment && f?.acceptance==='accepted' && !['processing','submitted'].includes(f?.booking_state) && !['cancelled','refunded'].includes(row.order_status);
 const save=async()=>{
  setBusy(true);setError('');
  try {
   if(link){const u=new URL(link);if(u.protocol!=='https:' || u.username || u.password)throw Error('Use an HTTPS tracking link without credentials.');}
   const {error}=await (supabase as any).rpc('admin_delivery_record',{p_order_id:row.order_id,p_vendor_id:row.vendor_id,p_provider:provider,p_reference:reference,p_tracking_url:link,p_status:status,p_note:note,p_reconciled:reconciled});
   if(error)throw error;setEditing(false);setNote('');onSaved();
  }catch(e:any){setError(e.message || 'Unable to save delivery');}finally{setBusy(false);}
 };
 return <article className="rounded-xl border bg-white p-4 space-y-3 text-slate-900">
 <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{row.order_number}</h2><span>{new Date(row.created_at).toLocaleString()}</span></div>
 <p className="text-sm">Payment: {label(row.payment_status)} · Vendor: {label(f?.acceptance)} · Booking: {label(f?.booking_state || 'awaiting_payment_verification')}</p>
 <p className="text-sm">Parcel: {label(d?.status || f?.parcel_status)} {row.is_gift && ' · Gift packaging requested'}</p>
 {!d && f?.acceptance==='accepted' && <p className="rounded bg-orange-50 p-2 font-medium">Action needed: no confirmed courier booking. Arrange delivery and record its reference below.</p>}
 {f?.last_error && <p className="rounded bg-red-50 p-2 text-sm">{f.last_error}</p>}
 <details><summary className="cursor-pointer font-medium text-orange-700">Contacts, locations and parcel details</summary>
 <div className="grid gap-4 py-3 md:grid-cols-2"><section className="space-y-2"><h3 className="font-semibold">Customer / drop-off</h3><Contact value={row.customer}/><Location value={row.dropoff}/></section>
 <section className="space-y-2"><h3 className="font-semibold">Vendor / pickup</h3><Contact value={row.vendor}/><p>Pickup contact: {row.pickup?.contact_name} {row.pickup?.contact_phone}</p><Location value={row.pickup}/></section></div>
 <ul className="text-sm">{row.items?.map((i:any,n:number)=><li key={n}>{i.quantity} × {i.name}</li>)}</ul>
 <p className="text-sm">Order total: KSh {row.total_amount}. Saved delivery quote: {row.estimate?.fee!=null ? `KSh ${row.estimate.fee}`:'Unavailable'}.</p>
 {Number(row.estimate?.fee)>2000 && <p className="text-orange-700">Countrywide handling required. Obtain a DHL/other courier quote and arrival estimate; do not book Little Cab.</p>}
 {d && <p>Courier: {label(d.courier_provider)} · Reference: {d.courier_reference || d.little_cab_trip_id}</p>}
 {row.audit?.map((a:any,n:number)=><p key={n} className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString()} — {label(a.action)}: {a.details?.note}</p>)}
 </details>
 <Button disabled={!canManage} variant="outline" onClick={()=>setEditing(!editing)}>{d?'Update delivery / tracking':'Record manually booked ride'}</Button>
 {!canManage && <p className="text-xs text-slate-500">Verified payment and vendor acceptance are required. An active booking attempt must finish first.</p>}
 {editing && <div className="grid gap-3 rounded-lg bg-slate-50 p-3">
 <p className="text-sm">Book with your courier outside MyPlug first. This form records that booking; it does not request another rider. Tracking is visible to the customer and admins, not the vendor.</p>
 <label>Courier<select className="block w-full rounded border p-2" value={provider} onChange={e=>setProvider(e.target.value)} disabled={!!d}><option value="other">Other courier</option><option value="little_cab">Little Cab</option><option value="dhl">DHL</option></select></label>
 <label>Courier booking / waybill reference<Input value={reference} onChange={e=>setReference(e.target.value)} maxLength={150} disabled={!!d}/></label>
 <label>Customer tracking link (optional)<Input type="url" placeholder="https://…" value={link} onChange={e=>setLink(e.target.value)}/></label>
 <label>Delivery status<select className="block w-full rounded border p-2" value={status} onChange={e=>setStatus(e.target.value)}>{statusOptions.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label>
 <label>Action notes<textarea className="block w-full rounded border p-2" value={note} maxLength={1000} onChange={e=>setNote(e.target.value)} placeholder="Courier contact, confirmed arrival estimate, and what you changed"/></label>
 {f?.booking_state==='needs_review' && <label className="text-sm"><input type="checkbox" checked={reconciled} onChange={e=>setReconciled(e.target.checked)}/> I checked the previous attempt with the courier and reconciled any existing booking before arranging this delivery.</label>}
 {error && <p role="alert" className="text-red-700">{error}</p>}
 <Button onClick={save} disabled={busy || !reference.trim() || !note.trim() || (f?.booking_state==='needs_review' && !reconciled)}>{busy?'Saving…':'Save delivery record'}</Button>
 </div>}
 </article>;
}
export default function AdminDeliveries(){
 const [rows,setRows]=useState<any[]>([]),[search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(true),[attention,setAttention]=useState(false);
 const load=useCallback(async()=>{setLoading(true);try{const {data,error}=await (supabase as any).rpc('admin_delivery_list',{p_search:query,p_offset:page*50});if(error)throw error;setRows(data || []);setError('');}catch(e:any){setError(e.message || 'Could not load deliveries');}finally{setLoading(false);}},[query,page]);
 useEffect(()=>{void load();const timer=setInterval(()=>void load(),30000);return()=>clearInterval(timer);},[load]);
 const visible=rows.filter(r=>!attention || (!r.delivery && r.fulfillment?.acceptance==='accepted') || ['delivery_failed','cancelled'].includes(r.delivery?.status));
 return <div className="space-y-4 p-2 md:p-6"><h1 className="text-2xl font-bold">Deliveries</h1>
 <p className="text-sm text-slate-600">Orders appear before payment and vendor acceptance. Review unbooked accepted parcels and record manually arranged deliveries. Refreshes every 30 seconds.</p>
 <p className="rounded-lg bg-orange-50 p-3 text-sm">Live automatic Little Cab dispatch is not enabled: production access is still required. Routes quoted above KSh 2,000 need a separate countrywide quote. DHL price and transit time must be confirmed before collection.</p>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setPage(0);setQuery(search);}}><Input aria-label="Search orders or vendor" placeholder="Order number or vendor" value={search} onChange={e=>setSearch(e.target.value)}/><Button type="submit">Search</Button><Button type="button" variant="outline" onClick={()=>void load()}>Refresh</Button></form>
 <label className="block text-sm"><input type="checkbox" checked={attention} onChange={e=>setAttention(e.target.checked)}/> Needs attention (on this page)</label>
 {error && <p role="alert" className="text-red-700">{error}</p>}{loading && <p>Refreshing…</p>}
 {!loading && !visible.length && <p>No matching parcels on this page.</p>}
 {visible.map(r=><Parcel key={r.order_id+':'+r.vendor_id} row={r} onSaved={()=>void load()}/>)}
 <div className="flex items-center gap-3"><Button disabled={!page || loading} variant="outline" onClick={()=>setPage(page-1)}>Previous</Button><span>Page {page+1}</span><Button disabled={rows.length<50 || loading} variant="outline" onClick={()=>setPage(page+1)}>Next</Button></div></div>;
}
