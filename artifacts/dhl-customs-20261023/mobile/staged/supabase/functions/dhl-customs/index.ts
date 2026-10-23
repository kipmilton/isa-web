import {authenticated,corsHeaders,json} from '../_shared/littleCab/http.ts';
import {adminDb} from '../_shared/littleCab/client.ts';
import {prepareCustoms} from '../_shared/shipping/customs.ts';
import {quoteDhl,nextDhlShippingTime} from '../_shared/shipping/dhlApi.ts';
const checked=(r:any)=>{if(r.error)throw Error(r.error.message);return r.data;};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try {
  const {client,user}=await authenticated(req);
  const guard=await client.rpc('admin_delivery_list_v2',{p_search:'',p_offset:0,p_attention:false});
  if(guard.error)return json({error:'Admin access required'},403);
  const body=await req.json();
  if(body.action==='list'){
   const estimates=checked(await adminDb.from('delivery_estimates').select('order_id,vendor_id,fee_kes,shipping_destination').eq('courier_provider','dhl').eq('shipping_zone','international').not('order_id','is',null).order('created_at',{ascending:false}).limit(300));
   const ids=[...new Set(estimates.map((e:any)=>e.order_id))];
   if(!ids.length)return json({rows:[]});
   const orders=checked(await adminDb.from('orders').select('id,order_number,payment_status,status').in('id',ids));
   const fulfillments=checked(await adminDb.from('vendor_fulfillments').select('order_id,vendor_id,acceptance,booking_state,last_error').in('order_id',ids).eq('acceptance','accepted'));
   const seen=new Set();
   return json({rows:estimates.flatMap((e:any)=>{
    const o=orders.find((o:any)=>o.id===e.order_id),f=fulfillments.find((f:any)=>f.order_id===e.order_id&&f.vendor_id===e.vendor_id),key=e.order_id+e.vendor_id;
    if(!o || !f || seen.has(key) || !['paid','completed'].includes(o.payment_status) || ['cancelled','refunded','delivered'].includes(o.status))return[];
    seen.add(key);return[{...e,...f,order_number:o.order_number}];
   })});
  }
  if(!['load','draft','approve'].includes(body.action) || ![body.orderId,body.vendorId].every(id=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id)))return json({error:'Invalid customs request'},400);
  const order=checked(await adminDb.from('orders').select('*').eq('id',body.orderId).single());
  const items=checked(await adminDb.from('order_items').select('*').eq('order_id',body.orderId).eq('vendor_id',body.vendorId));
  const fulfillment=checked(await adminDb.from('vendor_fulfillments').select('*').eq('order_id',body.orderId).eq('vendor_id',body.vendorId).single());
  const estimate=checked(await adminDb.from('delivery_estimates').select('*').eq('order_id',body.orderId).eq('vendor_id',body.vendorId).order('created_at',{ascending:false}).limit(1).single());
  if(fulfillment.acceptance!=='accepted' || estimate.courier_provider!=='dhl' || estimate.shipping_destination?.countryCode==='KE')return json({error:'An accepted international DHL order is required'},409);
  if(body.action==='load'){
   const review=checked(await adminDb.from('dhl_customs_reviews').select('*').eq('order_id',body.orderId).eq('vendor_id',body.vendorId).maybeSingle());
   const vendor=checked(await adminDb.from('profiles').select('first_name,last_name,brand_name,email,phone_number').eq('id',body.vendorId).single());
   const customer=checked(await adminDb.from('profiles').select('first_name,last_name,email,phone_number').eq('id',order.user_id).single());
   const pickup=checked(await adminDb.from('vendor_pickup_locations').select('contact_name,contact_phone,dhl_address').eq('vendor_id',body.vendorId).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).maybeSingle());
   const products=checked(await adminDb.from('products').select('id,name,customs_description,hs_code,manufacturer_country').in('id',items.map((i:any)=>i.product_id)));
   const form=review?.form_data?.lines?review.form_data:{invoiceNumber:`${order.order_number}-${body.vendorId.slice(0,8)}`,invoiceDate:new Date().toISOString().slice(0,10),
    exporter:{name:vendor.brand_name || [vendor.first_name,vendor.last_name].filter(Boolean).join(' '),phone:pickup?.contact_phone||vendor.phone_number,email:vendor.email,address:pickup?.dhl_address || estimate.dhl_quote.origin,taxNumber:''},
    recipient:{name:order.recipient_name||[customer.first_name,customer.last_name].filter(Boolean).join(' '),phone:order.customer_phone||customer.phone_number,email:customer.email,address:order.delivery_destination,taxNumber:''},
    lines:items.map((i:any)=>{const p=products.find((p:any)=>p.id===i.product_id),q=estimate.dhl_quote.items.find((q:any)=>q.product.id===i.product_id);return {order_item_id:i.id,name:p?.name,description:p?.customs_description||'',hsCode:p?.hs_code||'',manufacturerCountry:p?.manufacturer_country||'',netWeightKg:'',weight_kg:q?.product.weight_kg,length_cm:q?.product.length_cm,width_cm:q?.product.width_cm,height_cm:q?.product.height_cm};}),confirmed:false,absorbExtraCost:false};
   return json({form,items,orderNumber:order.order_number,paidFee:estimate.fee_kes,status:review?.status||'pending',bookingState:fulfillment.booking_state});
  }
  let payload=null;
  if(body.action==='approve'){
   const customs=prepareCustoms(body.form,order,items,estimate.dhl_quote.items);
   if(Number(estimate.fee_kes)>0)(customs.exportDeclaration as any).additionalCharges=[{typeCode:'freight',value:Number(estimate.fee_kes),caption:'Shipping paid at checkout'}];
   const fresh=await quoteDhl({origin:customs.exporter.address,destination:customs.recipient.address,items:customs.items,shippingDateTime:nextDhlShippingTime(),declaredValue:customs.declaredValue});
   const rate=fresh.rates.filter((r:any)=>r.sandbox===false).sort((a:any,b:any)=>a.fee-b.fee)[0];
   if(!rate)throw Error('A fresh production DHL rate is required');
   if(rate.fee>Number(estimate.fee_kes)+0.01 && body.form.absorbExtraCost!==true)return json({error:`DHL now quotes KSh ${rate.fee}; the customer paid KSh ${estimate.fee_kes}. Confirm MyPlug covers the extra cost before booking.`,rateFee:rate.fee},409);
   payload={...customs,productCode:rate.productCode,rateFee:rate.fee,rateExpiresAt:new Date(Date.now()+15*60000).toISOString(),absorbExtraCost:body.form.absorbExtraCost===true};
  }
  checked(await adminDb.rpc('save_dhl_customs_review',{p_order_id:body.orderId,p_vendor_id:body.vendorId,p_estimate_id:estimate.id,p_actor:user.id,p_form:body.form,p_payload:payload}));
  return json({ok:true,queued:payload!==null});
 }catch(e){const message=e instanceof Error?e.message:'Customs review failed';return json({error:message},message==='Unauthorized'?401:400);}
});
