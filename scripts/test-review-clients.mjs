import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
function load(file,mocks={},globals={}){
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8').replaceAll('import.meta','({ env: {} })'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,console,Event,...globals,require:n=>mocks[n]||{}});return exports;
}
for(const root of ['']){
 const name='website';
 test(`${name}: order reviews require a confirmed database save before announcing success`,async()=>{
  const calls=[],events=[];let response={data:{saved:true},error:null};
  const supabase={rpc:async(n,p)=>{calls.push({n,p});return response;}};
  const {submitOrderReview}=load(root+'src/services/reviewService.ts',{'@/integrations/supabase/client':{supabase}},{window:{dispatchEvent:e=>events.push(e.type)}});
  await submitOrderReview('owned-order',{productRating:5,productComment:'  Great  '});
  assert.equal(calls[0].n,'submit_order_review');assert.equal(calls[0].p.p_product_comment,'Great');
  assert.equal(calls[0].p.p_delivery_rating,null);assert(!('user_id' in calls[0].p));assert.equal(events.length,1);
  response={error:new Error('Database unavailable')};await assert.rejects(submitOrderReview('owned-order',{}),/Database unavailable/);
  response={data:{saved:false},error:null};await assert.rejects(submitOrderReview('owned-order',{}),/not saved/);assert.equal(events.length,1);
 });
 test(`${name}: product feedback upserts by customer and product and exposes write failures`,async()=>{
  const writes=[];let failure=null;
  const supabase={from:table=>{assert.equal(table,'product_reviews');const q={upsert:(payload,options)=>{writes.push({payload,options});return q;},select:()=>q,single:async()=>({data:failure?null:{id:'r'},error:failure}),then:resolve=>Promise.resolve({data:failure?null:[{id:'r'}],error:failure}).then(resolve)};return q;}};
  const {ProductService}=load(root+'src/services/productService.ts',{'@/integrations/supabase/client':{supabase},'./catalogFreshness':{refreshCatalog(){}}});
  const input={product_id:'p',user_id:'customer',rating:5,comment:'Useful'};
  await ProductService.createProductReview(input);assert.equal(writes[0].options.onConflict,'product_id,user_id');assert.equal(writes[0].payload[0].source_order_id,null);
  failure=new Error('Write rejected');
  if(name==='website')await assert.rejects(ProductService.createProductReview(input),/Write rejected/);
  else assert.equal((await ProductService.createProductReview(input)).error,failure);
 });
 test(`${name}: a confirmed unrated parcel remains available for store feedback`,()=>{
  const states=[[{delivery_id:'d',confirmed:true,can_confirm:true,rating:null}],null,false,'',false,'','',0,'',false];let cursor=0;
  const jsx=(type,props)=>({type,props});
  const Component=load(root+'src/components/delivery/CustomerHandover.tsx',{
   react:{useEffect(){},useState:()=>[states[cursor++],()=>{}]},'react/jsx-runtime':{jsx,jsxs:jsx},
  }).default;
  const rendered=JSON.stringify(Component({orderId:'o'}));assert(rendered.includes('Rate experience'));assert(rendered.includes('How was your store experience?'));
 });
}
