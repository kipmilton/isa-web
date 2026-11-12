import ts from 'typescript';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source = fs.readFileSync('src/utils/productShare.ts', 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const drawn = [];
const ctx = { fillRect() {}, drawImage() {}, measureText: text => ({ width: text.length * 26 }), fillText: (...args) => drawn.push(args) };
const exports = {};
const sandbox = { exports, require: name => name.includes('appConfig') ? {
  buildOfficialUrl: path => `https://www.myplug.co.ke${path}`, extractProductImageUrl: p => p.main_image, normalizeAppAssetUrl: value => value,
} : { getProductPath: p => `/products/all/item--${p.id}`, slugify: () => 'item' },
Intl, File, Blob, createImageBitmap: async () => ({ width: 1000, height: 1000, close() {} }),
document: { createElement: () => ({ getContext: () => ctx, toBlob: callback => callback(new Blob(['image'], { type: 'image/jpeg' })) }) } };
vm.runInNewContext(js, sandbox);
const product = { id: '123', name: 'A great product', price: 1500, main_image: 'https://example.com/image.jpg', description: '<p>' + 'Details '.repeat(100) + '</p>' };
const details = exports.productShareDetails(product);
assert.equal(details.summary.length, 180);
assert.ok(details.summary.endsWith('...'));
assert.ok(!details.caption.includes('<p>'));
assert.ok(details.caption.includes(details.url));
assert.ok(details.caption.includes(details.price));
const file = await exports.createProductStory(product, new File(['photo'], 'photo.jpg'));
assert.equal(file.type, 'image/jpeg');
for (const label of ['MyPlug - Shop Through Chat', 'Shop on myplug.co.ke', 'Download MyPlug', 'on the App Store or Google Play', product.name, details.price]) assert.ok(drawn.some(([text]) => text === label), label);
const payload = exports.getProductSharePayload(product, file);
assert.equal(payload.text, details.url, 'Image caption is only the product link');
assert.equal(exports.getProductSharePayload(product).text, details.caption, 'Text-only sharing keeps the product details');
assert.equal(payload.files[0], file);
console.log('Passed: caption includes price, description and canonical link; truncation; story branding and app download prompt; image + link caption; full text-only caption.');
