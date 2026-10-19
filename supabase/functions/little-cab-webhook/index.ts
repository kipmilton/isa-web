import { adminDb } from '../_shared/littleCab/client.ts';
import { check,applyStatus } from '../_shared/littleCab/automation.ts';
import { json,requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_WEBHOOK_SECRET','x-little-cab-secret') && !requireSecret(req,'LITTLE_CAB_WEBHOOK_SECRET','x-webhook-secret')) return json({error:'Unauthorized'},401);
 try {
   const payload=await req.json();
   payload.tripId=payload.tripId || payload.TripId;
   if(typeof payload.tripId!=='string' || !payload.tripId || (payload.corporateId != null && String(payload.corporateId)!==Deno.env.get('LITTLE_CAB_CORPORATE_ID'))) return json({error:'Invalid courier event'},400);
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([payload.tripId,payload.tripStatus,payload.time,payload.Message,payload.metrics?.otp])));
   const key=Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,'0')).join('');
   // Persist before looking up the trip: callbacks may beat the booking response.
   const inserted=await adminDb.from('delivery_events').insert({trip_id:payload.tripId,event_key:key,event_type:String(payload.tripStatus || 'unknown'),source:'webhook',payload});
   if(inserted.error && inserted.error.code!=='23505') throw inserted.error;
   const delivery=check(await adminDb.from('deliveries').select('*').eq('little_cab_trip_id',payload.tripId).maybeSingle());
   if(delivery) {
     await applyStatus(delivery,payload,'webhook');
     check(await adminDb.from('delivery_events').update({delivery_id:delivery.id}).eq('event_key',key));
   }
   return json({ok:true});
 } catch {return json({error:'Unable to persist courier event'},500);}
});
