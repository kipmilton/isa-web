import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const exports={};vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/vendorPickupPayload.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {vendorPickupPayload}=exports;
const postal={countryCode:'KE',county:'Nairobi',city:'Nairobi',postalCode:'00100',street:'Example Building'};
test('complete DHL pickup can be saved without repeating the older address field',()=>{
 const p=vendorPickupPayload({vendor_id:'vendor',address:'',dhl_address:postal});assert.match(p.address,/Example Building.*00100/);assert.equal(p.dhl_address.postalCode,'00100');
});
test('DHL edits preserve existing GPS pickup and strip server metadata',()=>{
 const p=vendorPickupPayload({id:'pickup',created_at:'old',updated_at:'old',vendor_id:'vendor',address:'Existing GPS street',latitude:-1.2,longitude:36.8,dhl_address:postal});
 assert.equal(p.address,'Existing GPS street');assert.equal(p.latitude,-1.2);assert.equal(p.longitude,36.8);assert.ok(!('id' in p));assert.ok(!('created_at' in p));
});
test('postcodes are trimmed without losing leading zeros; incomplete addresses fail clearly',()=>{
 assert.equal(vendorPickupPayload({dhl_address:{...postal,postalCode:' 00100 '}}).dhl_address.postalCode,'00100');
 assert.throws(()=>vendorPickupPayload({dhl_address:{...postal,postalCode:'100'}}),/five-digit/);
 assert.throws(()=>vendorPickupPayload({address:''}),/pickup address/);
});
test('partial service updates do not require or overwrite the GPS address',()=>{
 const p=vendorPickupPayload({is_active:false},false);assert.equal(p.is_active,false);assert.ok(!('address' in p));
});
