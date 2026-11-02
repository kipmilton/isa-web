import DeliveryRiderTools from '@/components/admin/DeliveryRiderTools';
import AdminDhlCustoms from './AdminDhlCustoms';
import AdminFargoDeliveries from './AdminFargoDeliveries';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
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
 const [editing,setEditing]=useState(false),[provider,setProvider]=useState(d?.courier_provider || row.estimate?.courier_provider || 'other');
 const [reference,setReference]=useState(d?.courier_reference || d?.little_cab_trip_id || ''),[link,setLink]=useState(d?.tracking_url || '');
 const [status,setStatus]=useState(d && statusOptions.includes(d.status)?d.status:'driver_assigned'),[note,setNote]=useState('');
 const [startCode,setStartCode]=useState(''),[endCode,setEndCode]=useState(''),[driverName,setDriverName]=useState(d?.driver_name || ''),[driverPhone,setDriverPhone]=useState(d?.driver_phone || ''),[plate,setPlate]=useState(d?.vehicle_reg || '');
 const [reconciled,setReconciled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const replacement=!!d && ['delivery_failed','cancelled'].includes(d.status);
 const needsReconciliation=f?.booking_state==='needs_review' || replacement;
 const canManage=row.verified_payment && f?.acceptance==='accepted' && !['queued','processing','submitted'].includes(f?.booking_state) && !['cancelled','refunded'].includes(row.order_status);
 const linkExisting=async()=>{
  setBusy(true);setError('');
  try {
   const result=await supabase.functions.invoke('little-cab-reconcile',{body:{orderId:row.order_id,vendorId:row.vendor_id,tripId:reference.trim(),note:note.trim(),reconciled}});
   if(result.error || !result.data?.linked)throw Error(result.data?.error || 'Could not link trip. Verify it in Little Cab and try again.');
   setEditing(false);onSaved();
  }catch(e:any){setError(e.message);}finally{setBusy(false);}
 };
 const save=async()=>{
  setBusy(true);setError('');
  try {
   if(link){const u=new URL(link);if(u.protocol!=='https:' || u.username || u.password)throw Error('Use an HTTPS tracking link without credentials.');}
   const {error}=await (supabase as any).rpc('admin_delivery_record_codes',{p_order_id:row.order_id,p_vendor_id:row.vendor_id,p_provider:provider,p_reference:reference,p_tracking_url:link,p_status:status,p_note:note,p_reconciled:reconciled,p_start_code:startCode || null,p_end_code:endCode || null,p_driver_name:driverName || null,p_driver_phone:driverPhone || null,p_vehicle_reg:plate || null});
   if(error)throw error;setEditing(false);setNote('');onSaved();
  }catch(e:any){setError(e.message || 'Unable to save delivery');}finally{setBusy(false);}
 };
 return <article className="rounded-xl border bg-white p-4 space-y-3 text-slate-900">
 <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{row.order_number}</h2><span>{new Date(row.created_at).toLocaleString()}</span></div>
 <p className="text-sm">Payment: {label(row.payment_status)} · Vendor: {label(f?.acceptance)} · Booking: {label(f?.booking_state || 'awaiting_payment_verification')}</p>
 <div className="rounded-lg border bg-slate-50 p-3 text-sm">
   <p>Customer/vendor confirmation: {row.notification_error ? 'Status unavailable - notification migration may be pending' : label(row.notification?.status || 'awaiting_verified_payment')}</p>
   {row.notification?.last_error && <p className="mt-1 text-red-700">{row.notification.last_error}</p>}
   {row.notification?.status === 'failed' && <Button size="sm" variant="outline" disabled={busy} onClick={async()=>{
     setBusy(true);setError('');
     try { const result=await (supabase as any).rpc('retry_order_notifications',{p_order_id:row.order_id});if(result.error)throw result.error;onSaved(); }
     catch(e:any){setError(e.message || 'Could not retry notifications');}finally{setBusy(false);}
   }}>Retry order emails</Button>}
 </div>
 <p className="text-sm">Parcel: {label(d?.status || f?.parcel_status)} {row.is_gift && ' · Gift packaging requested'}</p>
 {!d && f?.acceptance==='accepted' && ['blocked','needs_review'].includes(f?.booking_state) && <p className="rounded bg-orange-50 p-2 font-medium">{f?.booking_state==='needs_review' ? 'Booking result unknown. A ride may already exist. Check Little Cab and link its trip ID before considering another booking.' : 'Delivery needs assistance. Check courier records before arranging a booking.'}</p>}
 {f?.last_error && <p className="rounded bg-red-50 p-2 text-sm">{f.last_error}</p>}
 <p className="text-sm">Assigned courier: {label(row.estimate?.courier_provider || d?.courier_provider)} - Booking attempts: {f?.attempts || 0}</p>
 {!row.estimate?.created_at && <p className="rounded bg-red-50 p-2 text-sm">Missing saved parcel quote. Reconcile the charged fee and delivery details before arranging a courier.</p>}
 {['paid','completed'].includes(row.payment_status) && !row.verified_payment && <p className="rounded bg-red-50 p-2">Payment marked paid but courier payment verification is missing. Follow up before booking.</p>}
 {d?.id && <DeliveryRiderTools deliveryId={d.id} />}
 <details><summary className="cursor-pointer font-medium text-orange-700">Contacts, locations and parcel details</summary>
 <div className="grid gap-4 py-3 md:grid-cols-2"><section className="space-y-2"><h3 className="font-semibold">Customer / drop-off</h3><Contact value={row.customer}/><Location value={row.dropoff}/></section>
 <section className="space-y-2"><h3 className="font-semibold">Vendor / pickup</h3><Contact value={row.vendor}/><p>Pickup contact: {row.pickup?.contact_name} {row.pickup?.contact_phone}</p><Location value={row.pickup}/></section></div>
 <ul className="text-sm">{row.items?.map((i:any,n:number)=><li key={n}>{i.quantity} × {i.name}</li>)}</ul>
 <p className="text-sm">Order total: KSh {row.total_amount}. Saved delivery quote: {row.estimate?.fee!=null ? `KSh ${row.estimate.fee}`:'Unavailable'}.</p>
 {row.estimate?.courier_provider==='dhl' && !d && <p className="text-orange-700">DHL collection pending. Saved shipping: KSh {row.estimate.fee}. Check booking status before arranging collection.</p>}
 {d?.courier_provider==='dhl' && ['label','invoice'].map(documentType=><Button key={documentType} size="sm" variant="outline" disabled={busy} onClick={async()=>{
  setBusy(true);setError('');try{
   const {data,error}=await supabase.functions.invoke('dhl-label',{body:{deliveryId:d.id,documentType}});
   if(error || !data?.content)throw Error('Label unavailable. Check the DHL account.');
   const bytes=Uint8Array.from(atob(data.content),(c:string)=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
   const a=document.createElement('a');a.href=url;a.download=data.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }catch(e:any){setError(e.message || 'Could not download label');}finally{setBusy(false);}
 }}>Download DHL {documentType}</Button>)}
 {d && <p>Courier: {label(d.courier_provider)} · Reference: {d.courier_reference || d.little_cab_trip_id}</p>}
 {row.booking_history?.map((h:any,n:number)=><p key={'booking-'+n} className="text-xs text-slate-600">{new Date(h.created_at).toLocaleString()} - Attempt {h.attempts}: {label(h.booking_state)} / {label(h.parcel_status)}{h.error ? ` - ${h.error}` : ''}</p>)}
 {row.audit?.map((a:any,n:number)=><p key={n} className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString()} — {label(a.action)}: {a.details?.note}{a.details?.previous_delivery && ` - Previous booking: ${a.details.previous_delivery.courier_provider} / ${a.details.previous_delivery.courier_reference || a.details.previous_delivery.little_cab_trip_id} (${label(a.details.previous_delivery.status)})`}</p>)}
 </details>
 <Button disabled={!canManage} variant="outline" onClick={()=>setEditing(!editing)}>{replacement?'Record replacement booking':d?'Update delivery / tracking':'Record manually booked ride'}</Button>
 {!canManage && <p className="text-xs text-slate-500">Verified payment and vendor acceptance are required. Queued or active automatic booking must finish or fail before manual booking.</p>}
 {editing && <div className="grid gap-3 rounded-lg bg-slate-50 p-3">
 <p className="text-sm">Book with your courier outside MyPlug first. This form records that booking; it does not request another rider. Tracking is visible to the customer and admins, not the vendor. For failed/cancelled deliveries, use a new reference and confirm reconciliation; the previous booking remains in audit history.</p>
 <label>Courier<select className="block w-full rounded border p-2" value={provider} onChange={e=>setProvider(e.target.value)} disabled={!!d && !replacement}><option value="fargo">Fargo Courier</option><option value="little_cab">Little Cab</option><option value="dhl">DHL</option><option value="other">Other courier</option></select></label>
 <label>Courier booking / waybill reference<Input value={reference} onChange={e=>setReference(e.target.value)} maxLength={150} disabled={!!d && !replacement}/></label>
 <label>Customer tracking link (optional)<Input type="url" placeholder="https://…" value={link} onChange={e=>setLink(e.target.value)}/></label>
 <label>Delivery status<select className="block w-full rounded border p-2" value={status} onChange={e=>setStatus(e.target.value)}>{statusOptions.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label>
 <div className="grid gap-3 md:grid-cols-2"><label>Rider name<Input value={driverName} maxLength={120} onChange={e=>setDriverName(e.target.value)}/></label><label>Rider phone<Input value={driverPhone} maxLength={30} onChange={e=>setDriverPhone(e.target.value)}/></label><label>Vehicle registration<Input value={plate} maxLength={30} onChange={e=>setPlate(e.target.value)}/></label>{provider==='little_cab'&&<><label>Pickup code<Input inputMode="numeric" value={startCode} maxLength={4} onChange={e=>setStartCode(e.target.value)} placeholder="From Little Cab"/></label><label>End code (optional)<Input inputMode="numeric" value={endCode} maxLength={4} onChange={e=>setEndCode(e.target.value)} placeholder="From Little Cab"/></label></>}</div>
 <label>Action notes<textarea className="block w-full rounded border p-2" value={note} maxLength={1000} onChange={e=>setNote(e.target.value)} placeholder="Courier contact, confirmed arrival estimate, and what you changed"/></label>
 {(needsReconciliation || (provider==='little_cab' && !d)) && <label className="text-sm"><input type="checkbox" checked={reconciled} onChange={e=>setReconciled(e.target.checked)}/> I checked the previous attempt with the courier and reconciled any existing booking before arranging this delivery.</label>}
 {error && <p role="alert" className="text-red-700">{error}</p>}
 {provider==='little_cab' && !d && <Button variant="outline" disabled={busy || !reference.trim() || !note.trim() || !reconciled} onClick={linkExisting}>Fetch and link existing Little Cab trip</Button>}
 <Button onClick={save} disabled={busy || !reference.trim() || !note.trim() || (needsReconciliation && !reconciled)}>{busy?'Saving…':'Save delivery record'}</Button>
 {!d && ['blocked','needs_review'].includes(f?.booking_state) && <Button variant="outline" disabled={busy || !note.trim() || (needsReconciliation && !reconciled)} onClick={async()=>{setBusy(true);setError('');try{const r=await (supabase as any).rpc('admin_retry_delivery_booking',{p_order_id:row.order_id,p_vendor_id:row.vendor_id,p_note:note,p_reconciled:reconciled});if(r.error)throw r.error;onSaved();}catch(e:any){setError(e.message || 'Retry failed');}finally{setBusy(false);}}}>Retry automatic booking</Button>}
 </div>}
 </article>;
}
export default function AdminDeliveries(){
 const [rows,setRows]=useState<any[]>([]),[search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(true),[attention,setAttention]=useState(false);
 const load=useCallback(async()=>{setLoading(true);try{const {data,error}=await (supabase as any).rpc('admin_delivery_list_v2',{p_search:query,p_offset:page*50,p_attention:attention});if(error)throw error;const notices=await (supabase as any).from('order_notification_jobs').select('*').in('order_id',(data || []).map((row:any)=>row.order_id));
setRows((data || []).map((row:any)=>({...row,notification:notices.data?.find((job:any)=>job.order_id===row.order_id),notification_error:!!notices.error})));setError('');}catch(e:any){setError(e.message || 'Could not load deliveries');}finally{setLoading(false);}},[query,page,attention]);
 useEffect(()=>{void load();const timer=setInterval(()=>void load(),30000);return()=>clearInterval(timer);},[load]);
 const visible=rows;
 return <div className="space-y-4 p-2 md:p-6"><h1 className="text-2xl font-bold">Deliveries</h1>
 <AdminDhlCustoms />
 <p className="text-sm text-slate-600">Orders appear before payment and vendor acceptance. Review unbooked accepted parcels and record manually arranged deliveries. Refreshes every 30 seconds.</p>
 <p className="rounded-lg bg-orange-50 p-3 text-sm">A quote is not a courier booking. Check each parcel for a confirmed reference. DHL needs a confirmed account quote and waybill. Uncertain Little Cab attempts must be reconciled before rebooking.</p>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setPage(0);setQuery(search);}}><Input aria-label="Search orders or vendor" placeholder="Order number or vendor" value={search} onChange={e=>setSearch(e.target.value)}/><Button type="submit">Search</Button><Button type="button" variant="outline" onClick={()=>void load()}>Refresh</Button></form>
 <label className="block text-sm"><input type="checkbox" checked={attention} onChange={e=>{setPage(0);setAttention(e.target.checked);}}/> Needs attention (all parcels)</label>
 {error && <p role="alert" className="text-red-700">{error}</p>}{loading && <p>Refreshing…</p>}
 {!loading && !visible.length && <p>No matching parcels on this page.</p>}
 {visible.map(r=><Parcel key={r.order_id+':'+r.vendor_id} row={r} onSaved={()=>void load()}/>)}
 <div className="flex items-center gap-3"><Button disabled={!page || loading} variant="outline" onClick={()=>setPage(page-1)}>Previous</Button><span>Page {page+1}</span><Button disabled={rows.length<50 || loading} variant="outline" onClick={()=>setPage(page+1)}>Next</Button></div></div>;
}
