import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {readFileSync} from 'node:fs';
function load(path,states,db){
 let index=0;const exports={};
 const mocks={react:{...React,useState:()=>[states[index++],()=>{}],useCallback:fn=>fn,useEffect:()=>{}},'react/jsx-runtime':jsx,
  '@/integrations/supabase/client':{supabase:db},'@/components/ui/button':{Button:'button'},'@/components/ui/textarea':{Textarea:'textarea'},'lucide-react':{RotateCcw:'svg'}};
 vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,
 {exports,require:n=>{assert.ok(n in mocks,n);return mocks[n];}});return exports.default;
}
function elements(node){if(!node || typeof node!=='object')return[];if(Array.isArray(node))return node.flatMap(elements);return[node,...elements(node.props?.children)];}
function operations(row,vendor){const calls=[];const db={rpc:async(name,args)=>{calls.push({name,args});return{data:[]};}};
 const Component=load('src/components/ReturnOperations.tsx',[[row],{},'',null],db);
 return{node:Component({vendor}),calls};}
test('only admins see return approval; vendors see Received only when the receipt gate permits it',()=>{
 const pending={return_id:'return',status:'pending'};
 assert.ok(!JSON.stringify(operations(pending,true).node).includes('Approve return and arrange collection'));
 assert.ok(JSON.stringify(operations(pending,false).node).includes('Approve return and arrange collection'));
 for(const can_receive of [false,true]){
  const node=operations({return_id:'return',status:'approved',can_receive},true).node;
  assert.equal(elements(node).some(e=>e.type==='button'&&e.props.children==='Received'),can_receive);
 }
});
test('vendor Received click confirms receipt with optional notes before reloading the protected code',async()=>{
 const view=operations({return_id:'return',status:'approved',can_receive:true},true);
 const button=elements(view.node).find(e=>e.type==='button'&&e.props.children==='Received');
 await button.props.onClick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.calls[0].name,'confirm_return_receipt');assert.equal(view.calls[0].args.p_return_id,'return');
 assert.ok(view.calls[0].args.p_notes);assert.equal(view.calls[1].name,'return_collection_list');
});
test('customer polling shows current approval and pickup code even when initial item status was pending',()=>{
 const Component=load('src/components/ReturnRequestPanel.tsx',[[{return_id:'return',order_id:'order',status:'approved',start_code:'0123',collection_state:'booked'}],[{item_id:'item',existing_return_id:'return',status:'pending'}],'item','','','refund',false,false,'',false],{});
 const tree=JSON.stringify(Component({orderId:'order',supportButton:null}));
 assert.ok(tree.includes('0123'));assert.ok(tree.includes('Admin approved your return'));
 assert.ok(!tree.includes('Awaiting admin approval. Collection has not been booked.'));
});
