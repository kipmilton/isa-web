import { authenticated,corsHeaders,json } from '../_shared/littleCab/http.ts';
import { adminDb } from '../_shared/littleCab/client.ts';
import { postalAddress } from '../_shared/shipping/parcel.ts';
import { quoteDhl,nextDhlShippingTime } from '../_shared/shipping/dhlApi.ts';
import { DhlRateError } from '../_shared/shipping/myDhl.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try {
  const {user}=await authenticated(req);
  const body=await req.json(),destination=postalAddress(body.destination);
  if(!Array.isArray(body.items) || !body.items.length || body.items.length>50) return json({error:'Cart items required'},400);
  const ids=body.items.map((i:any)=>i.product_id);
  if(new Set(ids).size!==ids.length || ids.some((id:any)=>typeof id!=='string' || !/^[0-9a-f-]{36}$/i.test(id)))return json({error:'Invalid cart'},400);
  const products=await adminDb.from('products').select('id,vendor_id,price,status,is_active,weight_kg,length_cm,width_cm,height_cm').in('id',ids);
  if(products.error)throw Error('DHL_CATALOG_UNAVAILABLE');
  const groups=new Map<string,any[]>();
  for(const item of body.items){
   const p=products.data?.find((p:any)=>p.id===item.product_id);
   if(!p?.vendor_id || p.status!=='approved' || !p.is_active || !Number.isInteger(item.quantity) || item.quantity<1 || item.quantity>99) return json({error:'A cart product is unavailable'},400);
   groups.set(p.vendor_id,[...(groups.get(p.vendor_id)||[]),{product:p,quantity:item.quantity}]);
  }
  const parcels=[];
  const activation=await adminDb.from('app_settings').select('value').eq('key','dhl_booking_enabled').maybeSingle();
  for(const [vendorId,items] of groups){
   const pickup=await adminDb.from('vendor_pickup_locations').select('id,dhl_address').eq('vendor_id',vendorId).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).maybeSingle();
   if(pickup.error || !pickup.data)return json({error:'Vendor pickup address is unavailable'},409);
   const origin=postalAddress(pickup.data.dhl_address);
   const quote=await quoteDhl({origin,destination,items,shippingDateTime:nextDhlShippingTime(),declaredValue:items.reduce((n,i)=>n+Number(i.product.price)*i.quantity,0)});
   const payable=body.preview!==true && !activation.error && activation.data?.value==='true' && Deno.env.get('DHL_BOOKING_ENABLED')==='true' && Deno.env.get('DHL_CHECKOUT_ENABLED')==='true' && quote.rates.every((r:any)=>!r.sandbox) && destination.countryCode==='KE';
   let estimateId;
   if(payable){
    const selected=[...quote.rates].sort((a,b)=>a.fee-b.fee)[0];
    const saved=await adminDb.from('delivery_estimates').insert({customer_id:user.id,vendor_id:vendorId,courier_provider:'dhl',pricing_policy:'dhl_account_rate',currency:'KES',fee_kes:selected.fee,
     pickup_snapshot:{id:pickup.data.id,dhl_address:origin},pickup_address:[origin.street,origin.city,origin.postalCode].join(', '),dropoff_address:[destination.street,destination.city,destination.postalCode,destination.countryCode].join(', '),
     shipping_zone:'rest_of_kenya',shipping_destination:destination,dhl_quote:{...selected,origin,destination,items,expiresAt:new Date(Date.now()+15*60000).toISOString()}}).select('id').single();
    if(saved.error)throw Error('DHL_SAVE_QUOTE_FAILED');estimateId=saved.data.id;
   }
   parcels.push({vendorId,...quote,payable,estimateId});
  }
  // Preview only until DHL account rates, service codes, customs and pickup are approved.
  return json({preview:!parcels.every(p=>p.payable),payable:parcels.every(p=>p.payable),parcels});
 }catch(error){
  const code=error instanceof DhlRateError?error.code:error instanceof Error?error.message:'DHL_UNAVAILABLE';
  if(code==='Unauthorized')return json({error:'Please sign in again'},401);
  const safe=/^DHL_[A-Z_]+$/.test(code)?code:'DHL_UNAVAILABLE';
  return json({error:safe==='DHL_NOT_CONFIGURED'?'DHL API access is pending. Request a shipping quote in Help & Support.':safe==='DHL_POSTAL_ADDRESS_REQUIRED'?'Complete the vendor pickup and customer postal addresses.':'Could not fetch a DHL quote. Please contact support.',code:safe},503);
 }
});
