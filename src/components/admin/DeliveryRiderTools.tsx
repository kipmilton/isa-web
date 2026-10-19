import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
export default function DeliveryRiderTools({ deliveryId }: { deliveryId: string }) {
  const [info,setInfo]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const load=async()=>{const r=await (supabase as any).rpc('admin_rider_handover',{p_delivery_id:deliveryId});if(r.error)setError(r.error.message);else setInfo(r.data);};
  useEffect(()=>{void load();const timer=setInterval(load,15000);return()=>clearInterval(timer);},[deliveryId]);
  return <div className="space-y-2 rounded-xl border bg-orange-50 p-3 text-sm">
    <p>Pickup code: <strong className="font-mono text-lg tracking-widest">{info?.start_code || 'Awaiting Little Cab'}</strong></p>
    {info?.rating && <p>Customer experience: {info.rating}/5 {info.review && `· ${info.review}`}</p>}
    {info?.emails?.map((job:any)=><div key={job.id} className="flex flex-wrap items-center gap-2"><span>{job.kind==='vendor_assigned'?'Vendor rider email':'Customer on-the-way email'}: {job.status==='sent'?'Submitted to mail server':job.status}</span>{['failed','unknown'].includes(job.status)&&<button type="button" disabled={busy} className="underline" onClick={async()=>{if(!window.confirm('Check email logs first. Retry this rider email?'))return;setBusy(true);const r=await (supabase as any).rpc('admin_retry_rider_email',{p_job_id:job.id});if(r.error)setError(r.error.message);else await load();setBusy(false);}}>Retry email</button>}</div>)}
    {info?.emails?.filter((job:any)=>job.last_error).map((job:any)=><p key={job.id} className="text-xs text-red-700">{job.last_error}</p>)}
    {error&&<p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
