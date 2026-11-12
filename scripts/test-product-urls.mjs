import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const context = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/utils/productUrl.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText, context);
const { getProductPath, getProductIdFromPath } = context.exports;
const id = 'dc2d35bd-b036-4cc1-ba9b-52b18431bdce';

test('category URLs safely round trip to the same listing after renames', () => {
  const product = { id, name: 'iPhone 12', main_category: 'Electronics', category: 'Electronics', subcategory: 'Smartphones' };
  const path = getProductPath(product);
  assert.equal(path, `/products/electronics/smartphones/iphone-12--${id}`);
  assert.equal(getProductIdFromPath(path), id);
  assert.equal(getProductIdFromPath(getProductPath({ ...product, name: 'New name' })), id);
  assert.notEqual(path, getProductPath({ ...product, id: 'another-id' }));
});

test('empty categories and punctuation produce usable paths; invalid URLs are rejected', () => {
  assert.equal(getProductPath({ id, name: ' / ' }), `/products/all/product--${id}`);
  assert.equal(getProductIdFromPath('/electronics/iphone'), undefined);
  assert.equal(getProductIdFromPath('/electronics/iphone--invalid'), undefined);
});
