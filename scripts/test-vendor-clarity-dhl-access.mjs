import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {readFileSync} from 'node:fs';
const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
function load(path,mocks={},globals={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,
 {exports,console,URL,URLSearchParams,AbortSignal,btoa,...globals,require:name=>{assert.ok(name in mocks,name);return mocks[name];}});return exports;
}
const input={origin:{countryCode:'KE',city:'Nairobi',postalCode:'00100'},destination:{countryCode:'KE',city:'Mombasa',postalCode:'80100'},package:{weightKg:1.2,lengthCm:20,widthCm:15,heightCm:10},plannedShippingDate:'2026-10-21'};
function rateClient(env={},fetch=()=>assert.fail('No network request expected')) {
 return load('supabase/functions/_shared/shipping/myDhl.ts',{}, {Deno:{env:{get:name=>env[name]}},fetch});
}
const credentials={DHL_API_USERNAME:'example-user',DHL_API_PASSWORD:'example-secret',DHL_ACCOUNT_NUMBER:'example-account'};
test('DHL cannot request or invent account rates before credentials exist',async()=>{
 await assert.rejects(rateClient().getMyDhlRates(input),e=>e.code==='DHL_NOT_CONFIGURED');
});
test('DHL rate client uses authenticated read-only official endpoint and preserves the actual KES rate',async()=>{
 let requests=0;const api=rateClient(credentials,async(url,options)=>{requests++;const u=new URL(url);assert.equal(u.origin,'https://express.api.dhl.com');assert.equal(u.pathname,'/mydhlapi/test/rates');assert.equal(u.searchParams.get('weight'),'1.2');assert.equal(u.searchParams.get('unitOfMeasurement'),'metric');assert.equal(u.searchParams.get('accountNumber'),'example-account');assert.equal(options.headers.Authorization,'Basic '+btoa('example-user:example-secret'));assert.ok(!options.method || options.method==='GET');return{ok:true,json:async()=>({products:[{productCode:'N',productName:'EXPRESS DOMESTIC',totalPrice:[{currencyType:'BILLC',priceCurrency:'KES',price:3250.75}]}]})};});
 const rows=await api.getMyDhlRates(input);assert.equal(requests,1);assert.equal(rows[0].fee,3250.75);assert.equal(rows[0].sandbox,true);assert.ok(!JSON.stringify(rows).includes('example-secret'));
});
test('DHL does not guess parcel dimensions, convert foreign prices or expose provider errors',async()=>{
 await assert.rejects(rateClient(credentials).getMyDhlRates({...input,package:{...input.package,weightKg:0}}),e=>e.code==='DHL_PACKAGE_REQUIRED');
 await assert.rejects(rateClient(credentials,async()=>({ok:true,json:async()=>({products:[{productCode:'N',totalPrice:[{currencyType:'BILLC',priceCurrency:'USD',price:10}]}]})})).getMyDhlRates(input),e=>e.code==='DHL_NO_KES_RATE');
 await assert.rejects(rateClient(credentials,async()=>({ok:false,status:401,json:async()=>({error:'example-secret'})})).getMyDhlRates(input),e=>e.status===401 && !e.message.includes('example-secret'));
});
test('all payment platforms reject old flat DHL quotes before opening payment',async()=>{
 const {requireConfirmedDhlQuote}=load('supabase/functions/myplug-pay/checkoutValidation.ts');
 const db=quotes=>({from:()=>({select(){return this;},eq:async()=>({data:quotes})})});
 for(const policy of ['dhl_domestic_flat_2000','dhl_flat_2000','legacy_quote'])await assert.rejects(requireConfirmedDhlQuote(db([{courier_provider:'dhl',pricing_policy:policy}]),'order'),/fresh DHL/);
 await assert.rejects(requireConfirmedDhlQuote(db([{courier_provider:'dhl',pricing_policy:'dhl_account_rate'}]),'order'),/fresh production DHL/);
 await requireConfirmedDhlQuote(db([{courier_provider:'little_cab',pricing_policy:'little_cab_upper_estimate'}]),'order');
});
function vendorScreen({canAccept=true,state='awaiting_acceptance',fail=false}={}) {
 const order={id:'order',order_number:'OR-TEST',status:'paid',booking_state:state,total_amount:100,created_at:'2026-10-20T08:00:00Z',items:[{vendor_id:'vendor',quantity:1}]};
 let index=0,accepted=0;const notices=[],states=[[order],false,null,'all','',null];
 const actions=load(`${app}/src/lib/vendorOrderActions.ts`);
 const Component=load(`${app}/src/components/VendorOrders.tsx`,{
  react:{...React,useState:()=>[states[index++],()=>{}],useRef:value=>({current:value}),useEffect:()=>{}},'react/jsx-runtime':jsx,
  'react-router-dom':{useParams:()=>({})},'date-fns':{format:()=> 'Oct 20'},
  'lucide-react':new Proxy({},{get:()=>()=>null}),
  '@/lib/vendorOrderActions':actions,
  '@/services/deliveryService':{DeliveryService:{acceptVendorOrder:async id=>{assert.equal(id,'order');accepted++;if(fail)throw Error('Network unavailable');}}},
  '@/hooks/useVendorAcceptance':{useVendorAcceptance:()=>({canAccept,reason:'Accept orders 8am–10pm.'})},
  '@/hooks/useVendorOrders':{useVendorOrders:()=>({data:null})},
  '@/services/orderService':{OrderService:{getVendorOrders:async()=>[order]}},
  '@/integrations/supabase/client':{supabase:{auth:{getUser:async()=>({data:{user:{id:'vendor'}}})}}},
  '@/hooks/use-toast':{useToast:()=>({toast:value=>notices.push(value)})},
  '@/hooks/useCatalogRefresh':{useCatalogRefresh:()=>0},'@/hooks/useBackDismiss':{useBackDismiss:()=>{}},
  '@/components/vendor/VendorRiderStatus':{default:()=>null},'./vendor/VendorOrderDetail':{default:()=>null},
 }).default;
 const buttons=[];function walk(node,inside=false){if(!node)return;if(Array.isArray(node)){node.forEach(n=>walk(n,inside));return;}if(typeof node!=='object')return;if(node.type==='button'){assert.equal(inside,false,'Do not nest action buttons');buttons.push(node);}walk(node.props?.children,inside || node.type==='button');}
 const tree=Component({vendorId:'vendor'});walk(tree);
 const text=node=>Array.isArray(node)?node.map(text).join(''):typeof node==='string'?node:node?.props?text(node.props.children):'';
 return{accept:buttons.find(b=>text(b).trim()==='Accept order'),notices,accepted:()=>accepted};
}
test('vendor can accept directly on the order card and sees a short success message',async()=>{
 const page=vendorScreen();assert.ok(page.accept);assert.equal(page.accept.props.disabled,false);page.accept.props.onClick();await new Promise(setImmediate);assert.equal(page.accepted(),1);assert.equal(page.notices[0].title,'Order accepted');
});
test('vendor acceptance still respects hours, verification and already accepted parcels',async()=>{
 const closed=vendorScreen({canAccept:false});assert.equal(closed.accept.props.disabled,true);closed.accept.props.onClick();await new Promise(setImmediate);assert.equal(closed.accepted(),0);
 for(const state of ['verification_pending','queued','processing','submitted','needs_review','blocked','booked','pickup'])assert.equal(vendorScreen({state}).accept,undefined);
 const failed=vendorScreen({fail:true});failed.accept.props.onClick();await new Promise(setImmediate);assert.equal(failed.notices[0].title,'Could not accept order');
});
