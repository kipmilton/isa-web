import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import React from 'react';import * as jsx from 'react/jsx-runtime';
function elements(n){if(!n||typeof n!=='object')return[];return Array.isArray(n)?n.flatMap(elements):[n,...elements(n.props?.children)];}
for(const root of ['', 'C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01/'])test(`${root?'app':'website'}: login prompt opens for pending paid orders, navigates to Orders and stays dismissed`,()=>{
 const slots=[],refs=[],effects=[];let si=0,ri=0,opened=0;const pending={id:'one',order_number:'OR-TEST',status:'paid',booking_state:'awaiting_acceptance',items:[{quantity:1,product_name:'Shirt'}]};const data={orders:[pending],isPending:false,error:null};
 const react={...React,useState:initial=>{const n=si++;if(!(n in slots))slots[n]=initial;return[slots[n],v=>slots[n]=v];},useRef:initial=>{const n=ri++;return refs[n]??=( {current:initial});},useEffect:fn=>effects.push(fn)};
 const exports={};const mocks={react,'react/jsx-runtime':jsx,'@/hooks/useVendorOrders':{useVendorOrders:()=>data},'@/components/ui/dialog':new Proxy({},{get:(_,k)=>k}),'@/components/ui/button':{Button:'button'}};
 vm.runInNewContext(ts.transpileModule(readFileSync(root+'src/components/vendor/VendorPendingOrderPrompt.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,Set,require:n=>{assert.ok(n in mocks,n);return mocks[n];}});
 const props={vendorId:'vendor',onOpenOrders:()=>opened++},render=()=>{si=ri=0;effects.length=0;const tree=exports.default(props);effects.forEach(fn=>fn());return tree;};
 render();let tree=render();assert.equal(tree.props.open,true);const button=elements(tree).find(e=>e.type==='button'&&e.props.children==='View details in Orders');assert.ok(button);button.props.onClick();assert.equal(opened,1);tree=render();assert.equal(tree.props.open,false);
 data.orders=[...data.orders,{...pending,id:'two'}];render();assert.equal(render().props.open,true);
 const accepted=['queued','processing','submitted','booked','verification_pending','blocked','needs_review'];for(const booking_state of accepted)assert.equal(exports.ordersNeedingAcceptance([{...pending,booking_state}]).length,0);
 data.orders=[];render();assert.equal(render().props.open,false);
});
