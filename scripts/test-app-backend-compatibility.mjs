import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {test} from 'node:test';
function load(path,mocks,globals={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{exports,console,URL,...globals,require:key=>{assert(key in mocks,key);return mocks[key];}});return exports;}
function order(){
 const calls=[];
 const product={id:'p',vendor_id:'v',name:'Product',price:1000,currency:'KES',status:'approved',is_active:true,banned:false,stock_quantity:10};
 const supabase={rpc:async(name,args)=>{calls.push({name,args});return{data:name==='generate_order_number'?'ORDER-1':null,error:null};},from:table=>{
  assert.notEqual(table,'transactions','The browser must not link or create transactions');let payload;
  const q={insert:value=>{payload=value;calls.push({table,payload});return q;},select:()=>q,in:async()=>({data:[product],error:null}),single:async()=>({data:{id:'order-1',...payload},error:null}),then:resolve=>Promise.resolve({data:null,error:null}).then(resolve)};return q;
 }};
 return{...load('src/services/orderService.ts',{'@/integrations/supabase/client':{supabase}}),calls};
}
const input={items:[{product_id:'p',quantity:1,unit_price:1000}],subtotal:1000,total_amount:1100,delivery_fee:100,delivery_estimate_ids:['quote-1']};
test('website rejects a one-shilling product price before creating an order',async()=>{
 const h=order();await assert.rejects(h.OrderService.createOrder('customer',{...input,items:[{product_id:'p',quantity:1,unit_price:1}],subtotal:1,total_amount:101}),/Cart prices changed/);
 assert.equal(h.calls.filter(c=>c.table==='orders').length,0);
});
test('website uses catalog price and charges products plus saved delivery total',async()=>{
 const h=order();const result=await h.OrderService.createOrder('customer',{...input,items:[{product_id:'p',quantity:1,unit_price:1}]});
 assert.equal(result.total_amount,1100);assert.equal(result.items[0].unit_price,1000);
 assert.equal(h.calls.find(c=>c.table==='payments').payload.amount,1100);
 assert.equal(result.payment_status,'pending');assert.equal(result.status,'pending');
});
test('website rejects pre-paid flags, pre-linked transactions and aggregate overstock',async()=>{
 for(const patch of [{payment_status:'completed'},{transaction_id:'old-payment'}, {items:[{product_id:'p',quantity:6},{product_id:'p',quantity:6}]}]){
  const h=order();await assert.rejects(h.OrderService.createOrder('customer',{...input,...patch}));
  assert.equal(h.calls.filter(c=>c.table==='orders').length,0);
 }
});
test('customer shipping queries only the safe delivery projection and drops phone values',async()=>{
 const tables=[],orders=[{id:'o',items:[{product_name:'Product',quantity:1,unit_price:1000,vendor_id:'v'}]}];
 const privateRows=[{id:'d',order_id:'o',vendor_id:'v',driver_name:'Test rider',driver_phone:'+254712345678',courier_provider:'little_cab'}];
 const supabase={from:table=>{tables.push(table);const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,not:()=>q,then:resolve=>Promise.resolve({data:table==='orders'?orders:table==='customer_deliveries_safe'?privateRows:[],error:null}).then(resolve)};return q;}};
 const service=load('src/services/customerShipmentService.ts',{'@/integrations/supabase/client':{supabase}});
 const shipments=await service.loadCustomerShipments('customer');
 assert(tables.includes('customer_deliveries_safe'));assert(!tables.includes('deliveries'));
 assert(!JSON.stringify(shipments).includes('+254712345678'));assert.equal(shipments[0].driver_name,'Test rider');
});
test('delivery progress renders all vendor parcels without rider phone numbers',()=>{
 let cursor=0;const states=[[{id:'a',status:'in_transit',driver_name:'Rider One',driver_phone:'+254712345678'},{id:'b',status:'driver_assigned',driver_name:'Rider Two',driver_phone:'+254798765432'}],false];
 const jsx=(type,props)=>({type,props});
 const Page=load('src/components/delivery/DeliveryTracker.tsx',{
  react:{useEffect(){},useState:()=>[states[cursor++],()=>{}]},'react/jsx-runtime':{jsx,jsxs:jsx},
  '@/integrations/supabase/client':{supabase:{}},'@/components/ui/badge':{Badge:'badge'},'lucide-react':{CheckCircle2:'done',Circle:'circle',Truck:'truck',User:'user'},
 }).default;
 const rendered=JSON.stringify(Page({orderId:'o'}));assert(rendered.includes('Parcel 1'));assert(rendered.includes('Parcel 2'));assert(rendered.includes('Rider One'));assert(!rendered.includes('+254'));
});
