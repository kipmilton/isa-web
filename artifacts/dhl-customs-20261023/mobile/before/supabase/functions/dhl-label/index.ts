import {authenticated,json,corsHeaders} from '../_shared/littleCab/http.ts';
import {adminDb} from '../_shared/littleCab/client.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try {
  const actor=await authenticated(req);
  const access=await actor.client.rpc('admin_delivery_list_v2',{p_search:'',p_offset:0,p_attention:false});
  if(access.error)return json({error:'Admin access required'},403);
  const {deliveryId}=await req.json();
  if(!/^[0-9a-f-]{36}$/i.test(deliveryId || ''))return json({error:'Invalid delivery'},400);
  const delivery=await adminDb.from('deliveries').select('order_id,vendor_id,courier_reference').eq('id',deliveryId).eq('courier_provider','dhl').single();
  if(delivery.error)return json({error:'DHL shipment not found'},404);
  const attempts=await adminDb.from('dhl_booking_attempts').select('response_payload').eq('order_id',delivery.data.order_id).eq('vendor_id',delivery.data.vendor_id).order('created_at',{ascending:false}).limit(10);
  if(attempts.error)throw Error('Label lookup failed');
  const attempt=attempts.data?.find((a:any)=>a.response_payload?.shipmentTrackingNumber===delivery.data.courier_reference);
  const label=attempt?.response_payload?.documents?.find((d:any)=>d.typeCode==='label' && d.imageFormat==='PDF');
  if(typeof label?.content!=='string' || label.content.length>20_000_000)return json({error:'No saved DHL label. Retrieve it from your DHL account.'},404);
  // Admin-only: labels can include the recipient's private phone/address.
  return json({content:label.content,filename:'DHL-'+delivery.data.courier_reference+'.pdf'});
 }catch(e){return json({error:e instanceof Error && e.message==='Unauthorized'?'Sign in to continue':'Could not retrieve DHL label'},e instanceof Error && e.message==='Unauthorized'?401:503);}
});
