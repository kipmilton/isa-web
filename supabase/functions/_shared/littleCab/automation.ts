import { adminDb,callLittleCab,getLittleCabToken } from './client.ts';
import { coordinates,kenyaPhone,pickupPhone,providerStatus,trackingUrl,vehicleEstimate,normalizeCourierPayload } from './contracts.ts';
import { deliveryRecipient } from './recipient.ts';
import { processDhlBooking } from '../shipping/booking.ts';
export function check(result:any) { if(result.error) throw new Error(result.error.message); return result.data; }
export async function applyStatus(delivery:any,payload:any,source:'webhook'|'sync') {
  payload=normalizeCourierPayload(payload);
  const status=providerStatus(payload);
  if(!status) return;
  const url=trackingUrl(payload,Deno.env.get('LITTLE_CAB_TRACKING_URL_FIELD') || '',(Deno.env.get('LITTLE_CAB_TRACKING_HOSTS') || '').split(',').map(v=>v.trim()));
  check(await adminDb.rpc('apply_delivery_status',{p_delivery_id:delivery.id,p_status:status,p_payload:payload,p_source:source,p_tracking_url:url}));
}
export async function replayEvents(delivery:any) {
  const events=check(await adminDb.from('delivery_events').select('*').eq('trip_id',delivery.little_cab_trip_id).is('delivery_id',null).order('received_at'));
  for(const event of events || []) {
    await applyStatus(delivery,event.payload,'webhook');
    check(await adminDb.from('delivery_events').update({delivery_id:delivery.id}).eq('id',event.id));
  }
}
export async function processBooking(job:any, testRoute?: { pickupLat:number; pickupLng:number; dropoffLat:number; dropoffLng:number; phone:string }) {
  let submitted=false;
  const update=async(patch:any)=>check(await adminDb.from('vendor_fulfillments').update({...patch,updated_at:new Date().toISOString()}).eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).eq('attempt_id',job.attempt_id).select());
  try {
    const existing=check(await adminDb.from('deliveries').select('*').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).maybeSingle());
    if(existing) { await update({booking_state:'booked',parcel_status:existing.status}); if(existing.little_cab_trip_id) await replayEvents(existing); return; }
    const order=check(await adminDb.from('orders').select('*').eq('id',job.order_id).single());
    const shippingQuote=check(await adminDb.from('delivery_estimates').select('*').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).order('created_at',{ascending:false}).limit(1).maybeSingle());
    if(shippingQuote?.courier_provider==='fargo') {await update({booking_state:'blocked',last_error:'Manual Fargo booking required. Record the courier reference in admin.'});return;}
    if(shippingQuote?.courier_provider==='dhl') {await processDhlBooking(job,order,shippingQuote);return;}
    if(Deno.env.get('LITTLE_CAB_VEHICLE_TYPE')!=='TESTING') {
      const cutoff=Date.parse(Deno.env.get('LITTLE_CAB_LIVE_BOOKINGS_FROM') || '');
      const created=Date.parse(order.created_at || '');
      if(!Number.isFinite(cutoff) || !Number.isFinite(created) || created<cutoff) {
        await update({booking_state:'blocked',last_error:'Order predates live dispatch activation or activation date is missing. Admin must reconcile and arrange delivery manually.'}); return;
      }
    }
    const proof=check(await adminDb.from('delivery_payment_confirmations').select('order_id').eq('order_id',job.order_id).single());
    if(!proof || !['completed','paid'].includes(order.payment_status) || ['cancelled','refunded','delivered'].includes(order.status)) throw new Error('Order is not eligible for dispatch');
    if(order.fulfillment_method==='pickup') {await update({booking_state:'pickup'});return;}
    const estimate=check(await adminDb.from('delivery_estimates').select('courier_provider').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).order('created_at',{ascending:false}).limit(1).maybeSingle());
    if(estimate?.courier_provider==='dhl') {
      await update({booking_state:'blocked',last_error:'DHL collection needs a confirmed shipping quote.'}); return;
    }
    const pickup=check(await adminDb.from('vendor_pickup_locations').select('*').eq('vendor_id',job.vendor_id).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).single());
    if (testRoute) {
      if (Deno.env.get('LITTLE_CAB_VEHICLE_TYPE') !== 'TESTING' || !coordinates(testRoute.pickupLat,testRoute.pickupLng) || !coordinates(testRoute.dropoffLat,testRoute.dropoffLng)) throw new Error('Invalid UAT route override');
      pickup.latitude=testRoute.pickupLat; pickup.longitude=testRoute.pickupLng;
      pickup.address='MyPlug UAT pickup'; pickup.contact_phone=kenyaPhone(testRoute.phone);
      order.delivery_location_lat=testRoute.dropoffLat; order.delivery_location_lng=testRoute.dropoffLng;
      order.delivery_location_address='MyPlug UAT drop-off'; order.customer_phone=kenyaPhone(testRoute.phone);
    }
    if(!coordinates(pickup.latitude,pickup.longitude) || !coordinates(order.delivery_location_lat,order.delivery_location_lng)) throw new Error('Valid pickup and delivery coordinates required');
    const vendor=check(await adminDb.from('profiles').select('brand_name,first_name,last_name,phone_number,email,avatar_url').eq('id',job.vendor_id).single());
    const customer=check(await adminDb.from('profiles').select('first_name,last_name,phone_number').eq('id',order.user_id).single());
    const items=check(await adminDb.from('order_items').select('quantity,product_name').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id));
    const corporateId=Deno.env.get('LITTLE_CAB_CORPORATE_ID'),vehicleType=Deno.env.get('LITTLE_CAB_VEHICLE_TYPE'),secret=Deno.env.get('LITTLE_CAB_WEBHOOK_SECRET');
    if(!corporateId || !vehicleType || !secret) throw new Error('Courier corporate account, vehicle and webhook configuration required');
    const recipient=deliveryRecipient(order,customer);
    const customerName=recipient.name;
    const callback=Deno.env.get('SUPABASE_URL')+'/functions/v1/little-cab-webhook?secret='+encodeURIComponent(secret)+'&attempt='+encodeURIComponent(job.attempt_id);
    const payload={type:'CORPORATE',driver:Deno.env.get('LITTLE_CAB_DRIVER_EMAIL') || '',
      rider:{mobileNumber:pickupPhone(pickup.contact_phone,vendor.phone_number),name:pickup.contact_name || vendor.brand_name || 'MyPlug Vendor',
        email:vendor.email || 'support@myplug.co.ke',picture:vendor.avatar_url?.startsWith('https://') ? vendor.avatar_url : 'https://www.myplug.co.ke/myplug-logo.png'},skipDrivers:[],
      vehicle:{type:vehicleType,details:{itemCarried:items.map((i:any)=>i.quantity+'x '+i.product_name).join(', ').slice(0,500),size:String(items.reduce((n:number,i:any)=>n+i.quantity,0)),recipientName:customerName,
      recipientMobile:kenyaPhone(order.customer_phone || customer.phone_number),recipientAddress:order.delivery_location_address || order.shipping_address?.street || '',contactPerson:customerName,
      deliveryNotes:['MyPlug '+order.order_number,recipient.instructions].filter(Boolean).join(' | ').slice(0,1000),typeOfAddress:'Home'}},
      pickUp:{latlng:pickup.latitude+','+pickup.longitude,address:pickup.address || ''},dropOff:{latlng:order.delivery_location_lat+','+order.delivery_location_lng,address:order.delivery_location_address || order.shipping_address?.street || ''},dropOffs:[],corporate:{corporateId}};
    const token=await getLittleCabToken(); // Auth/config failures before submission are safe to retry.
    // Recheck the real route server-side; never trust a browser-supplied fee or an old quote.
    if(vehicleType!=='TESTING') {
      if(Deno.env.get('LITTLE_CAB_LIVE_CONFIRMED')!=='true') {
        await update({booking_state:'blocked',last_error:'Live courier access is not configured. Admin must arrange delivery.'}); return;
      }
      const params=new URLSearchParams({from_latlng:payload.pickUp.latlng,to_latlng:payload.dropOff.latlng,mobile:payload.rider.mobileNumber});
      const quote=vehicleEstimate(await callLittleCab({method:'GET',path:'/service/ride/estimate?'+params,token}),Deno.env.get('LITTLE_CAB_ESTIMATE_VEHICLE_TYPE') || vehicleType);
      if(quote.maximum>2000) {
        await update({booking_state:'blocked',last_error:'Above KSh 2,000: countrywide courier must be arranged by admin. Do not book Little Cab.'}); return;
      }
    }
    const claimed=check(await adminDb.from('vendor_fulfillments').update({booking_state:'submitted',updated_at:new Date().toISOString()}).eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).eq('attempt_id',job.attempt_id).eq('booking_state','processing').select());
    if(!claimed?.length) return;
    // Persist correlation and the exact request before crossing the provider boundary.
    check(await adminDb.from('delivery_booking_attempts').insert({id:job.attempt_id,order_id:job.order_id,vendor_id:job.vendor_id,request_payload:payload}));
    submitted=true;
    const response=await callLittleCab({method:'POST',path:'/service/ride/request-ride',body:payload,extraHeaders:{'x-callback':callback},token,timeoutMs:120000});
    if(typeof response?.tripId!=='string' || !response.tripId.trim()) throw new Error('Booking response contained no trip ID');
    const deliveryId=check(await adminDb.rpc('recover_little_cab_trip',{p_order_id:job.order_id,p_vendor_id:job.vendor_id,p_trip_id:response.tripId,p_attempt_id:job.attempt_id}));
    const delivery=check(await adminDb.from('deliveries').select('*').eq('id',deliveryId).single());
    await update({booking_state:'booked',last_error:null});
    await applyStatus(delivery,{...response,tripStatus:response.tripStatus || 'ACCEPTED'},'sync');
    await replayEvents(delivery);
  } catch(error) {
    // A callback can recover the ride while the request itself returns an error.
    if(submitted && (error as any)?.tripId) {
      try {
        const tripId=(error as any).tripId;
        const snapshot=await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(tripId)+'/status'});
        const id=check(await adminDb.rpc('recover_little_cab_trip',{p_order_id:job.order_id,p_vendor_id:job.vendor_id,p_trip_id:tripId,p_attempt_id:job.attempt_id}));
        const recovered=check(await adminDb.from('deliveries').select('*').eq('id',id).single());
        await applyStatus(recovered,snapshot,'sync');
      } catch { /* Persisted callbacks or admin trip lookup can still reconcile this attempt. */ }
    }
    if(submitted) {
      const recovered=await adminDb.from('deliveries').select('id,little_cab_trip_id').eq('order_id',job.order_id).eq('vendor_id',job.vendor_id).maybeSingle();
      if(recovered.data?.little_cab_trip_id) {await update({booking_state:'booked',last_error:null});return;}
    }
    await update({booking_state:submitted?'needs_review':job.attempts>=5?'blocked':'queued',last_error:submitted?'Booking result unknown. Check Little Cab for an existing trip before retrying.':String((error as Error).message),next_attempt_at:new Date(Date.now()+60000*Math.min(job.attempts,5)).toISOString()});
  }
}
