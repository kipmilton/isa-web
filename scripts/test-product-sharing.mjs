import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { createProductPageHandler, injectProductPreview, productIdFromRequest } from '../server/productPreview.mjs';

const compile = path => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const modules = {};
for (const [name, path] of [['@/lib/appConfig', '../src/lib/appConfig.ts'], ['./productUrl', '../src/utils/productUrl.ts'], ['share', '../src/utils/productShare.ts']]) {
  const context = { exports: {}, require: name => modules[name], URL, Intl, File };
  vm.runInNewContext(compile(path), context); modules[name] = context.exports;
}
const { productShareDetails, getProductSharePayload } = modules.share;
const id = 'dc2d35bd-b036-4cc1-ba9b-52b18431bdce';
const product = { id, name: 'iPhone 12', category: 'Electronics', subcategory: 'Smartphones', price: 35000, description: '<p>Great phone</p>', main_image: 'https://example.com/iphone.jpg', status: 'approved', is_active: true };

test('caption contains the product, price, clean description and official link at the bottom', () => {
  const details = productShareDetails(product);
  assert.match(details.caption, /iPhone 12/);
  assert.match(details.caption, /35,000/);
  assert.match(details.caption, /Great phone/);
  assert.match(details.caption, /Order at MyPlug here:\nhttps:\/\//);
  assert.doesNotMatch(details.caption, /<p>/);
  assert.ok(details.caption.endsWith(`https://www.myplug.co.ke/products/electronics/smartphones/iphone-12--${id}`));
  assert.equal(details.image, product.main_image);
  assert.match(productShareDetails({ ...product, price: 0 }).caption, /KES\s*0/);
});

test('native image payload carries the photo and full caption with one product URL', () => {
  const photo = new File(['photo'], 'phone.jpg', { type: 'image/jpeg' });
  const payload = getProductSharePayload(product, photo);
  assert.equal(payload.files[0], photo);
  assert.equal(payload.text, productShareDetails(product).caption);
  assert.equal(payload.url, undefined);
  assert.equal(getProductSharePayload(product).files, undefined);
});

const template = '<html><head><title>Generic</title><meta property="og:title" content="generic"><meta property="og:image" content="logo"><meta property="og:image:width" content="1200"><meta name="description" content="generic"><link rel="canonical" href="/"></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>';

test('raw server HTML contains product image, price and description without duplicate generic tags', () => {
  const html = injectProductPreview(template, { ...product, name: '\"><script>alert(1)</script>' }, `/product/${id}`);
  assert.equal((html.match(/property="og:title"/g) || []).length, 1);
  assert.match(html, /content="https:\/\/example.com\/iphone.jpg"/);
  assert.match(html, /KES 35,000/);
  assert.match(html, /Great phone/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /og:image:width/);
  assert.match(html, /src="\/assets\/app.js"/);
});

function response() { return { headers: {}, statusCode: 0, setHeader(name, value) { this.headers[name] = value; }, end(body) { this.body = body; } }; }
test('rewritten requests resolve both new and old links, and reject malformed IDs', async () => {
  for (const path of [`/product/${id}`, `/products/electronics/iphone-12--${id}`]) {
    assert.equal(productIdFromRequest(path), id);
    const res = response(); let fetched;
    await createProductPageHandler({ readTemplate: async () => template, fetchProduct: async value => { fetched = value; return product; } })({ method: 'GET', url: '/api/product-page', query: { productPath: path } }, res);
    assert.equal(res.statusCode, 200); assert.equal(fetched, id); assert.match(res.body, /35,000/);
  }
  assert.equal(productIdFromRequest('/products/test--not-an-id'), undefined);
});

test('unapproved/inactive/banned products never expose product metadata', async () => {
  for (const row of [null, { ...product, status: 'pending' }, { ...product, banned: true }, { ...product, is_active: false }]) {
    const res = response();
    await createProductPageHandler({ readTemplate: async () => template, fetchProduct: async () => row })({ url: `/product/${id}` }, res);
    assert.equal(res.statusCode, 404); assert.doesNotMatch(res.body, /35,000/);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  }
});

test('metadata failures preserve the storefront without caching generic previews; HEAD has no body', async () => {
  const res = response();
  await createProductPageHandler({ readTemplate: async () => template, fetchProduct: async () => { throw new Error('offline'); } })({ url: `/product/${id}` }, res);
  assert.equal(res.statusCode, 200); assert.equal(res.body, template); assert.equal(res.headers['Cache-Control'], 'no-store');
  const head = response();
  await createProductPageHandler({ readTemplate: async () => template, fetchProduct: async () => product })({ method: 'HEAD', url: `/product/${id}` }, head);
  assert.equal(head.statusCode, 200); assert.equal(head.body, undefined);
});
