import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
function load(path,mocks={},globals={}){
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,Date,structuredClone,...globals,require:name=>{assert.ok(name in mocks,name);return mocks[name];}});return exports;
}
const measurements={weight_kg:0.5,length_cm:25,width_cm:20,height_cm:5};
const address={countryCode:'KE',city:'Nairobi',street:'Store address',postalCode:'00100'};
const destination={countryCode:'KE',city:'Mombasa',street:'Destination address',postalCode:'80100'};
function fixture(overrides={}){
 const calls=[],writes=[];let posts=0;
 const settings={accepted:true,paid:true,proof:true,enabled:true,sandbox:false,measured:true,domestic:true,uncertain:false,claim:true,...overrides};
 const parcel=load('supabase/functions/_shared/shipping/parcel.ts');
 const env={DHL_BOOKING_ENABLED:settings.enabled?'true':'false',DHL_ACCOUNT_NUMBER:'123456789'};
 const api=load('supabase/functions/_shared/shipping/dhlApi.ts',{'./myDhl.ts':{DhlRateError:Error,dhlAccessConfigured:()=>true},'./customs.ts':load('supabase/functions/_shared/shipping/customs.ts',{'./parcel.ts':parcel}),'./parcel.ts':parcel},{Deno:{env:{get:key=>env[key]}}});
 const db={from(table){let patch;const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,
  insert(value){writes.push({table,insert:value});return q;},update(value){patch=value;return q;},
  single:async()=>({data:table==='vendor_fulfillments'?{acceptance:settings.accepted?'accepted':'pending'}:table==='vendor_pickup_locations'?{contact_name:'Vendor',contact_phone:'254711111111'}:table==='profiles'?{first_name:'Customer',brand_name:'Vendor',phone_number:'254722222222',email:'test@example.invalid'}:null}),
  maybeSingle:async()=>({data:settings.proof?{order_id:'order'}:null}),
  then(resolve){if(patch)writes.push({table,patch});return Promise.resolve({data:patch?.booking_state==='submitted'?(settings.claim?[{order_id:'order'}]:[]):[]}).then(resolve);}};return q;},
  rpc:async(name,args)=>{calls.push({name,args});return{data:'delivery'};}};
 const module=load('supabase/functions/_shared/shipping/booking.ts',{
  '../littleCab/client.ts':{adminDb:db},'./myDhl.ts':{dhlAccessConfigured:()=>true},
  './dhlApi.ts':{...api,dhlEnvironment:()=> 'production',nextDhlShippingTime:()=> '2026-10-24T07:00:00GMT+00:00',createDhlShipment:async(payload,attempt)=>{
   posts++;calls.push({name:'shipment',payload,attempt});if(settings.uncertain)throw Error('Timeout');return{shipmentTrackingNumber:'1234567890',dispatchConfirmationNumber:'pickup-confirmed',documents:[{typeCode:'label',imageFormat:'PDF',content:'saved-label'}]};
  }},
 },{Deno:{env:{get:key=>env[key]}}});
 const order={id:'order',order_number:'OR-LIVE-FIXTURE',user_id:'customer',payment_status:settings.paid?'completed':'pending',status:'paid',fulfillment_method:'delivery',customer_phone:'254733333333',recipient_name:'Recipient'};
 const estimate={pricing_policy:'dhl_account_rate',dhl_quote:{sandbox:settings.sandbox,productCode:'N',origin:address,destination:{...destination,countryCode:settings.domestic?'KE':'US'},items:[{product:settings.measured?{id:'product',...measurements}:{id:'product'},quantity:1}]}};
 return{run:()=>module.processDhlBooking({order_id:'order',vendor_id:'vendor',attempt_id:'attempt'},order,estimate),calls,writes,posts:()=>posts};
}
test('paid, vendor-accepted checkout requests a real shipment and pickup billed to the configured shipper account',async()=>{
 const f=fixture();await f.run();assert.equal(f.posts(),1);
 const shipment=f.calls.find(c=>c.name==='shipment');
 assert.equal(shipment.payload.accounts[0].typeCode,'shipper');assert.equal(shipment.payload.accounts[0].number,'123456789');
 assert.equal(shipment.payload.pickup.isRequested,true);assert.equal(shipment.payload.customerReferences[0].value,'OR-LIVE-FIXTURE');
 assert.equal(shipment.payload.content.packages[0].weight,0.5);
 const evidence=f.writes.find(w=>w.patch?.response_payload);assert.equal(evidence.patch.response_payload.shipmentTrackingNumber,'1234567890');
 assert.equal(f.calls.find(c=>c.name==='complete_dhl_booking').args.p_waybill,'1234567890');
});
test('unpaid, unaccepted, unverified, sandbox, unmeasured, international, and disabled orders cannot dispatch',async()=>{
 for(const options of [{accepted:false},{paid:false},{proof:false},{enabled:false},{sandbox:true},{measured:false},{domestic:false},{claim:false}]){
  const f=fixture(options);await f.run();assert.equal(f.posts(),0,JSON.stringify(options));
 }
});
test('a timed-out shipment POST is submitted once and requires reconciliation',async()=>{
 const f=fixture({uncertain:true});await f.run();assert.equal(f.posts(),1);assert.equal(f.writes.at(-1).patch.booking_state,'needs_review');
});

test('payment validation rejects international quotes without customs-hold metadata and unmeasured quotes',()=>{
 const {validateCheckout}=load('supabase/functions/myplug-pay/checkoutValidation.ts');
 const order={id:'o',user_id:'u',currency:'KES',subtotal:700,delivery_fee:100,total_amount:800,delivery_destination:destination};
 const item={product_id:'p',vendor_id:'v',quantity:1,unit_price:700,total_price:700};
 const product={id:'p',vendor_id:'v',price:700,status:'approved',is_active:true,stock_quantity:1};
 const quote={order_id:'o',customer_id:'u',vendor_id:'v',courier_provider:'dhl',pricing_policy:'dhl_account_rate',fee_kes:100,currency:'KES',shipping_destination:destination,dhl_quote:{productCode:'N',sandbox:false,expiresAt:new Date(Date.now()+60000).toISOString(),items:[{product:{id:'p',...measurements},quantity:1}]}};
 assert.doesNotThrow(()=>validateCheckout(order,[item],[product],[quote]));
 assert.throws(()=>validateCheckout(order,[item],[product],[{...quote,dhl_quote:{...quote.dhl_quote,items:[{product:{id:'p'},quantity:1}]}}]),/weight and dimensions/);
 assert.throws(()=>validateCheckout(order,[item],[product],[{...quote,shipping_destination:{...destination,countryCode:'US'}}]),/customs review/i);
});
