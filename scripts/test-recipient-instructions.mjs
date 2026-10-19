import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
function load(path,mocks={}) {
 const exports={};
 vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,console,require(name){assert.ok(name in mocks,'Unexpected dependency: '+name);return mocks[name];}});
 return exports;
}
const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
for(const base of ['.',app]) {
 test(`${base}: recipient defaults to account name and accepts an edited recipient`,()=>{
  const {accountRecipientName,validateRecipientName}=load(`${base}/src/lib/orderRecipient.ts`);
  assert.equal(accountRecipientName({first_name:'Cynthia',last_name:'Wamucii'}),'Cynthia Wamucii');
  assert.equal(accountRecipientName({user_metadata:{full_name:'Google User'}}),'Google User');
  assert.equal(validateRecipientName('  Another Recipient  '),'Another Recipient');
  assert.throws(()=>validateRecipientName('  '));assert.throws(()=>validateRecipientName('a'.repeat(121)));
 });
 test(`${base}: packaging instructions cannot enter the courier helper`,()=>{
  const {courierInstructions}=load(`${base}/src/lib/orderRecipient.ts`);
  assert.equal(courierInstructions(['Call on arrival'],'House 12'),'Call on arrival | House 12');
 });
 test(`${base}: courier uses edited recipient and delivery instructions only`,()=>{
  const {deliveryRecipient}=load(`${base}/supabase/functions/_shared/littleCab/recipient.ts`);
  const person={first_name:'Account',last_name:'Owner'};
  const result=deliveryRecipient({recipient_name:'Gift Recipient',delivery_instructions:'Call at gate',packaging_instructions:'Wrap in blue',notes:'legacy mixed packaging'},person);
  assert.equal(result.name,'Gift Recipient');assert.equal(result.instructions,'Call at gate');
  assert.equal(deliveryRecipient({delivery_instructions:'',notes:'legacy'},person).instructions,'');
  assert.equal(deliveryRecipient({notes:'legacy'},person).instructions,'legacy');
  assert.equal(deliveryRecipient({},person).name,'Account Owner');
 });
}
test('app order creation persists the three separate fields without mixing instructions',async()=>{
 const saved={};
 const db={async rpc(name){return{data:name==='generate_order_number'?'ORDER-TEST':null};},from(table){let value;const q={insert(p){value=p;saved[table]=p;return q;},select(){return q;},async single(){return{data:{id:table+'-id',...value}};},then(resolve){return Promise.resolve({}).then(resolve);}};return q;}};
 const {OrderService}=load(`${app}/src/services/orderService.ts`,{'@/integrations/supabase/client':{supabase:db},'./currencyService':{},'./notificationService':{},'./loyaltyService':{LoyaltyService:{awardSpendingPoints:async()=>{}}}});
 OrderService.getCartItems=async()=>[{product_id:'p',quantity:1,product:{price:100,name:'Product',vendor_id:'v'}}];OrderService.clearCart=async()=>{};
 await OrderService.createOrder('customer',{shipping_address:{street:'Private dropoff'},billing_address:{street:'Private dropoff'},customer_email:'test@example.invalid',delivery_fee:25,payment_method:'pesapal',recipient_name:'Other Recipient',delivery_instructions:'Call gate',packaging_instructions:'Wrap carefully'});
 assert.equal(saved.orders.recipient_name,'Other Recipient');assert.equal(saved.orders.delivery_instructions,'Call gate');assert.equal(saved.orders.packaging_instructions,'Wrap carefully');
});
