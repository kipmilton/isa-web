import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {readFileSync} from 'node:fs';
function load(path,mocks={},globals={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,console,Date,Error,URL,URLSearchParams,Response,...globals,require:n=>{assert.ok(n in mocks,n);return mocks[n];}});return exports;}
const destination={countryCode:'GB',city:'London',postalCode:'SW1A 1AA',street:'Example street'};
const productId='11111111-1111-1111-1111-111111111111';
const items=[{product_id:productId,quantity:1}];
function service(response){
 const invoke=async(name,options)=>{assert.equal(name,'dhl-quote');assert.equal(options.body.destination.countryCode,'GB');return response;};
 return load('src/services/dhlCheckoutService.ts',{'@/integrations/supabase/client':{supabase:{functions:{invoke}}}}).getDhlCheckoutQuote;
}
test('saved account quotes continue checkout with the exact per-vendor total',async()=>{
 const get=service({data:{payable:true,parcels:[{estimateId:'one',rates:[{fee:4000.75,currency:'KES',sandbox:false}]},{estimateId:'two',rates:[{fee:3500.25,currency:'KES',sandbox:false}]}]}});
 const q=await get(destination,items);assert.equal(q.total,7501);assert.equal(q.ids.join(','),'one,two');
});
test('provider failure stays in checkout and preserves a retry message',async()=>{
 await assert.rejects(service({error:{context:new Response(JSON.stringify({error:'Delivery rates are temporarily unavailable. Please try again.'}))}})(destination,items),/Please try again/);
 for(const data of [null,{payable:false,parcels:[]},{payable:true,parcels:[]}])await assert.rejects(service({data})(destination,items),/temporarily unavailable/);
});
test('preview, missing quote IDs, foreign currencies and invalid fees cannot reach payment',async()=>{
 for(const parcel of [{rates:[{fee:1,currency:'KES',sandbox:false}]},{estimateId:'id',rates:[{fee:1,currency:'KES',sandbox:true}]},{estimateId:'id',rates:[{fee:1,currency:'USD',sandbox:false}]},{estimateId:'id',rates:[{fee:-1,currency:'KES',sandbox:false}]}])await assert.rejects(service({data:{payable:true,parcels:[parcel]}})(destination,items));
});
function endpoint({countryCode='KE',preview=false,sandbox=false,fail=false}={}){
 let handler;const writes=[],reads=[];
 const db={from:table=>{reads.push(table);let value;const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,single:()=>q,maybeSingle:()=>q,insert:v=>{value=v;writes.push({table,value});return q;},then:resolve=>Promise.resolve({data:value?{id:'saved-quote'}:table==='products'?[{id:productId,vendor_id:'vendor',price:500,status:'approved',is_active:true,weight_kg:0.5,length_cm:25,width_cm:20,height_cm:5}]:table==='app_settings'?{value:'true'}:{id:'pickup',dhl_address:{countryCode:'KE',city:'Nairobi',street:'Test store',postalCode:'00100'}}}).then(resolve)};return q;}};
 const parcel=load('supabase/functions/_shared/shipping/parcel.ts');
 class DhlRateError extends Error{constructor(code){super(code);this.code=code;}}
 load('supabase/functions/dhl-quote/index.ts',{'../_shared/littleCab/http.ts':{authenticated:async()=>({user:{id:'customer'}}),corsHeaders:{},json:(body,status=200)=>({body,status})},'../_shared/littleCab/client.ts':{adminDb:db},'../_shared/shipping/parcel.ts':parcel,'../_shared/shipping/myDhl.ts':{DhlRateError},'../_shared/shipping/dhlApi.ts':{nextDhlShippingTime:()=> '2026-10-22T10:00:00GMT+03:00',quoteDhl:async input=>{assert.equal(input.origin.postalCode,'00100');assert.ok(!('latitude' in input.origin));if(fail)throw new DhlRateError('DHL_NOT_CONFIGURED');return{rates:[{productCode:'P',fee:3210.54,currency:'KES',sandbox}],packages:[]};}}},{Deno:{serve:fn=>handler=fn,env:{get:()=> 'true'}}});
 return {call:()=>handler({method:'POST',json:async()=>({destination:{...destination,countryCode,postalCode:countryCode==='KE'?'80100':'SW1A 1AA'},items,preview})}),writes,reads};
}
for(const countryCode of ['KE','GB'])test(`${countryCode}: live account fee is saved for ordinary checkout without creating an enquiry or order`,async()=>{
 const e=endpoint({countryCode});const result=await e.call();assert.equal(result.status,200);assert.equal(result.body.payable,true);assert.equal(result.body.parcels[0].estimateId,'saved-quote');assert.equal(e.writes.length,1);assert.equal(e.writes[0].table,'delivery_estimates');assert.equal(e.writes[0].value.fee_kes,3210.54);assert.equal(e.writes[0].value.shipping_zone,countryCode==='KE'?'rest_of_kenya':'international');assert.ok(!e.reads.includes('support_tickets'));assert.ok(!e.reads.includes('orders'));
});
test('international checkout saves an explicit admin-customs hold and recipient-paid duties',async()=>{const e=endpoint({countryCode:'GB'});const r=await e.call();assert.equal(r.status,200);assert.equal(e.writes[0].value.dhl_quote.customsReviewRequired,true);assert.equal(e.writes[0].value.dhl_quote.dutiesPayer,'recipient');});
test('sandbox and admin preview quotes never become payable; failed rates create no enquiry',async()=>{
 for(const options of [{sandbox:true},{preview:true}]){const e=endpoint(options);assert.equal((await e.call()).body.payable,false);assert.equal(e.writes.length,0);}
 const e=endpoint({fail:true});assert.equal((await e.call()).status,503);assert.equal(e.writes.length,0);assert.ok(!e.reads.includes('support_tickets'));
});
function form(zone,onQuoteRequest){
 const values=['Mombasa','Bamburi|80101','Example building','GB','London','','SW1A 1AA','Recipient','+254700000000',false,''];let index=0;const states=[];
 const data=load('src/data/dhlLocations.ts');
 const Component=load('src/components/checkout/DhlDestinationForm.tsx',{react:{...React,useState:()=>[values[index++],v=>states.push(v)]},'react/jsx-runtime':jsx,'lucide-react':new Proxy({},{get:()=>()=>null}),'@/data/dhlLocations':data}).default;
 return {node:Component({zone,onBack:()=>{},onQuoteRequest}),states};
}
test('the address form continues directly after fetching a fee and has no enquiry success panel',async()=>{
 let called=0;const f=form('international',async d=>{assert.equal(d.countryCode,'GB');called++;});
 assert.equal(f.node.type,'form');await f.node.props.onSubmit({preventDefault(){}});assert.equal(called,1);assert.ok(!JSON.stringify(f.node).includes('Shipping quote requested'));
});
test('a failed quote leaves the form available for retry with the error visible',async()=>{
 const f=form('rest_of_kenya',async()=>{throw new Error('Try again');});await f.node.props.onSubmit({preventDefault(){}});assert.ok(f.states.includes('Try again'));assert.equal(f.states.at(-1),false);
});
