import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const sources=[
 'supabase/functions/dhl-quote/index.ts',
 'artifacts/dhl-rate-audit-20261023/sandbox-fix/supabase/functions/dhl-quote/index.ts',
];
function endpoint(path,{environment,sandbox,preview=false}){
 let handler;const writes=[];
 const db={from(table){let insert;const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,single:()=>q,maybeSingle:()=>q,
  insert(value){insert=value;writes.push(value);return q;},
  then(resolve){return Promise.resolve({data:insert?{id:'saved'}:table==='products'?[{id:'11111111-1111-1111-1111-111111111111',vendor_id:'vendor',price:700,status:'approved',is_active:true,weight_kg:0.5,length_cm:25,width_cm:20,height_cm:5}]:{id:'pickup',dhl_address:{countryCode:'KE',city:'Nairobi',postalCode:'00100',street:'Store'}}}).then(resolve);}};return q;}};
 const mocks={
  '../_shared/littleCab/http.ts':{authenticated:async()=>({user:{id:'customer'}}),corsHeaders:{},json:body=>body},
  '../_shared/littleCab/client.ts':{adminDb:db},
  '../_shared/shipping/parcel.ts':{postalAddress:value=>value},
  '../_shared/shipping/dhlApi.ts':{nextDhlShippingTime:()=> 'tomorrow',quoteDhl:async()=>({rates:[{productCode:'N',fee:5264.88,currency:'KES',sandbox}],packages:[]})},
  '../_shared/shipping/myDhl.ts':{DhlRateError:Error},
 };
 vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
  {exports:{},console,Date,Deno:{serve:fn=>handler=fn,env:{get:()=>environment}},require:name=>{assert.ok(name in mocks,name);return mocks[name];}});
 return{writes,run:()=>handler({method:'POST',json:async()=>({preview,destination:{countryCode:'KE'},items:[{product_id:'11111111-1111-1111-1111-111111111111',quantity:1}]})})};
}
for(const source of sources){
 test(`${source}: test environment cannot relabel sandbox rates or create a payable quote`,async()=>{
  const e=endpoint(source,{environment:'test',sandbox:true});const result=await e.run();
  assert.equal(result.payable,false);assert.equal(result.parcels[0].rates[0].sandbox,true);assert.equal(e.writes.length,0);
 });
 test(`${source}: sandbox rates remain non-payable even when environment says production`,async()=>{
  const e=endpoint(source,{environment:'production',sandbox:true});assert.equal((await e.run()).payable,false);assert.equal(e.writes.length,0);
 });
 test(`${source}: production rates retain the exact provider fee`,async()=>{
  const e=endpoint(source,{environment:'production',sandbox:false});const result=await e.run();
  assert.equal(result.payable,true);assert.equal(e.writes.length,1);assert.equal(e.writes[0].fee_kes,5264.88);
 });
 test(`${source}: admin previews never create payable quotes`,async()=>{
  const e=endpoint(source,{environment:'production',sandbox:false,preview:true});assert.equal((await e.run()).payable,false);assert.equal(e.writes.length,0);
 });
}
