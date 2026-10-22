import { domesticDestination } from '../_shared/shipping/destination.ts';
import { adminDb,callLittleCab,CourierError } from '../_shared/littleCab/client.ts';
import { coordinates,vehicleEstimate,pickupPhone,deliveryPricing } from '../_shared/littleCab/contracts.ts';
import { authenticated,corsHeaders,json } from '../_shared/littleCab/http.ts';
import { check } from '../_shared/littleCab/automation.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 let stage="authentication";
 try {
   const {user}=await authenticated(req);const body=await req.json();
   const zone=body.shippingZone || 'nairobi';
   if(!['nairobi','rest_of_kenya','international'].includes(zone)) return json({error:'Invalid delivery zone'},400);
   if(zone==='international') return json({error:'Request an international shipping quote before payment.',code:'INTERNATIONAL_QUOTE_REQUIRED'},409);
   let domestic;
   if(zone==='rest_of_kenya') {try{domestic=domesticDestination(body.destination);}catch{return json({error:'Choose a valid county, town and delivery address.'},400);}}
   if(domestic) body.dropoff={lat:domestic.latitude,lng:domestic.longitude,address:domestic.address};
   stage="pickup_lookup";
   const pickup=check(await adminDb.from('vendor_pickup_locations').select('*').eq('vendor_id',body.vendorId).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).single());
   if(!coordinates(pickup.latitude,pickup.longitude) || !coordinates(body.dropoff?.lat,body.dropoff?.lng)) return json({error:'Valid pickup and drop-off coordinates required'},400);
   if(domestic) {
     stage="save_estimate";
     const estimate=check(await adminDb.from('delivery_estimates').insert({vendor_id:body.vendorId,customer_id:user.id,cart_ref:body.cartRef || null,pickup_lat:pickup.latitude,pickup_lng:pickup.longitude,pickup_address:pickup.address,dropoff_lat:domestic.latitude,dropoff_lng:domestic.longitude,dropoff_address:domestic.address,fee_kes:2000,currency:'KES',raw_response:{source:'myplug_domestic_tariff'},courier_provider:'dhl',pricing_policy:'dhl_domestic_flat_2000',shipping_zone:zone,shipping_destination:domestic.destination,pickup_snapshot:pickup}).select('id').single());
     return json({estimateId:estimate.id,fee:2000,courierProvider:'dhl',pricingPolicy:'dhl_domestic_flat_2000',currency:'KES',etaMessage:'Arrival date confirmed after booking',shippingZone:zone,destination:domestic.destination});
   }
   // International addresses cannot masquerade as local quotes using 0,0.
   if(body.dropoff.lat < -5 || body.dropoff.lat > 5 || body.dropoff.lng < 33 || body.dropoff.lng > 43) return json({error:'Choose a Kenya destination, or request an international shipping quote.'},400);
   let mobile:string;
   try { mobile=pickupPhone(pickup.contact_phone); }
   catch {
     stage="vendor_profile";
     const profile=check(await adminDb.from('profiles').select('phone_number').eq('id',body.vendorId).maybeSingle());
     stage="vendor_contact";
     mobile=pickupPhone(profile?.phone_number);
   }
   const params=new URLSearchParams({from_latlng:pickup.latitude+','+pickup.longitude,to_latlng:body.dropoff.lat+','+body.dropoff.lng,mobile});
   // UAT dispatch uses TESTING, which is absent from the provider's quote list.
   // Production quotes default to the same category used for dispatch.
   const vehicle=Deno.env.get('LITTLE_CAB_ESTIMATE_VEHICLE_TYPE') || Deno.env.get('LITTLE_CAB_VEHICLE_TYPE') || '';
   if(!vehicle) return json({error:'Courier quote configuration is pending. Please contact support.'},503);
   stage="courier_request";
   const raw=await callLittleCab({method:'GET',path:'/service/ride/estimate?'+params.toString()});
   stage="quote_format";
   const quote=vehicleEstimate(raw,vehicle);
   const pricing=deliveryPricing(quote.maximum);
   const fee=pricing.fee;
   stage="save_estimate";
   const estimate=check(await adminDb.from('delivery_estimates').insert({vendor_id:body.vendorId,customer_id:user.id,cart_ref:body.cartRef || null,pickup_lat:pickup.latitude,pickup_lng:pickup.longitude,pickup_address:pickup.address,
     dropoff_lat:body.dropoff.lat,dropoff_lng:body.dropoff.lng,dropoff_address:String(body.dropoff.address || '').slice(0,500),fee_kes:fee,currency:'KES',raw_response:raw,courier_provider:pricing.courierProvider,pricing_policy:pricing.pricingPolicy,source_fee_kes:quote.maximum,shipping_zone:zone,shipping_destination:{countryCode:'KE',country:'Kenya',street:String(body.dropoff.address || '').slice(0,500)},pickup_snapshot:{...pickup,contact_phone:mobile}}).select('id').single());
   return json({estimateId:estimate.id,...pricing,currency:'KES',shippingZone:zone,destination:{countryCode:'KE',country:'Kenya',street:String(body.dropoff.address || '').slice(0,500)}});
 } catch(error) {
   const unauthorized=(error as Error).message==='Unauthorized';
   const messages:Record<string,string>={
     authentication:'Please sign in again to request a delivery quote.',
     pickup_lookup:'This vendor?s pickup location is unavailable. Please contact support.',
     vendor_profile:'Unable to load the vendor contact. Please try again or contact support.',
     vendor_contact:'The vendor needs to save a valid pickup phone in Vendor Settings before delivery can be quoted.',
     courier_request:'The courier quote service is unavailable. Please try again shortly.',
     quote_format:'The courier did not return a valid price for the configured delivery category. Please contact support.',
     save_estimate:'Unable to save the delivery quote. Please try again or contact support.'
   };
   // Log only a stage identifier; provider errors may contain personal data or secrets.
   console.error('[little-cab-estimate]',{stage,code:unauthorized?'UNAUTHORIZED':error instanceof CourierError ? error.code : 'QUOTE_FAILED',
     ...(error instanceof CourierError ? {courierHttpStatus:error.httpStatus} : {}),
     timeout:error instanceof Error && (error.name==='TimeoutError' || error.name==='AbortError')});
   return json({error:messages[stage],code:unauthorized?'UNAUTHORIZED':'QUOTE_'+stage.toUpperCase()},unauthorized?401:503);
 }
});
