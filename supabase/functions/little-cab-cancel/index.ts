import { adminDb,callLittleCab } from '../_shared/littleCab/client.ts';
import { authenticated,corsHeaders,json } from '../_shared/littleCab/http.ts';
import { check,applyStatus } from '../_shared/littleCab/automation.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 try {
   const {user}=await authenticated(req);const {deliveryId,reason}=await req.json();
   const delivery=check(await adminDb.from('deliveries').select('*').eq('id',deliveryId).single());
   if(delivery.customer_id!==user.id) return json({error:'Forbidden'},403);
   if(!delivery.little_cab_trip_id) return json({error:'Contact support to cancel this parcel'},409);
   const path='/service/ride/'+encodeURIComponent(delivery.little_cab_trip_id);
   const current=await callLittleCab({method:'GET',path:path+'/status'});
   const status=String(current.tripStatus || current.status?.tripStatus || '').toUpperCase();
   if(!['ACCEPTED','ARRIVED'].includes(status)) return json({error:'The courier cannot cancel this parcel at its current stage'},409);
   await callLittleCab({method:'POST',path:path+'/cancel',body:{reason:String(reason || 'Cancelled by customer').slice(0,300)}});
   await applyStatus(delivery,{tripStatus:'CANCELLED'},'sync');
   return json({ok:true});
 } catch {return json({error:'Cancellation could not be confirmed. Refresh the delivery status before trying again.'},502);}
});
