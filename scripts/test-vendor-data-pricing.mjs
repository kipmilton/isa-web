import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
function load(path,mocks={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,Date,console:{log(){},error(){},warn(){}},require(name){assert.ok(name in mocks,'Unexpected dependency: '+name);return mocks[name];}});return exports;
}
test('VAT-inclusive prices are unchanged; exclusive prices add 16% once and round to the nearest shilling',()=>{
 for(const base of ['.',app]) {
  const {customerProductPrice:price}=load(`${base}/src/lib/productPricing.ts`);
  assert.equal(price(200.54),200.54);assert.equal(price(100,false),116);
  assert.equal(price(172.88,false),201);assert.equal(price(172.83,false),200);
  assert.equal(price(price(100,false),true),116);
  assert.throws(()=>price(-1,false));assert.throws(()=>price(NaN,false));
 }
});
const orders=[
 {id:'a',status:'awaiting_vendor_acceptance',created_at:'2026-10-17T13:00:00Z',total_amount:'500',items:[{quantity:2}]},
 {id:'b',status:'preparing',created_at:'2026-10-17T13:00:00Z',total_amount:120,items:[{quantity:1}]},
 {id:'c',status:'delivered',created_at:'2026-10-17T13:00:00Z',total_amount:100,items:[{quantity:1}]},
 {id:'d',status:'refunded',created_at:'2026-10-17T13:00:00Z',total_amount:999,items:[{quantity:4}]},
];
test('vendor metrics use paid vendor totals, accept new fulfillment statuses and exclude refunded sales',()=>{
 const api=load('src/lib/vendorOrderMetrics.ts');const m=api.vendorOrderMetrics(orders,'all',new Date('2026-10-18T06:00:00Z'));
 assert.equal(m.totalSales,720);assert.equal(m.pendingOrders,1);assert.equal(m.productsSold,4);assert.equal(m.performance,25);
 assert.equal(api.vendorOrderMetrics(orders,'today',new Date('2026-10-18T06:00:00Z')).totalSales,0);
 assert.equal(api.vendorOrderMetrics([]).performance,null);
});
test('Today/This Week/This Month start at Nairobi calendar boundaries',()=>{
 const {vendorPeriodStart:start}=load('src/lib/vendorOrderMetrics.ts');
 const now=new Date('2026-10-18T22:00:00Z'); // Monday 01:00 Nairobi.
 assert.equal(new Date(start('today',now)).toISOString(),'2026-10-18T21:00:00.000Z');
 assert.equal(new Date(start('week',now)).toISOString(),'2026-10-18T21:00:00.000Z');
 assert.equal(new Date(start('month',now)).toISOString(),'2026-09-30T21:00:00.000Z');
});
test('app creates matching order and payment amounts without a second VAT charge',async()=>{
 const saved={};
 const db={async rpc(name){return{name,data:name==='generate_order_number'?'ORDER-TEST':null};},from(table){let value;const q={insert(p){value=p;saved[table]=p;return q;},select(){return q;},async single(){return{data:{id:table+'-id',...value}};},then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 const {OrderService}=load(`${app}/src/services/orderService.ts`,{
  '@/integrations/supabase/client':{supabase:db},'./currencyService':{},'./notificationService':{},
 });
 OrderService.getCartItems=async()=>[{product_id:'p',quantity:3,product:{price:100,name:'Product',vendor_id:'v'}}];OrderService.clearCart=async()=>{};
 const order=await OrderService.createOrder('customer',{shipping_address:{street:'Address'},billing_address:{street:'Address'},customer_email:'test@example.invalid',delivery_fee:25,payment_method:'pesapal'});
 assert.equal(order.total_amount,325);assert.equal(saved.orders.subtotal,300);assert.equal(saved.orders.tax_amount,0);assert.equal(saved.payments.amount,325);
});
