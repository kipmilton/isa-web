import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
function load(path,mocks={},globals={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,URL,URLSearchParams,Response,console,...globals,require(name){assert.ok(name in mocks,name);return mocks[name];}});return exports;
}
const locations=load('supabase/functions/_shared/shipping/locations.ts');
const destination=load('supabase/functions/_shared/shipping/destination.ts',{'./locations.ts':locations});
const domestic={countryCode:'KE',county:'Mombasa',town:'Bamburi',postalCode:'80101',street:'Building 12, main gate'};
test('domestic destination uses the catalog postal code and coordinates, not client coordinates',()=>{
 const d=destination.domesticDestination({...domestic,latitude:0,longitude:0});
 assert.equal(d.latitude,-4);assert.equal(d.longitude,39.7167);assert.equal(d.destination.postalCode,'80101');assert.match(d.address,/Building 12/);
 for(const extra of [{town:'Invented town'},{postalCode:'00100'},{county:'Invalid'},{street:''}])assert.throws(()=>destination.domesticDestination({...domestic,...extra}));
});
function endpoint(){let handler,saved,reads=0;const db={from(table){const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,insert:value=>{saved=value;return q;},single:async()=>({data:table==='vendor_pickup_locations'?{latitude:-1.2,longitude:36.9,address:'Pickup'}:{id:'quote'}})};return q;}};
 load('supabase/functions/little-cab-estimate/index.ts',{
 '../_shared/shipping/destination.ts':destination,
 '../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async()=>{reads++;throw Error('Domestic DHL must not depend on Little Cab');}},
 '../_shared/littleCab/contracts.ts':{coordinates:(a,b)=>Number.isFinite(a)&&Number.isFinite(b)},
 '../_shared/littleCab/automation.ts':{check:r=>{if(r.error)throw r.error;return r.data;}},
 '../_shared/littleCab/http.ts':{authenticated:async()=>({user:{id:'customer'}}),corsHeaders:{},json:(body,status=200)=>({body,status})},
 },{Deno:{serve:fn=>handler=fn}});
 return{call:body=>handler({method:'POST',json:async()=>body}),stats:()=>({saved,reads})};
}
test('domestic DHL cannot charge a fixed fee while account rates are unavailable',async()=>{
 const api=endpoint(),r=await api.call({vendorId:'vendor',shippingZone:'rest_of_kenya',destination:domestic,dropoff:{lat:0,lng:0},fee:1,courierProvider:'little_cab'});
 assert.equal(r.status,503);assert.equal(r.body.code,'DHL_QUOTE_REQUIRED');assert.equal(api.stats().reads,0);assert.equal(api.stats().saved,undefined);
});
test('invalid domestic and international destinations cannot become payable placeholder quotes',async()=>{
 const api=endpoint();assert.equal((await api.call({shippingZone:'international'})).status,409);
 assert.equal((await api.call({shippingZone:'rest_of_kenya',destination:{...domestic,town:'Missing'}})).status,400);
 assert.equal((await api.call({shippingZone:'nairobi',dropoff:{lat:0,lng:0}})).status,400);
 assert.equal(api.stats().saved,undefined);assert.equal(api.stats().reads,0);
});
for(const base of ['.',app]) {
 test(`${base}: attaching quotes uses the validated backend linker`,async()=>{
  let args;const db={rpc:async(name,body)=>{assert.equal(name,'link_order_delivery_estimates');args=body;return{};}};
  const {DeliveryService}=load(`${base}/src/services/deliveryService.ts`,{'@/integrations/supabase/client':{supabase:db}});
  await DeliveryService.attachEstimatesToOrder(['quote','quote'],'order');
  assert.equal(args.p_order_id,'order');assert.equal(args.p_estimate_ids.length,1);
 });
 test(`${base}: domestic routing and structured destination reach every vendor quote`,async()=>{
  const calls=[];const db={functions:{invoke:async(_name,{body})=>{calls.push(body);return{data:{estimateId:body.vendorId,fee:2000,currency:'KES',courierProvider:'dhl'}};}}};
  const {DeliveryService}=load(`${base}/src/services/deliveryService.ts`,{'@/integrations/supabase/client':{supabase:db}});
  DeliveryService.getVendorPickupLocation=async()=>({latitude:-1,longitude:36});
  const r=await DeliveryService.estimateCart({vendorIds:['a','b','a'],dropoff:{latitude:-4,longitude:39,address:'Bamburi'},shippingZone:'rest_of_kenya',destination:domestic});
  assert.equal(r.total,4000);assert.equal(calls.length,2);assert.ok(calls.every(c=>c.shippingZone==='rest_of_kenya' && c.destination.town==='Bamburi'));
 });
 test(`${base}: international request aggregates cart variants and reaches the quote inbox RPC without payment`,async()=>{
  let args;const db={rpc:async(name,body)=>{assert.equal(name,'request_delivery_shipping_quote');args=body;return{data:'request'};}};
  const {DeliveryService}=load(`${base}/src/services/deliveryService.ts`,{'@/integrations/supabase/client':{supabase:db}});
  assert.equal(await DeliveryService.requestShippingQuote({requestId:'id',destination:{countryCode:'GB',street:'Street',city:'London'},recipientName:'Recipient',phone:'+447000000000',items:[{product_id:'p',quantity:1},{product_id:'p',quantity:2}]}),'request');
  assert.equal(args.p_items.length,1);assert.equal(args.p_items[0].quantity,3);assert.equal(args.p_destination.countryCode,'GB');
 });
 test(`${base}: DHL parcel awaiting booking remains visible alongside an active local parcel`,()=>{
  const {buildCustomerShipments}=load(`${base}/src/services/customerShipmentService.ts`,{'@/integrations/supabase/client':{supabase:{}}});
  const rows=buildCustomerShipments([{id:'o',items:[{vendor_id:'a',product_name:'A'},{vendor_id:'b',product_name:'B'}],status:'paid'}],
   [{id:'local',order_id:'o',vendor_id:'a',courier_provider:'little_cab',status:'in_transit'}],[{order_id:'o',vendor_id:'b',courier_provider:'dhl'}]);
  assert.equal(rows.length,2);assert.equal(rows[1].carrier,'DHL');assert.equal(rows[1].items[0].product_name,'B');assert.equal(rows[1].driver_name,undefined);
 });
}
