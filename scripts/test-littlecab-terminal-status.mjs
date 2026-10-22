import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const exports={};
vm.runInNewContext(ts.transpileModule(readFileSync('supabase/functions/_shared/littleCab/contracts.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
test('rated metadata does not hide the carrier ended status',()=>{
 assert.equal(exports.providerStatus({tripStatus:'RATED',status:{tripStatus:'ENDED'}}),'delivered');
 assert.equal(exports.providerStatus({tripStatus:'RATED'}),null);
 assert.equal(exports.providerStatus({tripStatus:'CANCELLED',status:{tripStatus:'ACCEPTED'}}),'cancelled');
});
