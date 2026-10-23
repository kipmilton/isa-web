import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(path,mocks={},globals={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,structuredClone,AbortSignal,btoa,URL,URLSearchParams,...globals,require:name=>{assert.ok(name in mocks,name);return mocks[name];}});return exports;}
const parcel=load('supabase/functions/_shared/shipping/parcel.ts');
const origin={countryCode:'KE',city:'Nairobi',postalCode:'00100',street:'Example store, Test Road'};
const destination={countryCode:'KE',city:'Mombasa',postalCode:'80100',street:'Example building'};
const credentials={DHL_API_USERNAME:'test',DHL_API_PASSWORD:'secret',DHL_ACCOUNT_NUMBER:'123456789'};
function api(fetch,env=credentials){return load('supabase/functions/_shared/shipping/dhlApi.ts',{'./customs.ts':load('supabase/functions/_shared/shipping/customs.ts',{'./parcel.ts':parcel}),'./parcel.ts':parcel,'./myDhl.ts':load('supabase/functions/_shared/shipping/myDhl.ts',{}, {Deno:{env:{get:k=>env[k]}}})},{fetch,Deno:{env:{get:k=>env[k]}}});}
test('missing product measurements use approved defaults and quantity is preserved',()=>{
 const p=parcel.dhlPackages([{quantity:2,product:{}}]);assert.equal(p.length,2);assert.equal(p[0].weight,1.5);assert.deepEqual(JSON.parse(JSON.stringify(p[0].dimensions)),{length:30,width:10,height:40});
 assert.equal(parcel.dhlPackages([{quantity:1,product:{weight_kg:2,length_cm:50}}])[0].dimensions.length,50);
 assert.throws(()=>parcel.dhlPackages([{quantity:1,product:{weight_kg:-1}}]));assert.throws(()=>parcel.dhlPackages([{quantity:0}]));
});
test('DHL postal addresses need no GPS and preserve leading zeros',()=>{
 assert.equal(parcel.postalAddress(origin).postalCode,'00100');assert.throws(()=>parcel.postalAddress({...origin,postalCode:'100'}));assert.throws(()=>parcel.postalAddress({...origin,street:''}));
 assert.equal(parcel.postalAddress({countryCode:'AE',city:'Dubai',street:'Example street'}).postalCode,'');
});
test('multi-package quote sends postal endpoints and actual defaults to official sandbox',async()=>{
 const client=api(async(url,options)=>{assert.equal(url,'https://express.api.dhl.com/mydhlapi/test/rates');assert.equal(options.method,'POST');const b=JSON.parse(options.body);assert.equal(b.customerDetails.shipperDetails.postalCode,'00100');assert.equal(b.customerDetails.receiverDetails.postalCode,'80100');assert.equal(b.packages.length,2);assert.equal(b.packages[0].weight,1.5);assert.ok(!options.body.includes('latitude'));return {ok:true,json:async()=>({products:[{productCode:'N',productName:'Domestic',totalPrice:[{currencyType:'BILLC',priceCurrency:'KES',price:3210.54}]}]})};});
 const q=await client.quoteDhl({origin,destination,items:[{quantity:2}],declaredValue:1000,shippingDateTime:'2026-10-22T10:00:00GMT+03:00'});assert.equal(q.rates[0].fee,3210.54);assert.equal(q.rates[0].sandbox,true);
});
test('no credentials cannot produce a quote, and unsupported currency is rejected',async()=>{
 const input={origin,destination,items:[{quantity:1}],declaredValue:100,shippingDateTime:'2026-10-22T10:00:00GMT+03:00'};
 await assert.rejects(api(()=>assert.fail('No network'),{}).quoteDhl(input),/DHL_NOT_CONFIGURED/);
 await assert.rejects(api(async()=>({ok:true,json:async()=>({products:[{productCode:'N',totalPrice:[{currencyType:'BILLC',priceCurrency:'USD',price:1}]}]})})).quoteDhl(input),/DHL_NO_KES_RATE/);
});
test('domestic shipment requests vendor pickup, recipient contacts, and account product; international needs customs',()=>{
 const client=api(()=>assert.fail('No network'));
 const input={origin,destination,items:[{quantity:1}],shipper:{name:'Vendor',phone:'254700000000'},receiver:{name:'Recipient',phone:'254711111111'},productCode:'N',shippingDateTime:'2026-10-22T10:00:00GMT+03:00',reference:'TEST-ONLY',accountNumber:'123456789'};
 const request=client.buildDhlShipment(input);assert.equal(request.pickup.isRequested,true);assert.equal(request.customerDetails.receiverDetails.contactInformation.fullName,'Recipient');assert.equal(request.customerDetails.receiverDetails.contactInformation.phone,'254711111111');assert.equal(request.productCode,'N');
 assert.throws(()=>client.buildDhlShipment({...input,destination:{...destination,countryCode:'GB'}}),/CUSTOMS_REVIEW/);
});
test('shipment POST is never retried after an ambiguous network response',async()=>{
 let calls=0;const client=api(async()=>{calls++;throw Error('Socket lost');});await assert.rejects(client.createDhlShipment({test:true},'attempt'),/DHL_RESULT_UNKNOWN/);assert.equal(calls,1);
});
test('tracking uses shipment events, never treats query success as delivery, and ignores unknown states',()=>{
 const {dhlTrackingStatus}=load('supabase/functions/_shared/shipping/tracking.ts',{'../littleCab/client.ts':{},'./myDhl.ts':{},'./dhlApi.ts':{}});
 assert.equal(dhlTrackingStatus({status:'Success',events:[]}),null);
 assert.equal(dhlTrackingStatus({events:[{date:'2026-10-20',time:'10:00',typeCode:'PU',description:'Shipment picked up'}]}),'picked_up');
 assert.equal(dhlTrackingStatus({events:[{date:'2026-10-20',time:'10:00',description:'Delivered'},{date:'2026-10-19',time:'10:00',typeCode:'PU'}]}),'delivered');
 assert.equal(dhlTrackingStatus({events:[{description:'Not delivered'}]}),null);
});
function labelEndpoint(admin=true){
 let handler,reads=0;
 const db={from:table=>{reads++;const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,single:()=>q,then:resolve=>Promise.resolve({data:table==='deliveries'?{order_id:'o',vendor_id:'v',courier_reference:'1234567890'}:[{response_payload:{shipmentTrackingNumber:'1234567890',documents:[{typeCode:'label',imageFormat:'PDF',content:'JVBERg=='}]}}]}).then(resolve)};return q;}};
 load('supabase/functions/dhl-label/index.ts',{'../_shared/littleCab/http.ts':{corsHeaders:{},authenticated:async()=>({client:{rpc:async()=>({error:admin?null:Error('Denied')})}}),json:(body,status=200)=>new Response(JSON.stringify(body),{status})},'../_shared/littleCab/client.ts':{adminDb:db}},{Response,Deno:{serve:fn=>{handler=fn;}}});
 return {run:()=>handler(new Request('https://example.test',{method:'POST',body:JSON.stringify({deliveryId:'11111111-1111-1111-1111-111111111111'})})),reads:()=>reads};
}
test('DHL labels are admin-only before any private lookup',async()=>{
 const endpoint=labelEndpoint(false);assert.equal((await endpoint.run()).status,403);assert.equal(endpoint.reads(),0);
});
test('admin label access returns only the matching waybill PDF',async()=>{
 const endpoint=labelEndpoint();const response=await endpoint.run();assert.equal(response.status,200);assert.equal((await response.json()).filename,'DHL-label-1234567890.pdf');
});
