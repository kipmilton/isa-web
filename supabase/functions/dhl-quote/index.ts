import { securityGate } from "../_shared/security.ts";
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
  const security=await securityGate(req,adminDb,'dhl-quote',corsHeaders);
  if(security.response)return security.response;
  const body=await req.json(),destination=postalAddress(body.destination);
  if(!Array.isArray(body.items) || !body.items.length || body.items.length>50) return json({error:'Cart items required'},400);
  const ids=body.items.map((i:any)=>i.product_id);
  if(ids.some((id:any)=>typeof id!=='string' || !/^[0-9a-f-]{36}$/i.test(id)))return json({error:'Invalid cart'},400);
  const products=await adminDb.from('products').select('id,vendor_id,price,status,is_active,banned,stock_quantity,weight_kg,length_cm,width_cm,height_cm').in('id',ids);
  if(products.error)throw Error('DHL_CATALOG_UNAVAILABLE');
  const groups=new Map<string,any[]>(),quantities=new Map<string,number>();
  for(const item of body.items){
   const p=products.data?.find((p:any)=>p.id===item.product_id);
   if(!p?.vendor_id || p.status!=='approved' || !p.is_active || p.banned || !Number.isInteger(item.quantity) || item.quantity<1 || item.quantity>99) return json({error:'A cart product is unavailable'},400);
   quantities.set(p.id,(quantities.get(p.id)||0)+item.quantity);
   if(p.stock_quantity==null || quantities.get(p.id)!>Number(p.stock_quantity))return json({error:'Not enough stock'},409);
   groups.set(p.vendor_id,[...(groups.get(p.vendor_id)||[]),{product:p,quantity:item.quantity}]);
  }
  const parcels=[];
  for(const [vendorId,items] of groups){
   if(body.preview!==true && items.some(({product}:any)=>['weight_kg','length_cm','width_cm','height_cm'].some(key=>!Number.isFinite(Number(product[key])) || Number(product[key])<=0))) {
    return json({error:'The vendor must add packed parcel weight and dimensions before DHL checkout.',code:'DHL_MEASUREMENTS_REQUIRED'},409);
   }
   const pickup=await adminDb.from('vendor_pickup_locations').select('id,dhl_address').eq('vendor_id',vendorId).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).maybeSingle();
   if(pickup.error || !pickup.data)return json({error:'Vendor pickup address is unavailable'},409);
   const origin=postalAddress(pickup.data.dhl_address);
   const quote=await quoteDhl({origin,destination,items,shippingDateTime:nextDhlShippingTime(),declaredValue:items.reduce((n,i)=>n+Number(i.product.price)*i.quantity,0)});
   const payable=body.preview!==true && quote.rates.every((r:any)=>r.sandbox===false);
   const rates=quote.rates;
   let estimateId;
   if(payable){
    const selected=[...rates].sort((a,b)=>a.fee-b.fee)[0];
    const saved=await adminDb.from('delivery_estimates').insert({customer_id:user.id,vendor_id:vendorId,courier_provider:'dhl',pricing_policy:'dhl_account_rate',currency:'KES',fee_kes:selected.fee,
     pickup_snapshot:{id:pickup.data.id,dhl_address:origin},pickup_address:[origin.street,origin.city,origin.postalCode].join(', '),dropoff_address:[destination.street,destination.city,destination.postalCode,destination.countryCode].join(', '),
     shipping_zone:destination.countryCode==='KE'?'rest_of_kenya':'international',shipping_destination:destination,dhl_quote:{...selected,origin,destination,items,customsReviewRequired:destination.countryCode!=='KE',dutiesPayer:'recipient',expiresAt:new Date(Date.now()+15*60000).toISOString()}}).select('id').single();
    if(saved.error){
      console.error('[dhl-quote save error]', saved.error);
      throw Error('DHL_SAVE_QUOTE_FAILED: ' + saved.error.message);
    }
    estimateId=saved.data.id;
   }
   parcels.push({vendorId,rates,packages:quote.packages,payable,estimateId});
  }
  // Preview calls stay non-payable.
  return json({preview:!parcels.every(p=>p.payable),payable:parcels.every(p=>p.payable),parcels});
 }catch(error){
  console.error('[dhl-quote error]', error);
  const code=error instanceof DhlRateError?error.code:error instanceof Error?error.message:'DHL_UNAVAILABLE';
  if(code==='Unauthorized')return json({error:'Please sign in again'},401);
  const message = error instanceof Error ? error.message : 'Delivery rates are temporarily unavailable. Please try again.';
  return json({error:message,code},503);
 }
});
