import { recoverCallback } from '../_shared/littleCab/recovery.ts';
import { adminDb,callLittleCab } from '../_shared/littleCab/client.ts';
import { check,applyStatus } from '../_shared/littleCab/automation.ts';
import { providerStatus } from '../_shared/littleCab/contracts.ts';
import { json,requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_WEBHOOK_SECRET','x-little-cab-secret') && !requireSecret(req,'LITTLE_CAB_WEBHOOK_SECRET','x-webhook-secret')) return json({error:'Unauthorized'},401);
 try {
   const payload=await req.json();
   payload.tripId=payload.tripId || payload.TripId;
   if(typeof payload.tripId!=='string' || !payload.tripId || (payload.corporateId != null && String(payload.corporateId)!==Deno.env.get('LITTLE_CAB_CORPORATE_ID'))) return json({error:'Invalid courier event'},400);
   const attempt=new URL(req.url).searchParams.get('attempt');
   const attemptId=attempt && /^[0-9a-f-]{36}$/i.test(attempt) ? attempt : null;
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([attemptId,payload.tripId,payload.tripStatus,payload.time,payload.Message,payload.metrics?.otp])));
   const key=Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,'0')).join('');
   // Persist before looking up the trip: callbacks may beat the booking response.
   const inserted=await adminDb.from('delivery_events').insert({trip_id:payload.tripId,event_key:key,event_type:String(payload.tripStatus || 'unknown'),source:'webhook',payload,booking_attempt_id:attemptId});
   if(inserted.error && inserted.error.code!=='23505') throw inserted.error;
   let delivery=check(await adminDb.from('deliveries').select('*').eq('little_cab_trip_id',payload.tripId).maybeSingle());
   if(!delivery && attemptId) delivery=await recoverCallback(adminDb,{booking_attempt_id:attemptId,trip_id:payload.tripId});
   if(delivery) {
     await applyStatus(delivery,payload,'webhook');
     check(await adminDb.from('delivery_events').update({delivery_id:delivery.id}).eq('event_key',key));
     // Compact callbacks omit codes. Read the existing trip immediately after recovery.
     if(attemptId && !payload.metrics?.otp) {
       try {await applyStatus(delivery,await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(payload.tripId)+'/status'}),'sync');} catch { /* The scheduled sync retries this read. */ }
     }
   } else {
     const returnCollection = check(await adminDb.from('return_collections').select('*').eq('trip_id',payload.tripId).maybeSingle());
     if(returnCollection) {
       const otp=payload.metrics?.otp;
       const codes:any={};
       if(/^[0-9]{4}$/.test(String(otp?.startTrip ?? ''))) codes.start_code=String(otp.startTrip);
       if(/^[0-9]{4}$/.test(String(otp?.endTrip ?? ''))) codes.end_code=String(otp.endTrip);
       if(Object.keys(codes).length) {
         check(await adminDb.from('return_collections').update(codes).eq('return_id',returnCollection.return_id));
       }
       const status=providerStatus(payload);
       if(status) {
         check(await adminDb.rpc('apply_return_collection_status',{p_return_id:returnCollection.return_id,p_status:status}));
       }
       if(!payload.metrics?.otp) {
         try {
           const snapshot=await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(payload.tripId)+'/status'});
           const snapOtp=snapshot?.metrics?.otp;
           const snapCodes:any={};
           if(/^[0-9]{4}$/.test(String(snapOtp?.startTrip ?? ''))) snapCodes.start_code=String(snapOtp.startTrip);
           if(/^[0-9]{4}$/.test(String(snapOtp?.endTrip ?? ''))) snapCodes.end_code=String(snapOtp.endTrip);
           if(Object.keys(snapCodes).length) {
             check(await adminDb.from('return_collections').update(snapCodes).eq('return_id',returnCollection.return_id));
           }
           const snapStatus=providerStatus(snapshot);
           if(snapStatus) {
             check(await adminDb.rpc('apply_return_collection_status',{p_return_id:returnCollection.return_id,p_status:snapStatus}));
           }
         } catch { /* Periodic polling will catch it */ }
       }
     }
   }
   return json({ok:true});
 } catch {return json({error:'Unable to persist courier event'},500);}
});
