import { adminDb } from '../littleCab/client.ts';
import { buildDhlShipment,createDhlShipment,nextDhlShippingTime,dhlEnvironment } from './dhlApi.ts';
import { dhlAccessConfigured } from './myDhl.ts';
export async function processDhlBooking(job:any,order:any,estimate:any) {
 const checked=(r:any)=>{if(r.error)throw Error('DHL_DATABASE_ERROR');return r.data;};
 const update=async(patch:any)=>checked(await adminDb.from('vendor_fulfillments').update({...patch,updated_at:new Date().toISOString()}).eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).eq('attempt_id',job.attempt_id));
 let submitted=false;
 try {
  const country=estimate.shipping_destination?.countryCode || estimate.dhl_quote?.destination?.countryCode;
  if(country && country!=='KE') {
   await update({booking_state:'blocked',last_error:'International DHL shipment: manual admin booking required. Do not submit an automated booking.'});return;
  }
  if(!dhlAccessConfigured() || dhlEnvironment()!=='production' || Deno.env.get('DHL_BOOKING_ENABLED')!=='true') {
   await update({booking_state:'blocked',last_error:'DHL API activation pending. Admin follow-up required.'});return;
  }
  const fulfillment=checked(await adminDb.from('vendor_fulfillments').select('acceptance').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).single());
  const proof=checked(await adminDb.from('delivery_payment_confirmations').select('order_id').eq('order_id',job.order_id).maybeSingle());
  if(fulfillment.acceptance!=='accepted' || !proof || !['paid','completed'].includes(order.payment_status) || ['cancelled','refunded','delivered'].includes(order.status) || order.fulfillment_method==='pickup')throw Error('DHL_ORDER_NOT_ELIGIBLE');
  let data=estimate.dhl_quote;
  if(estimate.pricing_policy!=='dhl_account_rate' || data?.sandbox!==false || !data.productCode || !data.origin || !data.destination || !data.items)throw Error('DHL_CONFIRMED_QUOTE_REQUIRED');
  let customs;
  if(data.destination.countryCode!=='KE') {
   const review=checked(await adminDb.from('dhl_customs_reviews').select('*').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).maybeSingle());
   if(review?.status!=='approved' || review.estimate_id!==estimate.id || !review.approved_payload?.confirmed)throw Error('DHL_CUSTOMS_REVIEW_REQUIRED');
   customs=review.approved_payload;
   if(!customs.rateExpiresAt || Date.parse(customs.rateExpiresAt)<=Date.now())throw Error('DHL_CUSTOMS_RATE_EXPIRED');
   data={...data,origin:customs.exporter.address,destination:customs.recipient.address,items:customs.items,productCode:customs.productCode};
  }
  if(!Array.isArray(data.items) || !data.items.length || data.items.some((item:any)=>['weight_kg','length_cm','width_cm','height_cm'].some(key=>!Number.isFinite(Number(item.product?.[key])) || Number(item.product[key])<=0)))throw Error('DHL_MEASUREMENTS_REQUIRED');
  const pickup=checked(await adminDb.from('vendor_pickup_locations').select('contact_name,contact_phone').eq('vendor_id',job.vendor_id).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).single());
  const customer=checked(await adminDb.from('profiles').select('first_name,last_name,phone_number').eq('id',order.user_id).single());
  const vendor=checked(await adminDb.from('profiles').select('brand_name,first_name,last_name,phone_number,email').eq('id',job.vendor_id).single());
  const payload=buildDhlShipment({origin:data.origin,destination:data.destination,items:data.items,customs,productCode:data.productCode,shippingDateTime:nextDhlShippingTime(),reference:order.order_number,
   accountNumber:Deno.env.get('DHL_ACCOUNT_NUMBER')!,shipper:{name:pickup.contact_name || vendor.brand_name || vendor.first_name,company:vendor.brand_name,phone:pickup.contact_phone || vendor.phone_number,email:vendor.email},
   receiver:{name:order.recipient_name || [customer.first_name,customer.last_name].filter(Boolean).join(' '),phone:order.customer_phone || customer.phone_number}});
  // Rate snapshot is immutable. Reconcile changed parcel sizes with admin before booking.
  checked(await adminDb.from('dhl_booking_attempts').insert({id:job.attempt_id,order_id:job.order_id,vendor_id:job.vendor_id,request_payload:payload}));
  const claim=checked(await adminDb.from('vendor_fulfillments').update({booking_state:'submitted'}).eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).eq('attempt_id',job.attempt_id).eq('booking_state','processing').select('order_id'));
  if(!claim.length)return;
  submitted=true;
  const response=await createDhlShipment(payload,job.attempt_id);
  // Save provider evidence first, even if linking fails afterwards.
  checked(await adminDb.from('dhl_booking_attempts').update({response_payload:response}).eq('id',job.attempt_id));
  if(!/^\d{10}$/.test(response?.shipmentTrackingNumber || ''))throw Error('DHL_WAYBILL_MISSING');
  checked(await adminDb.rpc('complete_dhl_booking',{p_attempt_id:job.attempt_id,p_waybill:response.shipmentTrackingNumber}));
  if(typeof response.dispatchConfirmationNumber!=='string' || !response.dispatchConfirmationNumber.trim())await update({booking_state:'needs_review',last_error:'DHL waybill created; collection confirmation missing. Admin must confirm pickup with DHL.'});
 } catch(error) {
  const code=error instanceof Error && /^DHL_[A-Z_]+$/.test(error.message)?error.message:'DHL_BOOKING_FAILED';
  await update({booking_state:submitted?'needs_review':'blocked',last_error:submitted?'DHL result unknown. Reconcile the shipment reference before retrying.':code});
 }
}
