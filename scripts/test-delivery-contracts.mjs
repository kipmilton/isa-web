import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
function load(path,mocks={},globals={}) {
 if(path.endsWith('/automation.ts'))mocks['../shipping/booking.ts']=load('supabase/functions/_shared/shipping/booking.ts',{'../littleCab/client.ts':mocks['./client.ts'],'./dhlApi.ts':{dhlEnvironment:()=> 'test'},'./myDhl.ts':{dhlAccessConfigured:()=>false}},globals);
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,URL,URLSearchParams,TextEncoder,AbortSignal,setTimeout,btoa,...globals,require:name=>{if(!(name in mocks))throw Error('Unexpected import '+name);return mocks[name];}});return exports;
}
const c=load('supabase/functions/_shared/littleCab/contracts.ts');

test('quote retries transient authentication outages and refreshes an expired token', async () => {
 let authCalls=0, quoteCalls=0;
 const env={LITTLE_CAB_HOST:'https://example.test',LITTLE_CAB_USERNAME:'test',LITTLE_CAB_PASSWORD:'test'};
 const api=load('supabase/functions/_shared/littleCab/client.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({from:()=>({insert:async()=>({})})})}}, {
  Deno:{env:{get:key=>env[key]}}, setTimeout:resolve=>resolve(),
  fetch:async url=>{
   if(url.endsWith('/app/token')) { authCalls++; return authCalls===1 ? {ok:false,status:503} : {ok:true,json:async()=>({token:'token-'+authCalls})}; }
   quoteCalls++;
   return quoteCalls===1 ? {ok:false,status:401,json:async()=>({})} : {ok:true,status:200,json:async()=>({estimates:[]})};
  },
 });
 await api.callLittleCab({method:'GET',path:'/service/ride/estimate',maxRetries:3});
 assert.equal(authCalls,3); assert.equal(quoteCalls,2);
});

test('invalid courier credentials fail once with safe diagnostic metadata', async () => {
 let requests=0;
 const env={LITTLE_CAB_HOST:'https://example.test',LITTLE_CAB_USERNAME:'test',LITTLE_CAB_PASSWORD:'secret'};
 const api=load('supabase/functions/_shared/littleCab/client.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({})}}, {
  Deno:{env:{get:key=>env[key]}}, fetch:async()=>{requests++;return{ok:false,status:403};},
 });
 await assert.rejects(api.callLittleCab({method:'GET',path:'/service/ride/estimate'}),error=>error.code==='COURIER_AUTHENTICATION' && error.httpStatus===403 && !error.message.includes('secret'));
 assert.equal(requests,1);
});

test('checkout rejects missing or malformed delivery amounts instead of displaying zero', async () => {
 let response;
 const { DeliveryService } = load('src/services/deliveryService.ts', {
  '@/integrations/supabase/client': { supabase: { functions: { invoke: async () => ({ data: response, error: null }) } } },
 });
 const params = { vendorId: 'vendor', pickup: { lat: 0, lng: 36 }, dropoff: { latitude: 0, longitude: 36, address: 'Test' } };
 for (const fee of [undefined, null, '', ' ', 'invalid', -1, Infinity, false]) {
  response = { estimateId: 'quote', fee, currency: 'KES' };
  await assert.rejects(DeliveryService.getEstimate(params), /valid delivery price/);
 }
 for (const fee of [0, 400, '400']) {
  response = { estimateId: 'quote', fee, currency: 'KES' };
  assert.equal((await DeliveryService.getEstimate(params)).fee, Number(fee));
 }
 response = { estimateId: 'quote', fee: 400, currency: 'USD' };
 await assert.rejects(DeliveryService.getEstimate(params), /valid delivery price/);
 response = { fee: 400, currency: 'KES' };
 await assert.rejects(DeliveryService.getEstimate(params), /valid delivery price/);
});
test('documented nested and top-level statuses normalize',()=>{assert.equal(c.providerStatus({tripStatus:'STARTED'}),'in_transit');assert.equal(c.providerStatus({status:{tripStatus:'ARRIVED'}}),'driver_arrived');assert.equal(c.providerStatus({tripStatus:'ENDED'}),'delivered');assert.equal(c.providerStatus({status:{other:'unknown'}}),null);});
test('valid zero coordinates accepted and invalid coordinates rejected',()=>{assert(c.coordinates(0,0));for(const [a,b] of [[null,36],['',36],[NaN,36],[91,0],[0,181]])assert(!c.coordinates(a,b));});
test('phones use the documented Kenya format',()=>{assert.equal(c.kenyaPhone('0712 345 678'),'254712345678');assert.equal(c.kenyaPhone('+254712345678'),'254712345678');assert.throws(()=>c.kenyaPhone(''));});
test('tracking URLs require configured field, HTTPS and exact provider host',()=>{const p={data:{link:'https://tracking.example/trip/1'}};assert.equal(c.trackingUrl(p,'data.link',['tracking.example']),p.data.link);assert.equal(c.trackingUrl(p,'',[]),null);for(const link of ['javascript:alert(1)','https://tracking.example.evil/trip','https://name:password@tracking.example/trip','http://tracking.example/trip'])assert.equal(c.trackingUrl({link},'link',['tracking.example']),null);});
test('quotes require a configured valid amount; zero is supported',()=>{assert.equal(c.estimateAmount({fee:0},'fee'),0);assert.equal(c.estimateAmount({data:{fee:'210'}},'data.fee'),210);for(const fee of [null,undefined,'',-1,'bad'])assert.throws(()=>c.estimateAmount({fee},'fee'));assert.throws(()=>c.estimateAmount({fee:10},''));});
test('POST network failure is not retried and auth tokens are not logged',async()=>{
 let postCount=0;const logs=[];
 const env={LITTLE_CAB_HOST:'https://example.test',LITTLE_CAB_USERNAME:'test',LITTLE_CAB_PASSWORD:'test',SUPABASE_URL:'https://db.example',SUPABASE_SERVICE_ROLE_KEY:'test'};
 const api=load('supabase/functions/_shared/littleCab/client.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({from:()=>({insert:async value=>{logs.push(value);return{};}})})}},{Deno:{env:{get:key=>env[key]}},fetch:async(url,options)=>{if(url.endsWith('/app/token'))return{ok:true,json:async()=>({token:'private-token'})};postCount++;throw Error('response lost');}});
 await assert.rejects(api.callLittleCab({method:'POST',path:'/service/ride/request-ride'}));assert.equal(postCount,1);assert(!JSON.stringify(logs).includes('private-token'));
});
test('missing worker and webhook secrets reject calls',()=>{const h=load('supabase/functions/_shared/littleCab/http.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({})}},{Deno:{env:{get:()=>undefined}}});assert.equal(h.requireSecret({url:'https://app.example',headers:{get:()=>''}},'SECRET','x-secret'),false);});

test('payment reconciliation rejects mismatched identity and amount before writing',async()=>{
 const tx={id:'tx-1',reference_id:'provider-1',order_id:'order-1',amount:200,currency:'KES',status:'pending'};
 for(const raw of [{merchant_reference:'another',amount:200,currency:'KES'},{merchant_reference:'tx-1',amount:1,currency:'KES'},{merchant_reference:'tx-1',amount:200,currency:'USD'}]){
  let writes=0;
  const db={from:()=>({select:()=>({eq:()=>({single:async()=>({data:{total_amount:200,currency:'KES'}})})}),update:()=>{writes++;throw Error('unexpected write');}})};
  const p=load('supabase/functions/_shared/littleCab/payment.ts',{'./paymentAmount.ts':load('supabase/functions/_shared/littleCab/paymentAmount.ts'),'./settlement.ts':{settleVerifiedOrder:async()=>{}},'../../myplug-pay/providers/pesapal.ts':{getPesapalTransactionStatus:async()=>({status:'success',raw})}});
  await assert.rejects(p.reconcilePayment(db,tx));assert.equal(writes,0);
 }
});
test('verified polling confirms before settlement and propagates initialization failure for retry',async()=>{
 let settlements=0;
 const tx={id:'tx-1',reference_id:'provider-1',order_id:'order-1',amount:200,currency:'KES',status:'pending'};
 const p=load('supabase/functions/_shared/littleCab/payment.ts',{'./paymentAmount.ts':load('supabase/functions/_shared/littleCab/paymentAmount.ts'),'./settlement.ts':{settleVerifiedOrder:async()=>{assert.equal(confirmations,1);settlements++;}},'../../myplug-pay/providers/pesapal.ts':{getPesapalTransactionStatus:async()=>({status:'success',raw:{merchant_reference:'tx-1',amount:200,currency:'KES'}})}});
 let confirmations=0;let fail=false;
 const db={from:()=>({select:()=>({eq:()=>({single:async()=>({data:{total_amount:200,currency:'KES'}})})}),update:()=>({eq:()=>({select:()=>({single:async()=>({data:{...tx,status:'success'}})})})})}),rpc:async(name,args)=>{assert.equal(name,'confirm_delivery_payment');assert.equal(args.p_order_id,tx.order_id);confirmations++;return {error:fail?Error('retry'):null};}};
 assert.equal((await p.reconcilePayment(db,tx)).status,'success');assert.equal(confirmations,1);
 assert.equal(settlements,1);
 fail=true;await assert.rejects(p.reconcilePayment(db,tx),/retry/);assert.equal(settlements,1);
});

test('booking response loss requires review; pre-submission auth failure is retryable',async()=>{
 for(const authFails of [false,true]) {
  const updates=[];let posts=0;
  const fixtures={deliveries:null,orders:{id:'o',user_id:'c',created_at:'2026-10-16T12:00:00Z',payment_status:'completed',status:'paid',order_number:'OR-TEST',recipient_name:'Edited Recipient',delivery_instructions:'Meet at gate',packaging_instructions:'PRIVATE PACKAGING',delivery_location_lat:0,delivery_location_lng:36,customer_phone:'0712345678'},delivery_payment_confirmations:{order_id:'o'},vendor_pickup_locations:{latitude:0,longitude:36,contact_phone:'0712345678'},profiles:{first_name:'Person',phone_number:'0712345678'},order_items:[{quantity:1,product_name:'Lamp'}]};
  const db={from:table=>{
   let patch=null;
   const q={insert:()=>q,select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,update:value=>{patch=value;return q;},single:()=>q,maybeSingle:()=>q,
    then:(resolve,reject)=>Promise.resolve({data:patch?(updates.push(patch),[patch]):fixtures[table]}).then(resolve,reject)};
   return q;
  }};
  const api=load('supabase/functions/_shared/littleCab/automation.ts',{'./client.ts':{adminDb:db,getLittleCabToken:async()=>{if(authFails)throw Error('auth unavailable');return 'token';},callLittleCab:async(options)=>{assert.match(options.body.rider.email,/^[^@\s]+@[^@\s]+\.[^@\s]+$/);assert.equal(new URL(options.body.rider.picture).protocol,'https:');assert.equal(options.body.vehicle.details.recipientName,'Edited Recipient');assert.equal(options.body.vehicle.details.contactPerson,'Edited Recipient');assert.equal(options.body.vehicle.details.recipientMobile,'254712345678');assert.equal(options.body.vehicle.details.deliveryNotes,'MyPlug OR-TEST | Meet at gate');assert.ok(!JSON.stringify(options.body).includes('PRIVATE PACKAGING'));posts++;throw Error('lost response');}},'./recipient.ts':load('supabase/functions/_shared/littleCab/recipient.ts'),'./contracts.ts':c},{Deno:{env:{get:key=>key==='LITTLE_CAB_LIVE_BOOKINGS_FROM'?'2026-10-15T00:00:00Z':key==='LITTLE_CAB_VEHICLE_TYPE'?'TESTING':'configured'}}});
  await api.processBooking({order_id:'o',vendor_id:'v',attempt_id:'a',attempts:1});
  assert.equal(posts,authFails?0:1);assert.equal(updates.at(-1).booking_state,authFails?'queued':'needs_review');
  assert.ok(updates.every(patch=>!('acceptance' in patch)), 'Courier failure must not undo vendor acceptance');
 }
});

test('observed UAT price ranges select the vehicle by name, not position',()=>{
 const payload={currency:'KES',estimates:[{vehicle:'LITTLEBODA',estimate:'420 - 445'},{vehicle:'PARCELS',estimate:'380 - 400'}]};
 const result=c.vehicleEstimate(payload,'PARCELS');assert.equal(result.minimum,380);assert.equal(result.maximum,400);
 assert.throws(()=>c.vehicleEstimate(payload,'TESTING'));
 for(const estimate of ['400 - 380','unknown',null,-1,'380 - 400 extra']) assert.throws(()=>c.vehicleEstimate({currency:'KES',estimates:[{vehicle:'PARCELS',estimate}]},'PARCELS'));
 assert.throws(()=>c.vehicleEstimate({...payload,currency:'USD'},'PARCELS'));
 assert.throws(()=>c.vehicleEstimate({...payload,estimates:[payload.estimates[1],payload.estimates[1]]},'PARCELS'));
});

test('pickup contacts accept country-code-free mobiles and fall back to a valid saved vendor contact',()=>{
 assert.equal(c.kenyaPhone('702784039'),'254702784039');
 assert.equal(c.pickupPhone('   ','+254702784039'),'254702784039');
 assert.equal(c.pickupPhone('invalid','0702784039'),'254702784039');
 assert.equal(c.pickupPhone('0712345678','0702784039'),'254712345678');
 assert.throws(()=>c.pickupPhone(null,'invalid'));
});

test('PesaPal payment method variants normalize to database-supported channels',()=>{
 const p=load('supabase/functions/myplug-pay/websiteCheckout.ts',{'../_shared/littleCab/paymentAmount.ts':load('supabase/functions/_shared/littleCab/paymentAmount.ts'),'./websiteCallback.ts':{},'./checkoutValidation.ts':{},'./providers/pesapal.ts':{},'../_shared/littleCab/settlement.ts':{},'./middleware.ts':{}});
 for(const value of ['Mpesa','MPESA','M-Pesa'])assert.equal(p.normalizePesapalMethod(value),'M-Pesa');
 assert.equal(p.normalizePesapalMethod('AIRTELMONEY'),'Airtel Money');assert.equal(p.normalizePesapalMethod('Visa'),'Card');assert.equal(p.normalizePesapalMethod('unknown'),null);
});

test('documented booking rejection preserves only safe identifiers and never retries',async()=>{
 const logs=[];let requests=0;
 const api=load('supabase/functions/_shared/littleCab/client.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({from:()=>({insert:async value=>{logs.push(value);return{};}})})}},{Deno:{env:{get:()=> 'https://example.test'}},fetch:async()=>{requests++;return{ok:false,status:500,json:async()=>({error:'BookRideServiceException',reason:{Status:'091',Message:'private phone and callback secret'},token:'private-token'})};}});
 await assert.rejects(api.callLittleCab({method:'POST',path:'/service/ride/request-ride',token:'private-token'}),/HTTP 500/);
 assert.equal(requests,1);assert.equal(logs[0].response.status,'091');assert.equal(logs[0].response.error,'BookRideServiceException');
 assert(!JSON.stringify(logs).includes('private'));
});


test('live dispatch requires confirmed access and refuses quotes above KSh 2000',async()=>{
 for(const [confirmed,fee,expectedPosts] of [[false,400,0],[true,2000,1],[true,2000.01,0]]) {
  const updates=[];let posts=0;
  const fixtures={deliveries:null,orders:{id:'o',user_id:'c',created_at:'2026-10-16T12:00:00Z',payment_status:'completed',status:'paid',delivery_location_lat:-1.3,delivery_location_lng:36.8,customer_phone:'0712345678'},delivery_payment_confirmations:{order_id:'o'},vendor_pickup_locations:{latitude:-1.2,longitude:36.9,contact_phone:'0712345678'},profiles:{first_name:'Person',phone_number:'0712345678'},order_items:[{quantity:1,product_name:'Lamp'}]};
  const db={from:table=>{let patch=null;const q={insert:()=>q,select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,update:value=>{patch=value;return q;},single:()=>q,maybeSingle:()=>q,then:(resolve,reject)=>Promise.resolve({data:patch?(updates.push(patch),[patch]):fixtures[table]}).then(resolve,reject)};return q;}};
  const env={LITTLE_CAB_LIVE_BOOKINGS_FROM:'2026-10-15T00:00:00Z',LITTLE_CAB_VEHICLE_TYPE:'PARCELS',LITTLE_CAB_ESTIMATE_VEHICLE_TYPE:'PARCELS',LITTLE_CAB_LIVE_CONFIRMED:String(confirmed)};
  const api=load('supabase/functions/_shared/littleCab/automation.ts',{'./client.ts':{adminDb:db,getLittleCabToken:async()=> 'token',callLittleCab:async opts=>{if(opts.method==='GET')return{currency:'KES',estimates:[{vehicle:'PARCELS',estimate:String(fee)}]};posts++;throw Error('response lost');}},'./recipient.ts':load('supabase/functions/_shared/littleCab/recipient.ts'),'./contracts.ts':c},{Deno:{env:{get:key=>env[key] ?? 'configured'}}});
  await api.processBooking({order_id:'o',vendor_id:'v',attempt_id:'a',attempts:1});
  assert.equal(posts,expectedPosts);assert.equal(updates.at(-1).booking_state,expectedPosts?'needs_review':'blocked');
 }
});

test('DHL cutover requires its own quote and never caps the fee at KSh 2000',()=>{
 assert.equal(c.deliveryPricing(1999).fee,1999);
 assert.equal(c.deliveryPricing(2000).courierProvider,'little_cab');
 for(const amount of [2000.01,3500,25000]) {
  assert.equal(c.deliveryPricing(amount).fee,null);
  assert.equal(c.deliveryPricing(amount).courierProvider,'dhl');
 }
 for(const amount of [NaN,-1,Infinity]) assert.throws(()=>c.deliveryPricing(amount));
});

test('countrywide estimate requires a DHL account quote instead of saving a flat tariff',async()=>{
 let handler, saved;
 const db={from:table=>{
  const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,insert:value=>{saved=value;return q;},single:async()=>({data:table==='vendor_pickup_locations'?{latitude:-1.2,longitude:36.9,contact_phone:'0712345678',address:'Pickup'}:{id:'stored-quote'}})};return q;
 }};
 load('supabase/functions/little-cab-estimate/index.ts',{
  '../_shared/shipping/destination.ts':{domesticDestination:()=>assert.fail('This test requests an automatic local quote')},
  '../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async()=>({currency:'KES',estimates:[{vehicle:'PARCELS',estimate:'3100 - 3500'}]})},
  '../_shared/littleCab/contracts.ts':c,
  '../_shared/littleCab/automation.ts':{check:r=>{if(r.error)throw r.error;return r.data;}},
  '../_shared/littleCab/http.ts':{authenticated:async()=>({user:{id:'customer'}}),corsHeaders:{},json:(body,status=200)=>({body,status})},
 },{Deno:{env:{get:()=> 'PARCELS'},serve:fn=>{handler=fn;}}});
 const response=await handler({method:'POST',json:async()=>({vendorId:'vendor',dropoff:{lat:-4,lng:39,address:'Destination'}})});
 assert.equal(response.status,409);assert.equal(response.body.code,'DHL_QUOTE_REQUIRED');assert.equal(saved,undefined);
});
test('saved DHL routing never submits a Little Cab ride even with a cheap later quote',async()=>{
 const updates=[];
 const fixtures={deliveries:null,orders:{id:'o',user_id:'c',created_at:'2026-10-16T12:00:00Z',payment_status:'completed',status:'paid'},delivery_payment_confirmations:{order_id:'o'},delivery_estimates:{courier_provider:'dhl'}};
 const db={from:table=>{let patch;const q={insert:()=>q,select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,update:p=>{patch=p;return q;},single:()=>q,maybeSingle:()=>q,then:(resolve,reject)=>Promise.resolve({data:patch?(updates.push(patch),[patch]):fixtures[table]}).then(resolve,reject)};return q;}};
 const api=load('supabase/functions/_shared/littleCab/automation.ts',{'./client.ts':{adminDb:db,getLittleCabToken:async()=>assert.fail('No provider auth for DHL'),callLittleCab:async()=>assert.fail('No Little Cab request for DHL')},'./recipient.ts':load('supabase/functions/_shared/littleCab/recipient.ts'),'./contracts.ts':c},{Deno:{env:{get:key=>key==='LITTLE_CAB_LIVE_BOOKINGS_FROM'?'2026-10-15T00:00:00Z':'configured'}}});
 await api.processBooking({order_id:'o',vendor_id:'v',attempt_id:'a',attempts:1});
 assert.equal(updates.at(-1).booking_state,'blocked');assert.match(updates.at(-1).last_error,/DHL API activation pending/);
});
