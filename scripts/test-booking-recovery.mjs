import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
function load(path,mocks={},globals={}) {
 if(path.endsWith('little-cab-sync/index.ts'))mocks['../_shared/shipping/tracking.ts']={syncDhlDeliveries:async()=>{}};
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,Response,Request,URL,URLSearchParams,AbortSignal,btoa,setTimeout,...globals,require:name=>{assert.ok(name in mocks,name);return mocks[name];}});return exports;
}
test('an error response trip ID is retained privately without logging bodies or retrying the booking',async()=>{
 const logs=[];let requests=0;
 const api=load('supabase/functions/_shared/littleCab/client.ts',{'npm:@supabase/supabase-js@2':{createClient:()=>({from:()=>({insert:async row=>{logs.push(row);return{};}})})}},
 {Deno:{env:{get:()=> 'https://provider.invalid'}},fetch:async()=>{requests++;return{ok:false,status:500,json:async()=>({tripId:'KNOWN-TRIP-2026-10',password:'private-value'})};}});
 await assert.rejects(api.callLittleCab({method:'POST',path:'/service/ride/request-ride',token:'private-token'}),e=>e.tripId==='KNOWN-TRIP-2026-10');
 assert.equal(requests,1);assert.ok(!JSON.stringify(logs).includes('private'));assert.ok(!JSON.stringify(logs).includes('KNOWN-TRIP'));
});
test('callback recovery uses only the persisted attempt association',async()=>{
 const calls=[];
 const db={from(table){const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{id:'attempt',order_id:'order',vendor_id:'vendor'}}),single:async()=>({data:{id:'delivery'}})};return q;},rpc:async(name,args)=>{calls.push({name,args});return{data:'delivery'};}};
 const api=load('supabase/functions/_shared/littleCab/recovery.ts');
 assert.equal(await api.recoverCallback(db,{trip_id:'trip'}),null);
 assert.equal((await api.recoverCallback(db,{trip_id:'trip',booking_attempt_id:'attempt'})).id,'delivery');
 assert.equal(calls[0].args.p_attempt_id,'attempt');assert.equal(calls[0].args.p_order_id,'order');assert.equal(calls[0].args.p_trip_id,'trip');
});
test('stale/conflicting callback recovery does not silently overwrite a trip',async()=>{
 const db={from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{id:'stale',order_id:'order',vendor_id:'vendor'}})}),rpc:async()=>({error:Error('Stale or unrelated booking attempt')})};
 const api=load('supabase/functions/_shared/littleCab/recovery.ts');
 await assert.rejects(api.recoverCallback(db,{trip_id:'trip',booking_attempt_id:'stale'}),/Stale/);
});
test('a compact callback recovers a lost booking response and fetches codes using GET',async()=>{
 let handler,reads=0;const stored=[],linked=[],applied=[];
 const db={from(table){const q={select:()=>q,eq:()=>q,insert:async row=>{stored.push(row);return{};},update:()=>q,
  maybeSingle:async()=>({data:table==='delivery_booking_attempts'?{id:'attempt',order_id:'order',vendor_id:'vendor'}:null}),
  single:async()=>({data:{id:'delivery',little_cab_trip_id:'trip'}}),then:resolve=>Promise.resolve({}).then(resolve)};return q;},
  rpc:async(name,args)=>{linked.push(args);return{data:'delivery'};}};
 const recovery=load('supabase/functions/_shared/littleCab/recovery.ts');
 load('supabase/functions/little-cab-webhook/index.ts',{
  '../_shared/littleCab/recovery.ts':recovery,
  '../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async opts=>{assert.equal(opts.method,'GET');reads++;return{tripStatus:'STARTED',metrics:{otp:{startTrip:'1122',endTrip:'3344'}}};}},
  '../_shared/littleCab/automation.ts':{check:r=>{if(r.error)throw r.error;return r.data;},applyStatus:async(_d,p)=>{applied.push(p);}},
  '../_shared/littleCab/http.ts':{requireSecret:()=>true,json:(body,status=200)=>new Response(JSON.stringify(body),{status})},
 },{TextEncoder,crypto:webcrypto,Deno:{env:{get:()=> 'corp'},serve:fn=>handler=fn}});
 const attempt='11111111-1111-1111-1111-111111111111';
 const response=await handler(new Request('https://example.invalid?attempt='+attempt,{method:'POST',body:JSON.stringify({tripId:'trip',tripStatus:'STARTED'})}));
 assert.equal(response.status,200);assert.equal(stored[0].booking_attempt_id,attempt);assert.equal(linked.length,1);assert.equal(reads,1);assert.equal(applied.at(-1).metrics.otp.endTrip,'3344');
});
function endpoint({signedIn=true,admin=true,corporate='corp',status='STARTED'}={}) {
 let handler,reads=0,links=0,applied=0;
 const db={rpc:async(name,args)=>{assert.equal(name,'recover_little_cab_trip');assert.equal(args.p_actor_id,'admin');links++;return{data:'delivery'};},from(table){const q={select:()=>q,eq:()=>q,single:async()=>({data:{id:'delivery'}}),maybeSingle:async()=>({data:{end_code:'1234'}})};return q;}};
 load('supabase/functions/little-cab-reconcile/index.ts',{
 '../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async opts=>{reads++;assert.equal(opts.method,'GET');return{tripId:'EXISTING-TRIP-2026-10',tripStatus:status,corporateId:corporate};}},
 '../_shared/littleCab/http.ts':{json:(body,status=200)=>new Response(JSON.stringify(body),{status}),authenticated:async()=>{if(!signedIn)throw Error('Unauthorized');return{user:{id:'admin'},client:{rpc:async()=>({error:admin?null:Error('Denied')})}};}},
 '../_shared/littleCab/automation.ts':{check:r=>{if(r.error)throw r.error;return r.data;},applyStatus:async()=>{applied++;}},
 '../_shared/littleCab/contracts.ts':{providerStatus:p=>p.tripStatus==='STARTED'?'in_transit':null},
 },{Deno:{env:{get:()=> 'corp'},serve:fn=>handler=fn}});
 return{stats:()=>({reads,links,applied}),call:async extra=>{const r=await handler(new Request('https://example.invalid',{method:'POST',body:JSON.stringify({orderId:'11111111-1111-1111-1111-111111111111',vendorId:'22222222-2222-2222-2222-222222222222',tripId:'EXISTING-TRIP-2026-10',note:'Confirmed against courier dashboard',reconciled:true,...extra})}));return{status:r.status,body:await r.json()};}};
}
test('only admins can fetch and link a known existing trip',async()=>{
 for(const config of [{signedIn:false},{admin:false}]){const api=endpoint(config);assert.ok((await api.call()).status>=401);assert.equal(api.stats().reads,0);}
 const api=endpoint();const result=await api.call();assert.equal(result.status,200);assert.equal(result.body.status,'in_transit');assert.equal(result.body.hasEndCode,true);assert.ok(!JSON.stringify(result.body).includes('1234'));assert.equal(api.stats().reads,1);assert.equal(api.stats().links,1);assert.equal(api.stats().applied,1);
});
test('reconciliation, corporate ownership and recognized status are required before linking',async()=>{
 const unconfirmed=endpoint();assert.equal((await unconfirmed.call({reconciled:false})).status,400);assert.equal(unconfirmed.stats().reads,0);
 for(const config of [{corporate:'another-account'},{status:'UNKNOWN'}]){const api=endpoint(config);assert.equal((await api.call()).status,409);assert.equal(api.stats().links,0);}
});

