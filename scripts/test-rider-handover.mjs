import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
function load(path,mocks={},globals={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,Response,Request,URL,Date,console,...globals,require(name){assert.ok(name in mocks,'Unexpected dependency '+name);return mocks[name];}});return exports;
}
for(const kind of ['vendor_assigned','customer_on_way'])test(`${kind}: rider email contains only the intended recipient's information`,async()=>{
 const updates=[],sent=[];
 const fixtures={deliveries:{id:'d',order_id:'o',vendor_id:'vendor',driver_name:'Rider <unsafe>',driver_phone:'254700000000',vehicle_reg:'TEST',little_cab_trip_id:'trip'},orders:{order_number:'OR-TEST',user_id:'customer',customer_email:'customer@example.invalid'},profiles:{email:'recipient@example.invalid'},delivery_handover:{start_code:'1122'}};
 const db={rpc:async()=>({data:[{id:'job',delivery_id:'d',kind}]}),functions:{invoke:async(name,body)=>{assert.equal(name,'website-send-email');sent.push(body.body);return{data:{ok:true}};}},from(table){const q={select(){return q;},eq(){return q;},update(value){updates.push({table,...value});return q;},single:async()=>({data:fixtures[table]}),then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 await load('supabase/functions/_shared/littleCab/riderEmails.ts').processRiderEmail(db);
 assert.equal(sent[0].userId,kind==='vendor_assigned'?'vendor':'customer');assert.equal(sent[0].variables.rider_name,'Rider &lt;unsafe&gt;');assert.ok(!('end_code' in sent[0].variables));
 if(kind==='vendor_assigned')assert.equal(sent[0].variables.start_code,'1122');else assert.ok(!('start_code' in sent[0].variables));
 assert.equal(updates.at(-1).status,'sent');assert.ok(updates.every(row=>row.table==='delivery_rider_email_jobs'));
});
test('email failure is recorded without changing the accepted booking',async()=>{
 const updates=[];
 const db={rpc:async()=>({data:[{id:'j',delivery_id:'d',kind:'vendor_assigned'}]}),from(table){const q={select(){return q;},eq(){return q;},single:async()=>({error:Error('SMTP unavailable')}),update(value){updates.push({table,...value});return q;},then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 await load('supabase/functions/_shared/littleCab/riderEmails.ts').processRiderEmail(db);
 assert.equal(updates[0].status,'failed');assert.equal(updates[0].table,'delivery_rider_email_jobs');
});
test('missing rider contacts are reported to admin and no incomplete email is sent',async()=>{
 const updates=[];
 const fixtures={deliveries:{id:'d',order_id:'o',vendor_id:'vendor',status:'driver_assigned'},orders:{order_number:'OR',user_id:'customer'},profiles:{email:'vendor@example.invalid'},delivery_handover:{start_code:'1122'}};
 const db={rpc:async()=>({data:[{id:'j',delivery_id:'d',kind:'vendor_assigned'}]}),functions:{invoke:()=>assert.fail('Do not send incomplete rider details')},from(table){const q={select(){return q;},eq(){return q;},single:async()=>({data:fixtures[table]}),update(value){updates.push(value);return q;},then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 await load('supabase/functions/_shared/littleCab/riderEmails.ts').processRiderEmail(db);
 assert.equal(updates[0].status,'failed');assert.match(updates[0].last_error,/Add rider name and phone/);
});
function endpoint({authenticated=true,owned=true,confirmed=false}={}) {
 let handler,confirms=0,providerReads=0;const writes=[];
 const db={auth:{getUser:async()=>({data:{user:authenticated?{id:'customer'}:null}})},rpc:async(name,args)=>{assert.equal(name,'customer_confirm_delivery');assert.equal(args.p_customer_id,'customer');assert.equal(args.p_confirm,true);confirms++;return{data:{code:'3344',confirmed:true}};},from(table){const q={select(){return q;},eq(){return q;},or(){return q;},update(value){writes.push({table,...value});return q;},maybeSingle:async()=>({data:table==='deliveries'?(owned?{id:'11111111-1111-1111-1111-111111111111',little_cab_trip_id:'trip'}:null):{customer_confirmed_at:confirmed?'2026-10-18':null}}),single:async()=>({data:{end_code:'7788',codes_at:'2026-10-18'}}),then(resolve){return Promise.resolve({data:[{delivery_id:'d'}]}).then(resolve);}};return q;}};
 load('supabase/functions/customer-rider-code/index.ts',{'../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async opts=>{assert.equal(opts.method,'GET');providerReads++;return{tripStatus:'STARTED'};}},'../_shared/littleCab/automation.ts':{applyStatus:async()=>{}}},{Deno:{serve(fn){handler=fn;}}});
 return {call:async body=>{const response=await handler(new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer test'},body:JSON.stringify({deliveryId:'11111111-1111-1111-1111-111111111111',...body})}));return{status:response.status,body:await response.json()};},stats:()=>({confirms,providerReads,writes})};
}
test('unauthenticated and other customers cannot get rider codes',async()=>{
 assert.equal((await endpoint({authenticated:false}).call({action:'confirm',confirmed:true})).status,401);
 assert.equal((await endpoint({owned:false}).call({action:'confirm',confirmed:true})).status,404);
});
test('confirmation requires a true checkbox; refresh and review require prior confirmation',async()=>{
 const api=endpoint();
 for(const confirmed of [false,'true',null])assert.equal((await api.call({action:'confirm',confirmed})).status,400);
 assert.equal((await api.call({action:'refresh'})).status,403);assert.equal((await api.call({action:'review',rating:5,review:''})).status,403);
 assert.equal(api.stats().confirms,0);assert.equal(api.stats().providerReads,0);
 const result=await api.call({action:'confirm',confirmed:true});assert.equal(result.status,200);assert.equal(result.body.code,'3344');assert.equal(api.stats().confirms,1);
});
test('get latest fetches provider status without booking a new ride',async()=>{
 const api=endpoint({confirmed:true});const result=await api.call({action:'refresh'});
 assert.equal(result.body.code,'7788');assert.equal(api.stats().providerReads,1);assert.equal(api.stats().confirms,0);
});
test('delivery reviews require 1–5 stars and a bounded optional comment',async()=>{
 const api=endpoint({confirmed:true});
 for(const rating of [0,6,2.5,'5'])assert.equal((await api.call({action:'review',rating,review:''})).status,400);
 assert.equal((await api.call({action:'review',rating:5,review:'a'.repeat(1001)})).status,400);
 assert.equal((await api.call({action:'review',rating:5,review:''})).body.saved,true);
});
test('courier contacts accept phone aliases and preserve string driver identifiers without inventing a name',()=>{
 const {normalizeCourierPayload,providerStatus}=load('supabase/functions/_shared/littleCab/contracts.ts');
 const normalized=normalizeCourierPayload({Driver:{Name:'Rider',Phone:'254700000000'},Car:{registration:'TEST'}});
 assert.equal(normalized.driver.name,'Rider');assert.equal(normalized.driver.mobile,'254700000000');assert.equal(normalized.car.plate,'TEST');
 assert.equal(normalizeCourierPayload({driver:'driver@example.invalid'}).driver,'driver@example.invalid');
 assert.equal(providerStatus({tripStatus:'PARTIAL-DELIVERY'}),'in_transit');
});
test('live-style courier snapshots work without departmentID, and rotating codes have distinct event keys',async()=>{
 let handler;const events=[];
 const db={from(table){const q={insert(value){events.push(value);return Promise.resolve({});},select(){return q;},eq(){return q;},maybeSingle:async()=>({data:{id:'delivery'}}),update(){return q;},then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 load('supabase/functions/little-cab-webhook/index.ts',{'../_shared/littleCab/recovery.ts':{recoverCallback:async()=>null},'../_shared/littleCab/client.ts':{adminDb:db},'../_shared/littleCab/automation.ts':{check:r=>r.data,applyStatus:async()=>{}},'../_shared/littleCab/http.ts':{json:(body,status=200)=>new Response(JSON.stringify(body),{status}),requireSecret:req=>new URL(req.url).searchParams.get('secret')==='test'}},{TextEncoder,crypto:webcrypto,Deno:{env:{get:()=> 'corp'},serve(fn){handler=fn;}}});
 const call=body=>handler(new Request('https://example.invalid?secret=test',{method:'POST',body:JSON.stringify(body)}));
 for(const code of ['3344','7788'])assert.equal((await call({tripId:'trip',tripStatus:'STARTED',corporateId:'corp',metrics:{otp:{startTrip:'1122',endTrip:code}}})).status,200);
 assert.notEqual(events[0].event_key,events[1].event_key);
 assert.equal((await call({tripId:'trip',tripStatus:'STARTED',departmentID:'child-department'})).status,200);
 assert.equal((await call({tripId:'trip',corporateId:'another-corporate-account'})).status,400);
});
