import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import ts from 'typescript';
function harness(seed=[]) {
 const values=new Map(seed),calls=[],providers=[],listeners={},timers=[],writes=[];let auth,fail=false,retryPurchase=false,duplicatePurchase=false,consentResolver;
 let now=Date.now();
 const DateMock=class extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const supabase={auth:{onAuthStateChange:cb=>{auth=cb;}},from:()=>({select(){return this;},eq(){return this;},maybeSingle:()=>new Promise(resolve=>{consentResolver=resolve;}),upsert:async payload=>{writes.push(payload);return {error:null};}}),rpc:async(name,args)=>{
  calls.push({name,args});if(fail)return {error:{message:'offline'},data:null};
  const events=args.p_events||[];return {error:null,data:{accepted:events.filter(e=>(!retryPurchase&&!duplicatePurchase)||e.event_name!=='purchase').map(e=>e.event_id),duplicates:events.filter(e=>duplicatePurchase&&e.event_name==='purchase').map(e=>e.event_id),retry:events.filter(e=>retryPurchase&&e.event_name==='purchase').map(e=>e.event_id),rejected:[]}};
 }};
 const window={gtag:(...args)=>providers.push(args),addEventListener:(name,cb)=>(listeners[name]??=[]).push(cb),dispatchEvent:e=>{for(const cb of listeners[e.type]||[])cb(e);}};
 class CustomEvent{constructor(type,args){this.type=type;this.detail=args?.detail;}}
 const source=ts.transpileModule(readFileSync('src/services/analyticsService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const api={};new Function('exports','require','localStorage','navigator','window','crypto','location','setTimeout','clearTimeout','Event','CustomEvent','Date',source)(api,()=>({supabase}),storage,{onLine:true,doNotTrack:'0'},window,webcrypto,{origin:'https://example.test',pathname:'/shop'},cb=>{timers.push(cb);return timers.length;},()=>{},globalThis.Event,CustomEvent,DateMock);
 return {api,values,calls,providers,timers,writes,auth:(...args)=>auth(...args),tick:ms=>{now+=ms;},fail:v=>{fail=v;},retry:v=>{retryPurchase=v;},duplicate:v=>{duplicatePurchase=v;},resolveConsent:v=>consentResolver({error:null,data:{consent_given:v}})};
}
test('sessions expire after 30 minutes while installation identity stays stable',async()=>{
 const h=harness();h.api.setAnalyticsConsent(true);h.api.analytics.trackProductView('p1');await h.api.flushAnalytics();const first=h.calls[0].args;
 h.tick(31*60*1000);h.api.analytics.trackProductView('p2');await h.api.flushAnalytics();const second=h.calls[1].args;
 assert.notEqual(first.p_events[0].session_id,second.p_events[0].session_id);assert.equal(first.p_installation,second.p_installation);assert.ok(second.p_events.some(e=>e.event_name==='session_start'));
});
test('catalog redaction rejects spaced card/phone numbers and obvious credentials',()=>{
 const h=harness();for(const value of ['4111 1111 1111 1111','0712-345-678','PIN 1234','CVV 123','password=private'])assert.equal(h.api.safeSearchTerm(value),'[redacted]');
 assert.equal(h.api.safeSearchTerm('linen shirt'),'linen shirt');
});
test('unacknowledged purchases retry with the same event ID and emit to GA only after server verification',async()=>{
 const h=harness();h.api.setAnalyticsConsent(true);h.retry(true);h.api.analytics.trackPurchaseCompleted('order-1');await h.api.flushAnalytics();
 const first=h.calls[0].args.p_events.find(e=>e.event_name==='purchase');assert.ok(first);assert.equal(h.providers.filter(e=>e[0]==='event'&&e[1]==='purchase').length,0);
 h.api.analytics.trackPurchaseCompleted('order-1');h.retry(false);await h.api.flushAnalytics();
 assert.equal(h.calls[1].args.p_events.find(e=>e.event_name==='purchase').event_id,first.event_id);assert.equal(h.providers.filter(e=>e[0]==='event'&&e[1]==='purchase').length,1);
 h.api.analytics.trackPurchaseCompleted('order-1');await h.api.flushAnalytics();assert.equal(h.calls.length,2);
});
test('explicit consent withdrawal wins over a stale persisted-account consent response',async()=>{
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.setAnalyticsConsent(true);h.auth('SIGNED_IN',{user:{id:'a'}});
 h.timers.shift()();h.api.setAnalyticsConsent(false);h.resolveConsent(true);await new Promise(setImmediate);
 assert.equal(h.api.hasAnalyticsConsent(),false);assert.deepEqual(JSON.parse(h.values.get('myplug.analytics.v1')),[]);
});
test('rapid account grant and withdrawal persist in order without a stale grant winning',async()=>{
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',{user:{id:'a'}});
 h.api.setAnalyticsConsent(true,true);h.api.setAnalyticsConsent(false,true);await new Promise(setImmediate);
 assert.equal(h.writes.at(-1).consent_given,false);assert.equal(h.writes.at(-1).user_id,'a');assert.equal(h.api.hasAnalyticsConsent(),false);
});
test('a purchase already counted on another device is acknowledged without a second provider purchase',async()=>{
 const h=harness();h.api.setAnalyticsConsent(true);h.duplicate(true);h.api.analytics.trackPurchaseCompleted('order-1');await h.api.flushAnalytics();
 assert.equal(h.providers.filter(e=>e[0]==='event'&&e[1]==='purchase').length,0);assert.equal(h.providers.filter(e=>e[0]==='event'&&e[1]==='session_start').length,0);
 h.api.analytics.trackPurchaseCompleted('order-1');await h.api.flushAnalytics();assert.equal(h.calls.length,1);
});
test('anonymous pending history links on first login, but account switching rotates installation and clears attribution',async()=>{
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.setAnalyticsConsent(true);const original=h.api.getAnalyticsInstallation();
 h.api.analytics.trackSearch('shoes','Fashion',2);h.auth('SIGNED_IN',{user:{id:'a'}});
 // The identity queue remains blocked until the persisted consent request resolves.
 h.timers.find(cb=>{const s=String(cb);return s.includes('revision')||s.includes('user_consent');})?.();
 // Flush all scheduled callbacks once; transport callbacks are safe while consent is resolving.
 for(const cb of [...h.timers])cb();h.resolveConsent(true);await new Promise(setImmediate);
 assert.ok(h.calls.some(c=>c.args.p_events.some(e=>e.event_name==='search')));assert.equal(h.api.getAnalyticsInstallation().id,original.id);
 h.api.rememberRecommendation('p1','batch','trending');h.auth('SIGNED_IN',{user:{id:'b'}});assert.notEqual(h.api.getAnalyticsInstallation().id,original.id);assert.equal(h.values.has('myplug.analytics.attribution'),false);
});
test('recommendation selection propagates session/source to commerce without retaining arbitrary private metadata',async()=>{
 const h=harness();h.api.setAnalyticsConsent(true);h.api.analytics.trackRecommendationClick('p1','batch-1','trending');h.api.analytics.trackAddToCart('p1',2);h.api.analytics.trackWishlistAdded('p1');h.api.analytics.trackWishlistRemoved('p1');await h.api.flushAnalytics();
 const events=h.calls[0].args.p_events;for(const name of ['select_item','add_to_cart','add_to_wishlist']){const e=events.find(e=>e.event_name===name);assert.equal(e.properties.recommendation_id,'batch-1');}
 assert.ok(events.some(e=>e.event_name==='remove_from_wishlist'));assert.ok(!JSON.stringify(events).includes('secret'));assert.ok(events.every(e=>!('owner'in e)&&!('forwarded'in e)));
});
if(existsSync('src/services/customerIntelligenceService.ts'))test('dashboard API forwards every platform, customer and date filter and rejects invalid ranges',()=>{
 const api={};const source=ts.transpileModule(readFileSync('src/services/customerIntelligenceService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 new Function('exports','require',source)(api,()=>({analyticsRpc:()=>{}}));
 for(const platform of ['all','web','mobile','android','ios']){const args=api.customerIntelligenceArgs('2026-11-01T00:00:00+03:00','2026-11-15T00:00:00+03:00',platform,'customer',50);assert.equal(args.p_platform,platform);assert.equal(args.p_customer,'customer');assert.equal(args.p_offset,50);assert.equal(args.p_start,'2026-10-31T21:00:00.000Z');}
 assert.throws(()=>api.customerIntelligenceArgs('2026-11-15','2026-11-01','all',null),/valid date range/);
 assert.throws(()=>api.customerIntelligenceArgs('2026-11-01','2026-11-15','invalid',null),/Invalid platform/);
});
