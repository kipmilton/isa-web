import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const root = resolve(process.argv[2] || new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const modules = { '@capacitor/filesystem': { Filesystem: {}, Directory: { Cache: 'CACHE' } }, '@capacitor/share': { Share: {} } };
for (const [name, path] of [['@/lib/appConfig', resolve(root, 'src/lib/appConfig.ts')], ['@/utils/productUrl', new URL('../src/utils/productUrl.ts', import.meta.url)], ['native', new URL('../src/services/nativeProductShare.ts', import.meta.url)]]) {
  const context = { exports: {}, require: name => modules[name], URL, Intl, atob };
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, context);
  modules[name] = context.exports;
}
const { createNativeProductSharer, buildProductShareData } = modules.native;
const product = { id: 'dc2d35bd-b036-4cc1-ba9b-52b18431bdce', name: 'iPhone 12', price: 35000, description: '<p>Great phone</p>', category: 'Electronics', subcategory: 'Smartphones', main_image: 'product-images/phone.jpg' };
const jpeg = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 0, 0, 0, 0, 0]).toString('base64');

function setup(overrides = {}, shareOverride) {
  const calls = [], shares = [];
  const filesystem = {};
  const operations = { readdir: { files: [] }, mkdir: {}, downloadFile: {}, stat: { size: 100 }, readFile: { data: jpeg }, rename: {}, getUri: { uri: 'file:///cache/myplug.jpg' }, deleteFile: {} };
  for (const [name, result] of Object.entries(operations)) filesystem[name] = async options => {
    calls.push({ name, options });
    if (overrides[name]) return overrides[name](options);
    return result;
  };
  const share = { share: async options => { shares.push(options); if (shareOverride) return shareOverride(options, shares.length); return {}; } };
  return { run: createNativeProductSharer({ filesystem, share, now: () => 200_000_000, random: () => 'unique123' }), calls, shares };
}

test('downloads into CACHE before sharing the image file and name/price/description/link', async () => {
  const { run, calls, shares } = setup(); const result = await run(product);
  assert.equal(result.imageIncluded, true);
  assert.equal(result.status, 'shared');
  assert.equal(calls.find(call => call.name === 'downloadFile').options.directory, 'CACHE');
  assert.match(calls.find(call => call.name === 'downloadFile').options.url, /storage\/v1\/object\/public\/product-images\/phone.jpg/);
  assert.equal(shares[0].files[0], 'file:///cache/myplug.jpg');
  assert.match(shares[0].text, /iPhone 12/); assert.match(shares[0].text, /KES\s*35,000/);
  assert.match(shares[0].text, /Order at MyPlug here:\nhttps:\/\//);
  assert.match(shares[0].text, /Great phone/); assert.match(shares[0].text, /https:\/\/www.myplug.co.ke\/products\/electronics\/smartphones\/iphone-12--/);
  assert.equal(shares[0].url, undefined);
  assert.equal(calls.filter(call => call.name === 'deleteFile').length, 0, 'Successful image remains available for recipient apps');
});

test('download failure, oversized files and non-image responses share the complete caption only', async () => {
  for (const overrides of [{ downloadFile: () => { throw new Error('offline'); } }, { stat: () => ({ size: 20 * 1024 * 1024 }) }, { readFile: () => ({ data: Buffer.from('<html>not a photo</html>').toString('base64') }) }]) {
    const { run, shares, calls } = setup(overrides); const result = await run(product);
    assert.equal(result.imageUnavailable, true); assert.equal(result.imageIncluded, false);
    assert.equal(shares.length, 1); assert.equal(shares[0].files, undefined);
    assert.match(shares[0].text, /35,000/);
    assert.ok(calls.some(call => call.name === 'deleteFile'));
  }
});

test('missing main image uses gallery, while products with no photo still share price and link', async () => {
  assert.match(buildProductShareData({ ...product, main_image: undefined, images: ['https://example.com/gallery.jpg'] }).image, /gallery.jpg/);
  const { run, calls, shares } = setup(); await run({ ...product, main_image: undefined });
  assert.equal(calls.length, 0); assert.equal(shares[0].files, undefined); assert.match(shares[0].text, /35,000/);
});

test('cancelling sharing does not retry, and releases the sharing lock', async () => {
  const { run, shares } = setup({}, () => { throw new Error('Share canceled'); });
  assert.equal((await run(product)).status, 'cancelled'); assert.equal(shares.length, 1);
  assert.equal((await run(product)).status, 'cancelled'); assert.equal(shares.length, 2);
});

test('attachment rejection retries once with caption only', async () => {
  const { run, shares } = setup({}, (_options, attempt) => { if (attempt === 1) throw new Error('Attachment rejected'); });
  const result = await run(product);
  assert.equal(result.imageUnavailable, true); assert.equal(result.status, 'shared');
  assert.equal(shares.length, 2); assert.ok(shares[0].files); assert.equal(shares[1].files, undefined);
  assert.equal(shares[0].text, shares[1].text);
});

test('concurrent requests open only one share sheet', async () => {
  let release; const gate = new Promise(resolve => { release = resolve; });
  const { run, shares } = setup({ downloadFile: () => gate });
  const first = run(product); assert.equal((await run(product)).status, 'busy'); release({});
  await first; assert.equal(shares.length, 1);
});

test('cache cleanup removes only owned share files older than 24 hours', async () => {
  const { run, calls } = setup({ readdir: () => ({ files: [
    { name: 'myplug-old.jpg', type: 'file', mtime: 1 },
    { name: 'myplug-new.jpg', type: 'file', mtime: 200_000_000 },
    { name: 'other-app.jpg', type: 'file', mtime: 1 },
    { name: '../private.jpg', type: 'file', mtime: 1 },
  ] }) });
  await run(product);
  assert.deepEqual(calls.filter(call => call.name === 'deleteFile').map(call => call.options.path), ['myplug-product-shares/myplug-old.jpg']);
});
