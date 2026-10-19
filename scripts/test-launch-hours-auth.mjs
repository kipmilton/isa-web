import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import test from 'node:test';

const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
function load(path, mocks={}, globals={}) {
 const exports={};
 vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,URL,URLSearchParams,Intl,Date,Map,Promise,console, ...globals,require(name){assert.ok(name in mocks,`Missing mock: ${name}`);return mocks[name];}});
 return exports;
}
test('website and app use Nairobi 08:00 inclusive / 22:00 exclusive regardless of device timezone',()=>{
 for(const base of ['.',app]) {
  const api=load(`${base}/src/lib/deliveryHours.ts`);
  for(const [utc,open] of [['04:59:59',false],['05:00:00',true],['18:59:59',true],['19:00:00',false],['21:30:00',false]])
   assert.equal(api.isDeliveryHours(new Date(`2026-10-18T${utc}Z`)),open);
  assert.match(api.deliveryWindowNotice(new Date('2026-10-18T19:00:00Z')),/tomorrow.*8am/);
  assert.match(api.deliveryWindowNotice(new Date('2026-10-18T04:00:00Z')),/today.*8am/);
 }
});
test('customer notification uses the order date even if the notification runs later',()=>{
 const api=load('supabase/functions/_shared/littleCab/deliveryHours.ts');
 assert.match(api.overnightDeliveryNotice('2026-10-18T19:30:00Z'),/19 October/);
 assert.match(api.overnightDeliveryNotice('2026-10-18T21:30:00Z'),/19 October/);
 assert.equal(api.overnightDeliveryNotice('2026-10-18T05:00:00Z'),'');
});
test('Google and Apple native return identities are strict and accept query/token/HashRouter payloads',()=>{
 const api=load(`${app}/src/lib/oauthReturn.ts`);
 assert.equal(api.isNativeAuthReturn('com.myplugshopke.app://auth-callback?code=abc'),true);
 for(const url of ['https://evil.test/auth-callback?code=abc','com.myplugshopke.app://other/auth-callback','com.myplugshopke.app://auth-callback/evil']) assert.equal(api.isNativeAuthReturn(url),false);
 assert.equal(api.oauthParameters('https://myplugapp.vercel.app/#/auth-callback?code=abc').get('code'),'abc');
 assert.equal(api.oauthParameters('com.myplugshopke.app://auth-callback#access_token=a&refresh_token=r').get('refresh_token'),'r');
});
test('warm/cold or StrictMode duplicate callbacks exchange a one-use PKCE code once',async()=>{
 const api=load(`${app}/src/lib/oauthReturn.ts`);
 let exchanges=0;
 const auth={async exchangeCodeForSession(code){assert.equal(code,'once');exchanges++;await Promise.resolve();return{};}};
 await Promise.all([api.completeOAuthReturn(auth,'com.myplugshopke.app://auth-callback?code=once'),api.completeOAuthReturn(auth,'com.myplugshopke.app://auth-callback?code=once')]);
 await api.completeOAuthReturn(auth,'com.myplugshopke.app://auth-callback?code=once');assert.equal(exchanges,1);
});
test('legacy implicit returns restore the session; provider cancellations do not sign anyone in',async()=>{
 const api=load(`${app}/src/lib/oauthReturn.ts`);let writes=0;
 const auth={async setSession(value){assert.equal(value.access_token,'access');writes++;return{};}};
 await api.completeOAuthReturn(auth,'com.myplugshopke.app://auth-callback#access_token=access&refresh_token=refresh');
 await assert.rejects(api.completeOAuthReturn(auth,'com.myplugshopke.app://auth-callback?error=access_denied'),/access_denied/);assert.equal(writes,1);
});
test('browser token fragment is removed before HashRouter mounts and consumed only by the callback handler',()=>{
 let replaced;
 const api=load(`${app}/src/lib/oauthReturn.ts`,{}, {window:{location:{href:'https://myplugapp.vercel.app/#access_token=a&refresh_token=r',pathname:'/'},history:{replaceState(_a,_b,url){replaced=url;}}}});
 api.captureBrowserOAuthReturn();assert.equal(replaced,'/#/auth-callback');assert.match(api.getBrowserOAuthReturn(),/access_token=a/);
});
test('paused or closed worker never claims a courier job',async()=>{
 let handler,claims=0;
 load('supabase/functions/little-cab-worker/index.ts',{
  '../_shared/littleCab/client.ts':{adminDb:{async rpc(name){if(name==='claim_delivery_job')claims++;return{data:{canAccept:false,paused:true,reason:'paused'}};}}},
  '../_shared/littleCab/automation.ts':{check:r=>r.data,processBooking:async()=>{throw Error('Must not book');}},
  '../_shared/littleCab/http.ts':{requireSecret:()=>true,json:body=>body},
 },{Deno:{serve:fn=>handler=fn,env:{get:key=>key==='LITTLE_CAB_DISPATCH_ENABLED'?'true':'PARCELS'}}});
 const response=await handler({method:'POST',json:async()=>({})});assert.equal(response.processed,0);assert.equal(claims,0);
});
test('native cold-start and appUrlOpen returns share the same completion and dispose their listener',async()=>{
 const effects=[],routes=[];let listener,removed=0,exchanges=0;
 const api=load(`${app}/src/lib/oauthReturn.ts`);
 const auth={async exchangeCodeForSession(){exchanges++;return{};}};
 const component=load(`${app}/src/components/NativeAuthReturnHandler.tsx`,{
  react:{useEffect:fn=>effects.push(fn)},'react-router-dom':{useNavigate:()=>path=>routes.push(path)},
  '@capacitor/core':{Capacitor:{isNativePlatform:()=>true}},
  '@capacitor/app':{App:{async addListener(_name,fn){listener=fn;return{async remove(){removed++;}};},async getLaunchUrl(){return{url:'com.myplugshopke.app://auth-callback?code=cold'};}}},
  '@capacitor/browser':{Browser:{async close(){}}},
  '@/integrations/supabase/client':{supabase:{auth}},'@/lib/oauthReturn':api,
  '@/lib/appConfig':{OFFICIAL_WEB_URL:'https://www.myplug.co.ke'},
 }).default;
 component();const cleanup=effects[0]();await new Promise(resolve=>setImmediate(resolve));
 await listener({url:'com.myplugshopke.app://auth-callback?code=cold'});
 assert.equal(exchanges,1);assert.ok(routes.every(path=>path==='/auth-callback'));cleanup();assert.equal(removed,1);
});
test('website and app treat accepted parcels awaiting manual booking as success and show genuine hours errors',async()=>{
 for(const base of ['.',app]) {
  let fail=false;
  const { DeliveryService }=load(`${base}/src/services/deliveryService.ts`,{
   '@/integrations/supabase/client':{supabase:{functions:{async invoke(){return fail
    ? {error:{message:'Non-2xx response',context:new Response(JSON.stringify({error:'Orders can be accepted from 8am to 10pm (Nairobi time).'}))}}
    : {data:{ok:true,bookingState:'blocked'}};}}}},
  });
  assert.equal((await DeliveryService.acceptVendorOrder('order')).ok,true);
  fail=true;await assert.rejects(DeliveryService.acceptVendorOrder('order'),/8am to 10pm/);
 }
});
