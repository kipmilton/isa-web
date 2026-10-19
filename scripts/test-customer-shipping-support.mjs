import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const app='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
function load(path, db) {
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
 {exports,URL,console,require(name){if(name==='@/integrations/supabase/client')return{supabase:db};throw Error(name);}});return exports;
}
for (const base of ['.',app]) {
 test(`${base}: a multi-vendor order shows each rider's actual status and only their parcel items`,()=>{
  const {buildCustomerShipments}=load(`${base}/src/services/customerShipmentService.ts`);
  const orders=[{id:'order',order_number:'OR-TEST',status:'preparing',items:[{vendor_id:'a',product_name:'A'},{vendor_id:'b',product_name:'B'}]}];
  const rows=buildCustomerShipments(orders,[{id:'one',order_id:'order',vendor_id:'a',status:'delivered',driver_name:'Rider A',completed_at:'2026-10-18T05:00:00Z'}, {id:'two',order_id:'order',vendor_id:'b',status:'in_transit',driver_name:'Rider B'}]);
  assert.equal(rows.length,2);assert.equal(rows[0].status,'delivered');assert.equal(rows[0].items[0].product_name,'A');assert.equal(rows[0].items.length,1);
  assert.equal(rows[1].status,'in_transit');assert.equal(rows[1].driver_name,'Rider B');assert.equal(rows[1].items[0].product_name,'B');
  assert.equal(rows[1].estimated_delivery_date,undefined);
 });
 test(`${base}: an order without a rider keeps its actual order status`,()=>{
  const {buildCustomerShipments}=load(`${base}/src/services/customerShipmentService.ts`);
  const row=buildCustomerShipments([{id:'o',status:'awaiting_vendor_acceptance',items:[]}],[])[0];
  assert.equal(row.status,'awaiting_vendor_acceptance');assert.equal(row.driver_name,undefined);assert.equal(row.tracking_url,undefined);
 });
 test(`${base}: tracking links reject executable, insecure and credential URLs`,()=>{
  const {safeTrackingLink}=load(`${base}/src/services/customerShipmentService.ts`);
  for(const value of ['javascript:alert(1)','http://track.example/ride','https://u:p@track.example/ride',null])assert.equal(safeTrackingLink(value),undefined);
  assert.equal(safeTrackingLink('https://track.example/ride'),'https://track.example/ride');
 });
}
test('app support creates a ticket in the admin inbox table and reports insertion errors',async()=>{
 let saved,fail=false;
 const db={auth:{getUser:async()=>({data:{user:{id:'customer'}}})},from(table){assert.equal(table,'support_tickets');const q={insert(value){saved=value;return q;},select(){return q;},async single(){return fail?{error:{message:'denied'}}:{data:{id:'ticket',...saved}};}};return q;}};
 const {SupportService}=load(`${app}/src/services/supportService.ts`,db);
 const result=await SupportService.createTicket({subject:' Order OR-TEST ',message:' Help with delivery ',category:'order',priority:'medium'});
 assert.equal(result.data.id,'ticket');assert.equal(saved.title,'Order OR-TEST');assert.equal(saved.description,'Help with delivery');assert.equal(saved.user_id,'customer');assert.equal(saved.status,'open');
 fail=true;assert.equal((await SupportService.createTicket({subject:'Test',message:'Test',category:'order',priority:'medium'})).error.message,'denied');
});
test('app support history preserves admin replies and canonical title/description',async()=>{
 const row={id:'ticket',title:'Order help',description:'Where is it?',response:'Rider assigned',status:'resolved'};
 const db={auth:{getUser:async()=>({data:{user:{id:'customer'}}})},from(){const q={select(){return q;},eq(field,value){assert.equal(field,'user_id');assert.equal(value,'customer');return q;},async order(){return{data:[row]};}};return q;}};
 const {SupportService}=load(`${app}/src/services/supportService.ts`,db);
 assert.deepEqual((await SupportService.getMyTickets()).data,[row]);
});
