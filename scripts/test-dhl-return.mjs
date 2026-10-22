import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
function load(path,mocks,globals={}){
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,
 {exports,Date,...globals,require:name=>{assert.ok(name in mocks,name);return mocks[name];}});return exports;
}
function booking({uncertain=false,sandbox=false,environment='production',claim=true}={}){
 const writes=[],calls=[];
 const db={from(){let patch;const q={update:v=>{patch=v;return q;},eq:()=>q,select:async()=>{writes.push(patch);return{data:claim?[{return_id:'return'}]:[]};}};return q;},rpc:async(name,args)=>{calls.push({name,args});return{};}};
 const api=load('supabase/functions/_shared/shipping/returnDhl.ts',{
  '../littleCab/client.ts':{adminDb:db},'./myDhl.ts':{dhlAccessConfigured:()=>true},'./tracking.ts':{dhlTrackingStatus:()=> 'delivered'},
  './dhlApi.ts':{dhlEnvironment:()=>environment,nextDhlShippingTime:()=> 'tomorrow',
   quoteDhl:async input=>{calls.push({name:'quote',input});return{rates:[{sandbox,productCode:'N',fee:3000}]};},
   buildDhlShipment:input=>{calls.push({name:'payload',input});return input;},
   createDhlShipment:async()=>{calls.push({name:'post'});if(uncertain)throw Error('Timeout');return{shipmentTrackingNumber:'1234567890',dispatchConfirmationNumber:'pickup',documents:[]};},
   getDhlTracking:async()=>({shipments:[{shipmentTrackingNumber:'1234567890'}]})},
 },{Deno:{env:{get:()=> 'true'}}});
 return{...api,writes,calls};
}
const job={return_id:'return',attempt_id:'attempt',trip_id:'1234567890',route:{origin:{countryCode:'KE',city:'Customer town'},destination:{countryCode:'KE',city:'Vendor town'},items:[{product:{id:'returned-product'},quantity:1}],declared_value:1500,pickup_name:'Customer',pickup_phone:'customer-phone',dropoff_name:'Vendor',dropoff_phone:'vendor-phone'}};
test('DHL return quotes the reversed parcel, requests pickup once, and preserves waybill evidence',async()=>{
 const b=booking();await b.bookDhlReturn(job);
 const input=b.calls.find(c=>c.name==='payload').input;
 assert.equal(input.origin.city,'Customer town');assert.equal(input.destination.city,'Vendor town');
 assert.equal(input.shipper.name,'Customer');assert.equal(input.receiver.name,'Vendor');
 assert.equal(input.items.length,1);assert.equal(input.reference,'RETURN-return');
 assert.equal(b.calls.filter(c=>c.name==='post').length,1);
 assert.ok(b.writes.find(w=>w.booking_response));assert.equal(b.writes.at(-1).trip_id,'1234567890');
});
test('unknown DHL return outcome is isolated for reconciliation without replaying POST',async()=>{
 const b=booking({uncertain:true});await b.bookDhlReturn(job);
 assert.equal(b.calls.filter(c=>c.name==='post').length,1);assert.equal(b.writes.at(-1).state,'needs_review');
});
test('sandbox access, sandbox rates, and lost claims cannot dispatch DHL returns',async()=>{
 for(const options of [{environment:'test'},{sandbox:true},{claim:false}]){
  const b=booking(options);await b.bookDhlReturn(job);assert.equal(b.calls.filter(c=>c.name==='post').length,0);
 }
});
test('DHL return tracking updates its collection independently of outbound delivery',async()=>{
 const b=booking();await b.syncDhlReturn(job);
 assert.equal(b.calls[0].name,'apply_return_collection_status');assert.equal(b.calls[0].args.p_return_id,'return');
});

function labels(userId){
 let handler;
 const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{customer_id:'customer',vendor_id:'vendor',trip_id:'1234567890',booking_response:{documents:[{typeCode:'label',imageFormat:'PDF',content:'saved-pdf'}]}}})};
 load('supabase/functions/dhl-label/index.ts',{
  '../_shared/littleCab/client.ts':{adminDb:{from:()=>q}},
  '../_shared/littleCab/http.ts':{corsHeaders:{},json:(body,status=200)=>({body,status}),authenticated:async()=>({user:{id:userId},client:{rpc:async()=>({error:{message:'Not admin'}})}})},
 },{Deno:{serve:fn=>handler=fn}});
 return()=>handler({method:'POST',json:async()=>({returnId:'00000000-0000-0000-0000-000000000020'})});
}
test('DHL return label is available to shipment parties and protected from unrelated customers',async()=>{
 for(const actor of ['customer','vendor']){const result=await labels(actor)();assert.equal(result.status,200);assert.equal(result.body.content,'saved-pdf');}
 const denied=await labels('stranger')();assert.equal(denied.status,403);assert.ok(!denied.body.content);
});
