import { securityGate } from "../_shared/security.ts";
import { authenticated, corsHeaders, json } from '../_shared/littleCab/http.ts';
import { adminDb } from '../_shared/littleCab/client.ts';
import { ALL_FARGO_BRANCHES, calculateFargoFee } from '../_shared/shipping/fargoTariffs.ts';
Deno.serve(async req => {
 if (req.method === 'OPTIONS') return new Response('ok', {headers:corsHeaders});
 if (req.method !== 'POST') return json({error:'Method not allowed'},405);
 try {
  const {user}=await authenticated(req);
  const security=await securityGate(req,adminDb,'fargo-quote',corsHeaders);
  if(security.response)return security.response;
  const body=await req.json();
  const branch=ALL_FARGO_BRANCHES.find(b=>b.name.toLowerCase()===String(body.branchName || '').toLowerCase());
  if(!branch || !Array.isArray(body.items) || !body.items.length || body.items.length>50) return json({error:'Valid Fargo branch and cart required'},400);
  const street=String(body.street || '').trim();
  if(street.length<3 || street.length>300) return json({error:'Delivery address required'},400);
  const ids=body.items.map((i:any)=>i.product_id);
  if(ids.some((id:any)=>typeof id!=='string' || !/^[0-9a-f-]{36}$/i.test(id))) return json({error:'Invalid cart'},400);
  const products=await adminDb.from('products').select('id,vendor_id,price,status,is_active,banned,stock_quantity,weight_kg').in('id',ids);
  if(products.error)throw Error('Unable to verify cart products');
  const groups=new Map<string,any[]>();
  const quantities=new Map<string,number>();
  for(const item of body.items){
   const p=products.data?.find((p:any)=>p.id===item.product_id);
   if(!p?.vendor_id || p.status!=='approved' || p.is_active!==true || p.banned || !Number.isInteger(item.quantity) || item.quantity<1 || item.quantity>99) return json({error:'A cart product is unavailable'},409);
   quantities.set(p.id,(quantities.get(p.id)||0)+item.quantity);
   if(p.stock_quantity==null || quantities.get(p.id)!>Number(p.stock_quantity))return json({error:'Not enough stock'},409);
   if(!Number.isFinite(Number(p.weight_kg)) || Number(p.weight_kg)<=0)return json({error:'The vendor must add parcel weight before Fargo checkout.'},409);
   groups.set(p.vendor_id,[...(groups.get(p.vendor_id)||[]),{product:p,quantity:item.quantity}]);
  }
  const destination={countryCode:'KE',country:'Kenya',county:branch.county,state:branch.county,town:branch.name,city:branch.name,street};
  const parcels=[];
  for(const [vendorId,items] of groups){
   const weight=items.reduce((sum,i)=>sum+Number(i.product.weight_kg)*i.quantity,0);
   const fare=calculateFargoFee(branch,weight);
   const pickup=await adminDb.from('vendor_pickup_locations').select('id,address,county,label').eq('vendor_id',vendorId).eq('is_active',true).order('is_primary',{ascending:false}).limit(1).maybeSingle();
   if(pickup.error || !pickup.data)return json({error:'Vendor pickup address is unavailable'},409);
   const saved=await adminDb.from('delivery_estimates').insert({customer_id:user.id,vendor_id:vendorId,courier_provider:'fargo',pricing_policy:'fargo_standard_rate',currency:'KES',fee_kes:fare.roundedTotal,
    shipping_zone:'rest_of_kenya',shipping_destination:destination,pickup_address:pickup.data.address,pickup_snapshot:pickup.data,dropoff_address:[street,branch.name,branch.county,'Kenya'].join(', '),
    dhl_quote:{provider:'fargo',branch:branch.name,weightKg:weight,items,expiresAt:new Date(Date.now()+86400000).toISOString()}}).select('id').single();
   if(saved.error || !saved.data?.id)throw Error('Unable to save Fargo quote. Please try again.');
   parcels.push({vendorId,estimateId:saved.data.id,fee:fare.roundedTotal});
  }
  return json({payable:true,currency:'KES',destination,parcels,total:parcels.reduce((sum,p)=>sum+p.fee,0)});
 }catch(error){return json({error:error instanceof Error?error.message:'Fargo quote unavailable'},error instanceof Error && error.message==='Unauthorized'?401:503);}
});
