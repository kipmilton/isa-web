import ts from 'typescript';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const file = new File(['jpeg-bytes'], 'product-story.jpg', { type: 'image/jpeg' });
const product = { name: 'Test item' };
const caption = 'Test item\nKES 2,450\nDetails\nhttps://www.myplug.co.ke/products/test';
const utility = { getProductSharePayload: (p, file) => ({ title: p.name, text: caption, files: [file] }), saveShareImage() {} };
function compile(sourcePath, dependencies, globals = {}) {
  const exports = {};
  const source = fs.readFileSync(sourcePath, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(js, { exports, require: name => dependencies[name], File, ...globals });
  return exports;
}
const webCalls = [];
let supported = true;
const web = compile('src/utils/productSharePlatform.ts', { './productShare': utility }, { navigator: { canShare: () => supported, share: value => { webCalls.push(value); return Promise.resolve(); } } });
const webAttachment = await web.prepareStoryAttachment(file);
const request = web.shareStoryAttachment(product, webAttachment);
assert.equal(webCalls.length, 1, 'Web share starts synchronously in click handler');
await request;
assert.equal(webCalls[0].files[0], file);
assert.equal(webCalls[0].text, caption);
supported = false;
await assert.rejects(web.shareStoryAttachment(product, webAttachment), /IMAGE_SHARING_UNAVAILABLE/);
assert.equal(webCalls.length, 1, 'Never substitute text when images are unsupported');
const nativeCalls = [], writes = [], removals = [];
let failShare = false;
class Reader {
  readAsDataURL() { this.result = 'data:image/jpeg;base64,am pwZw=='.replace(' ', ''); queueMicrotask(() => this.onload()); }
}
const native = compile('artifacts/product-share-update/productSharePlatform.native.ts', {
  './productShare': utility,
  '@capacitor/core': { Capacitor: { isNativePlatform: () => true } },
  '@capacitor/filesystem': { Directory: { Cache: 'CACHE' }, Filesystem: {
    readdir: async () => ({ files: [
      {name:'myplug-123-old.jpg', type:'file', mtime:0},
      {name:'keep-me.jpg',type:'file',mtime:0},
      {name:'myplug-456-new.jpg',type:'file',mtime:Date.now()},
    ] }),
    deleteFile: async value => removals.push(value),
    writeFile: async value => { writes.push(value); return {uri:'file:///cache/product-story.jpg'}; },
  } },
  '@capacitor/share': { Share: { share: async value => { nativeCalls.push(value); if (failShare) throw new Error('Attachment rejected'); } } },
}, { FileReader:Reader, queueMicrotask });
const prepared = await native.prepareStoryAttachment(file);
assert.equal(nativeCalls.length, 0, 'Image cached before a share action');
assert.equal(writes.length, 1);
assert.equal(removals.length, 1, 'Only expired app-owned cache images are cleaned');
await native.shareStoryAttachment(product, prepared);
assert.equal(nativeCalls[0].files[0], prepared.uri);
assert.equal(nativeCalls[0].text, caption);
assert.ok(!nativeCalls[0].url, 'No separate text URL attachment');
await assert.rejects(native.shareStoryAttachment(product, {file}), /IMAGE_SHARING_UNAVAILABLE/);
assert.equal(nativeCalls.length, 1, 'Missing native attachment never sends text only');
failShare = true;
await assert.rejects(native.shareStoryAttachment(product, prepared), /Attachment rejected/);
assert.equal(nativeCalls.length, 2, 'Rejected native image is not retried as text');
failShare = false;
await native.downloadProductShareImage(file);
assert.ok(nativeCalls[2].files[0]);
assert.equal(nativeCalls[2].text, undefined, 'Only explicit download uses an image without caption');
console.log('Passed platform checks: synchronous browser sharing, prepared native JPEG + caption/link, missing/unsupported/rejected attachment never falls back to text, explicit image-only download, cache retention.');
