import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {test} from 'node:test';
function load(path,mocks={},globals={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Date,Response,console,...globals,require:key=>{assert(key in mocks,key);return mocks[key];}});return exports;}
const {securityGate}=load('supabase/functions/_shared/security.ts',{}, {Deno:{env:{get:()=> 'server-secret'}}});
const tariffs=load('supabase/functions/_shared/shipping/fargoTariffs.ts');
const parcel=load('supabase/functions/_shared/shipping/parcel.ts');
async function quote(provider,sameVendor,failSave=false){
 let handler;const saved=[],requests=[];
 const products=[1,2].map(n=>({id:`11111111-1111-4111-8111-11111111111${n}`,vendor_id:sameVendor?'v1':`v${n}`,price:1000,status:'approved',is_active:true,banned:false,stock_quantity:10,weight_kg:1,length_cm:10,width_cm:10,height_cm:10}));
 const db={auth:{getUser:async()=>({data:{user:{id:"customer"}}})},rpc:async()=>({data:true}),from:table=>{let value;const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,maybeSingle:()=>q,single:()=>q,insert:v=>{value=v;saved.push(v);return q;},then:resolve=>Promise.resolve(value?{data:failSave?null:{id:'quote-'+saved.length},error:failSave?{message:'write failed'}:null}:{data:table==='products'?products:{id:'pickup',address:'Test store',dhl_address:{countryCode:'KE',city:'Nairobi',county:'Nairobi',postalCode:'00100',street:'Test store'}}}).then(resolve)};return q;}};
 class DhlRateError extends Error{}
 const mocks={'../_shared/security.ts':{securityGate},'../_shared/littleCab/http.ts':{authenticated:async()=>({user:{id:'customer'}}),corsHeaders:{},json:(body,status=200)=>({body,status})},'../_shared/littleCab/client.ts':{adminDb:db},'../_shared/shipping/fargoTariffs.ts':tariffs,'../_shared/shipping/parcel.ts':parcel,'../_shared/shipping/myDhl.ts':{DhlRateError},'../_shared/shipping/dhlApi.ts':{nextDhlShippingTime:()=> '2026-11-04T12:00:00Z',quoteDhl:async input=>{requests.push(input);return{rates:[{fee:400,currency:'KES',sandbox:false,productCode:'P'}],packages:[]};}}};
 load(`supabase/functions/${provider}-quote/index.ts`,mocks,{Deno:{serve:fn=>{handler=fn;}}});
 const result=await handler({method:'POST',headers:{get:()=> 'Bearer user-token'},json:async()=>({customerId:'attacker',fee:1,branchName:'Nakuru',street:'Test street',destination:{countryCode:'KE',city:'Nakuru',postalCode:'20100',street:'Test street'},items:products.map(p=>({product_id:p.id,quantity:1,product:{weight_kg:0.001,price:1}}))})});
 return{result,saved,requests};
}
for(const provider of ['dhl','fargo'])for(const sameVendor of [true,false])test(`${provider}: two products from ${sameVendor?'one vendor get one fare':'two vendors get separate fares'}`,async()=>{
 const h=await quote(provider,sameVendor);assert.equal(h.result.status,200);assert.equal(h.result.body.payable,true);
 assert.equal(h.saved.length,sameVendor?1:2);assert.equal(h.result.body.parcels.length,sameVendor?1:2);
 assert(h.saved.every(q=>q.customer_id==='customer' && q.fee_kes>1));
 assert.equal(h.saved.reduce((n,q)=>n+q.dhl_quote.items.length,0),2);
 if(provider==='fargo')assert.equal(h.saved[0].dhl_quote.weightKg,sameVendor?2:1);
 else assert.equal(h.requests.length,sameVendor?1:2);
});
test('Fargo save failure never returns a fabricated quote or a payable checkout',async()=>{
 const h=await quote('fargo',true,true);assert.equal(h.result.status,503);assert.notEqual(h.result.body.payable,true);assert.equal(h.result.body.parcels,undefined);
});
test('international DHL booking never calls the DHL shipment API',async()=>{
 const patches=[];const q={update:p=>{patches.push(p);return q;},eq:()=>q,then:resolve=>Promise.resolve({error:null}).then(resolve)};
 const booking=load('supabase/functions/_shared/shipping/booking.ts',{
  '../littleCab/client.ts':{adminDb:{from:()=>q}},'./dhlApi.ts':{createDhlShipment:()=>assert.fail('International bookings must be manual')},'./myDhl.ts':{dhlAccessConfigured:()=>assert.fail('No API access required for the manual hold')},
 });
 await booking.processDhlBooking({order_id:'o',vendor_id:'v',attempt_id:'a'},{},{shipping_destination:{countryCode:'GB'}});
 assert.equal(patches[0].booking_state,'blocked');assert.match(patches[0].last_error,/manual admin booking/);
});
