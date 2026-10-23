import { recoverCallback } from '../_shared/littleCab/recovery.ts';
import { syncDhlDeliveries } from '../_shared/shipping/tracking.ts';
import { reconcilePayment } from '../_shared/littleCab/payment.ts';
import { adminDb,callLittleCab } from '../_shared/littleCab/client.ts';
import { check,applyStatus,replayEvents } from '../_shared/littleCab/automation.ts';
import { json,requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret')) return json({error:'Unauthorized'},401);
 try {
   await syncDhlDeliveries();
   const pendingPayments=check(await adminDb.rpc('delivery_payment_candidates'));
   const payments=await Promise.all((pendingPayments || []).map(async (tx:any)=>{
     try {await reconcilePayment(adminDb,tx);return {id:tx.id,ok:true};}
     catch {return {id:tx.id,ok:false};}
   }));
   // Retry persisted callback recovery independently of the original HTTP response.
   const orphaned=check(await adminDb.rpc('pending_little_cab_recoveries'));
   for(const event of orphaned || []) {
     try {
       const recovered=await recoverCallback(adminDb,event);
       if(recovered) {await applyStatus(recovered,event.payload,'webhook');check(await adminDb.from('delivery_events').update({delivery_id:recovered.id}).eq('id',event.id));}
     } catch { /* Keep uncertain/mismatched events for admin reconciliation. */ }
   }
   const deliveries=check(await adminDb.rpc('delivery_code_sync_candidates'));
   const results=await Promise.all((deliveries || []).map(async(delivery:any)=>{
     try {
       // Rotate even failed requests so a bad trip cannot starve the rest of the queue.
       check(await adminDb.from('deliveries').update({last_sync_at:new Date().toISOString()}).eq('id',delivery.id));
       const payload=await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(delivery.little_cab_trip_id)+'/status'});
       await applyStatus(delivery,payload,'sync');await replayEvents(delivery);
       check(await adminDb.from('vendor_fulfillments').update({booking_state:'booked',last_error:null}).eq('order_id',delivery.order_id).eq('vendor_id',delivery.vendor_id).in('booking_state',['submitted','needs_review']));
       return {id:delivery.id,ok:true};
     } catch {return {id:delivery.id,ok:false};}
   }));
   return json({ok:true,results,payments});
 } catch {return json({error:'Delivery sync failed'},500);}
});
