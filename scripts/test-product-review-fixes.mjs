import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { FunctionsClient } from '@supabase/functions-js';

const compile = source => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;

function imageDownloader(fetch) {
  const source = readFileSync(new URL('../src/services/remoteImageService.ts', import.meta.url), 'utf8')
    .replace(/^import .*\n/, '')
    .replace('import.meta.env.VITE_SUPABASE_URL', 'undefined');
  const context = {
    exports: {}, fetch, URL, Blob,
    window: { location: { origin: 'http://localhost:8080' } },
    supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'test-token' } }, error: null }) } },
  };
  vm.runInNewContext(compile(source), context);
  return context.exports.downloadProductImage;
}

test('image downloader preserves binary PNG bytes that functions-js would decode as text', async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 255, 128]);
  const respond = () => new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
  const sdk = new FunctionsClient('https://example.com/functions/v1', { customFetch: async () => respond() });
  const { data } = await sdk.invoke('fetch-product-image');
  assert.equal(typeof data, 'string', 'Reproduce the installed SDK binary-decoding issue');
  const download = imageDownloader(async (url, options) => {
    assert.equal(url, 'https://cwaeldxeuqxzcohnflun.supabase.co/functions/v1/fetch-product-image');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(JSON.parse(options.body).url, 'https://tawaridigital.co.ke/Images/AirPods-5.png');
    return respond();
  });
  const image = await download('https://tawaridigital.co.ke/Images/AirPods-5.png');
  assert.equal(image.type, 'image/png');
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), bytes);
});

test('image downloader surfaces server errors and rejects successful non-image responses', async () => {
  const failed = imageDownloader(async () => new Response(JSON.stringify({ error: 'Image exceeds the 10 MB limit.' }), { status: 400 }));
  await assert.rejects(failed('https://tawaridigital.co.ke/a.png'), /10 MB/);
  const invalid = imageDownloader(async () => new Response('not an image', { headers: { 'Content-Type': 'text/plain' } }));
  await assert.rejects(invalid('https://tawaridigital.co.ke/a.png'), /valid image/);
});
const source = readFileSync(new URL('../supabase/functions/fetch-product-image/index.ts', import.meta.url), 'utf8').replace(/^import .*\n/, '');
function endpoint(fetch, authenticated = true) {
  let handler;
  vm.runInNewContext(compile(source), {
    Deno: { env: { get: () => undefined }, serve: fn => { handler = fn; } },
    createClient: () => ({ auth: { getUser: async () => ({ data: { user: authenticated ? { id: 'admin' } : null }, error: null }) } }),
    fetch, URL, Response, Blob, AbortSignal, Uint8Array, Set, Error,
  });
  return (url, headers = { Authorization: 'Bearer test' }) => handler(new Request('https://example.com', { method: 'POST', headers, body: JSON.stringify({ url }) }));
}

test('external image route requires authentication before fetching', async () => {
  const handler = endpoint(() => assert.fail('Must not fetch'), false);
  assert.equal((await handler('https://tawaridigital.co.ke/Images/test.png')).status, 401);
  assert.equal((await handler('https://tawaridigital.co.ke/Images/test.png', {})).status, 401);
});

test('rejects untrusted hosts, credentials, HTTP, and redirects outside the allowlist', async () => {
  const handler = endpoint(() => assert.fail('Must not fetch'));
  for (const url of ['http://tawaridigital.co.ke/a.png', 'https://127.0.0.1/a.png', 'https://tawaridigital.co.ke.evil.test/a.png', 'https://user:pass@tawaridigital.co.ke/a.png']) {
    assert.equal((await handler(url)).status, 400);
  }
  let calls = 0;
  const redirect = endpoint(async () => { calls++; return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } }); });
  assert.equal((await redirect('https://tawaridigital.co.ke/a.png')).status, 400);
  assert.equal(calls, 1);
});

test('returns CORS-enabled image bytes without forwarding user credentials', async () => {
  const handler = endpoint(async (_url, options) => {
    assert.equal(options.headers.Authorization, undefined);
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  });
  const response = await handler('https://tawaridigital.co.ke/a.png');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
});

test('rejects non-images, empty images, and oversized responses', async () => {
  for (const [body, headers] of [
    ['not an image', { 'content-type': 'text/html' }],
    ['', { 'content-type': 'image/png' }],
    ['image', { 'content-type': 'image/png', 'content-length': String(11 * 1024 * 1024) }],
    [new Uint8Array(11 * 1024 * 1024), { 'content-type': 'image/png' }],
  ]) {
    const response = await endpoint(async () => new Response(body, { headers }))('https://tawaridigital.co.ke/a.png');
    assert.equal(response.status, 400);
  }
});

test('vendor category choices contain exactly the requested six while preserving old taxonomy', () => {
  const text = readFileSync(new URL('../src/components/vendor/VendorProductManagement.tsx', import.meta.url), 'utf8');
  const taxonomy = text.slice(text.indexOf('export interface CategoryNode'), text.indexOf('const FORM_STEPS'));
  const context = { exports: {} };
  vm.runInNewContext(compile(taxonomy), context);
  assert.deepEqual(Array.from(context.exports.VENDOR_CATEGORY_TREE, item => item.name), [
    'Fashion', 'Electronics', 'Beauty & Personal Care', 'Swimwear', 'Home & Living', 'Baby & Kids',
  ]);
  assert.ok(context.exports.CATEGORY_TREE.some(item => item.name === 'Automotive'));
  assert.ok(context.exports.VENDOR_CATEGORY_TREE.find(item => item.name === 'Baby & Kids').sub.length > 0);
});

function locationCapture({ hostname = 'myplug.example', session = null, result = { data: { ok: true }, error: null } } = {}) {
  const calls = [];
  const storage = new Map();
  const context = {
    exports: {}, Date, Set,
    window: { location: { hostname } },
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    supabase: {
      auth: {
        getSession: async () => ({ data: { session }, error: null }),
        refreshSession: async () => ({ data: { session: { ...session, access_token: 'refreshed-token' } }, error: null }),
      },
      functions: { invoke: async (...args) => { calls.push(args); return result; } },
    },
  };
  const source = readFileSync(new URL('../src/services/ipLocationCapture.ts', import.meta.url), 'utf8').replace(/^import .*\n/, '');
  vm.runInNewContext(compile(source), context);
  return { capture: context.exports.captureIpLocation, calls, storage };
}

test('location capture skips localhost and signed-out sessions', async () => {
  for (const options of [{ hostname: 'localhost' }, { session: null }]) {
    const { capture, calls, storage } = locationCapture(options);
    await capture('user', 'signin');
    assert.equal(calls.length, 0);
    assert.equal(storage.size, 0);
  }
});

test('location capture refreshes expired tokens and records successful capture only once', async () => {
  const { capture, calls, storage } = locationCapture({ session: { user: { id: 'user' }, access_token: 'expired', expires_at: 1 } });
  await capture('user', 'signin');
  await capture('user', 'signin');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].headers.Authorization, 'Bearer refreshed-token');
  assert.equal(storage.get('mp_ip_capture_user'), '1');
});

test('failed location capture does not permanently suppress a later retry', async () => {
  const { capture, calls, storage } = locationCapture({ session: { user: { id: 'user' }, access_token: 'token', expires_at: Date.now() / 1000 + 3600 }, result: { error: new Error('401') } });
  await capture('user', 'signin');
  await capture('user', 'signin');
  assert.equal(calls.length, 2);
  assert.equal(storage.size, 0);
});
