import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
function load(file,mocks={},env={}) {
 const exports={};let handler;
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
  exports,Request,Response,Headers,URL,AbortSignal,TextEncoder,crypto,console,
  Deno:{env:{get:k=>({SUPABASE_URL:'https://example.test',SUPABASE_SERVICE_ROLE_KEY:'server-secret',...env})[k]},serve:fn=>handler=fn},
  require:n=>n.includes('/http/server.ts')?{serve:fn=>handler=fn}:mocks[n]||{},
 });return{exports,handler};
}
const {securityGate}=load('supabase/functions/_shared/security.ts').exports;
const user='11111111-1111-4111-8111-111111111111';
const request=(body={},token='user-token',method='POST')=>new Request('https://example.test',{method,headers:token?{authorization:'Bearer '+token}:undefined,...(method==='POST'?{body:JSON.stringify(body)}:{})});
const db=(budget=true)=>({auth:{getUser:async token=>token==='user-token'?{data:{user:{id:user}}}:{data:{user:null},error:'invalid'}},rpc:async()=>({data:budget})});
test('user endpoints reject absent, forged and anonymous credentials',async()=>{
 for(const token of ['', 'public-key','forged']) assert.equal((await securityGate(request({},token),db(),'myplug-chat',{})).response.status,401);
 assert.equal((await securityGate(request({},'user-token','GET'),db(),'myplug-chat',{})).response.status,405);
});
test('quotas reject exhausted budgets and fail closed on outages',async()=>{
 assert.equal((await securityGate(request(),db(false),'gift-finder',{})).response.status,429);
 const client=db();client.rpc=async()=>({error:'offline'});
 assert.equal((await securityGate(request(),client,'gift-finder',{})).response.status,503);
});
function chat(owned){
 const client=db(),writes=[],filters=[];
 client.from=table=>{let inserted;const q={select:()=>q,eq:(k,v)=>{filters.push([k,v]);return q;},
  maybeSingle:async()=>({data:owned?{id:'conversation',user_id:user}:null}),
  insert:value=>{inserted=value;writes.push(value);return q;},single:async()=>({data:{id:'new',...inserted}})};return q;};
 const {handler}=load('supabase/functions/myplug-chat/index.ts',{'../_shared/security.ts':{securityGate},'https://esm.sh/@supabase/supabase-js@2.39.3':{createClient:()=>client}});
 return{handler,writes,filters};
}
test('chat rejects another user conversation before reading or writing messages',async()=>{
 for(const action of ['chat','get_messages','delete_conversation']){
  const state=chat(false);assert.equal((await state.handler(request({action,conversationId:'victim',userId:'victim',message:'hello'}))).status,403);
  assert.equal(state.writes.length,0);assert(state.filters.some(([k,v])=>k==='user_id'&&v===user));
 }
});
test('new conversations use verified identity despite a spoofed body',async()=>{
 const state=chat(true);assert.equal((await state.handler(request({action:'new_conversation',userId:'victim'}))).status,200);
 assert.equal(state.writes[0].user_id,user);
});
test('oversized chat messages are rejected before database writes',async()=>{
 const state=chat(true);assert.equal((await state.handler(request({message:'x'.repeat(8001)}))).status,413);assert.equal(state.writes.length,0);
});
test('email and notification handlers require a configured server credential',async()=>{
 for(const name of ['send-email','website-send-email','order-status-handler','website-order-notifications']){
  for(const token of ['', 'user-token']){
   const {handler}=load(`supabase/functions/${name}/index.ts`,{'../_shared/security.ts':{securityGate}});
   assert.equal((await handler(request({},token))).status,401,name);
  }
 }
 const gate=load('supabase/functions/_shared/security.ts',{}, {SUPABASE_SERVICE_ROLE_KEY:undefined}).exports.securityGate;
 assert.equal((await gate(request({},'undefined'),null,'send-email',{},true)).response.status,401);
});
test('gift and shopping handlers reject anonymous calls before invoking AI',async()=>{
 for(const name of ['gift-finder','gpt-shopping']){
  const {handler}=load(`supabase/functions/${name}/index.ts`,{'../_shared/security.ts':{securityGate},'https://esm.sh/@supabase/supabase-js@2.39.3':{createClient:()=>db()},'https://esm.sh/@supabase/supabase-js@2':{createClient:()=>db()}});
  assert.equal((await handler(request({},''))).status,401,name);
 }
});
test('remote image download rejects callers whose budget is exhausted',async()=>{
 const {handler}=load('supabase/functions/fetch-product-image/index.ts',{'../_shared/security.ts':{securityGate},'https://esm.sh/@supabase/supabase-js@2':{createClient:()=>db(false)}});
 assert.equal((await handler(request({url:'https://tawaridigital.co.ke/image.jpg'}))).status,429);
});
