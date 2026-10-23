import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function load(file, mocks = {}, extra = {}) {
  const exports = {};
  const result = ts.transpileModule(readFileSync(file, 'utf8'), { reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  assert.equal(result.diagnostics.length, 0);
  vm.runInNewContext(result.outputText, { exports, Request, Response, URL, URLSearchParams, console: { log() {}, warn() {}, error() {} },
    Deno: { env: { get: () => 'test' } }, ...extra,
    require(name) { assert.ok(name in mocks, `Unmocked import ${name}`); return mocks[name]; } });
  return exports;
}
const route = load('supabase/functions/myplug-pay/utils.ts', { 'https://deno.land/std@0.224.0/uuid/mod.ts': {} });

test('shared payment router preserves installed app GET/POST status, IPN and callback routes', () => {
  for (const base of ['myplug-pay', 'isa-pay']) {
    for (const [path, method, name] of [['initiate', 'POST', 'initiate'], ['status/tx', 'GET', 'status'],
      ['status', 'POST', 'status'], ['webhook', 'GET', 'webhook'], ['webhook', 'POST', 'webhook'],
      ['callback', 'GET', 'callback'], ['callback', 'POST', 'callback']]) {
      assert.equal(route.routeRequest(`https://example.test/functions/v1/${base}/${path}`, method).name, name);
    }
  }
});

test('installed app initiation and status retain legacy responses; only web orders opt in', async () => {
  let handler, websiteCalls = 0, legacyCalls = 0;
  const legacyTx = { id: 'tx', status: 'success', amount: 250, currency: 'KES', redirect_url: 'https://pay.example.test', metadata: {} };
  const query = { select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: legacyTx }; }, async insert() { return {}; } };
  load('supabase/functions/myplug-pay/index.ts', {
    './checkoutValidation.ts': load('supabase/functions/myplug-pay/checkoutValidation.ts'),
    './websiteCheckout.ts': { async initiateWebsiteCheckout() { websiteCalls++; return Response.json({ website: true }); } },
    'https://deno.land/std@0.224.0/http/server.ts': { serve(fn) { handler = fn; } },
    'https://deno.land/std@0.224.0/http/status.ts': { STATUS_CODE: { NotFound: 404, MethodNotAllowed: 405 } },
    './utils.ts': route,
    './providers/pesapal.ts': { async initiateCardPayment() { legacyCalls++; return { ...legacyTx, transaction_id: 'tx' }; }, async verifyCardPayment() { return null; } },
    'https://esm.sh/@supabase/supabase-js@2': { createClient: () => ({ from: () => query }) },
    './middleware.ts': { rateLimit: () => ({ allowed: true }) },
    './websiteCallback.ts': load('supabase/functions/myplug-pay/websiteCallback.ts'),
  });
  const request = (path, method = 'GET', body) => new Request(`https://example.test/functions/v1/myplug-pay/${path}`, { method,
    ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) });
  const payload = { user_id: 'user', amount: 250, currency: 'KES' };
  assert.equal((await (await handler(request('initiate', 'POST', payload))).json()).redirect_url, legacyTx.redirect_url);
  assert.equal((await (await handler(request('status/tx'))).json()).status, 'success');
  assert.equal((await (await handler(request('status', 'POST', { transaction_id: 'tx' }))).json()).transaction_id, 'tx');
  assert.equal((await handler(request('callback'))).status, 302);
  assert.equal((await handler(request('webhook'))).status, 401);
  assert.equal((await handler(request('initiate', 'OPTIONS'))).status, 200);
  await handler(request('initiate', 'POST', { ...payload, platform: 'web' })); // subscription/no order stays legacy
  const web = await handler(request('initiate', 'POST', { ...payload, platform: 'web', order_id: 'order' }));
  assert.equal((await web.json()).website, true);
  assert.equal(legacyCalls, 2);
  assert.equal(websiteCalls, 1);
});

function website(settle = async () => {}) {
  return load('supabase/functions/myplug-pay/websiteCheckout.ts', {
    '../_shared/littleCab/paymentAmount.ts': load('supabase/functions/_shared/littleCab/paymentAmount.ts'),
    './checkoutValidation.ts': load('supabase/functions/myplug-pay/checkoutValidation.ts'),
    './providers/pesapal.ts': {}, '../_shared/littleCab/settlement.ts': { settleVerifiedOrder: settle },
    './websiteCallback.ts': load('supabase/functions/myplug-pay/websiteCallback.ts'),
    './middleware.ts': { rateLimit: () => ({ allowed: true }) },
  });
}

test('KES whole-shilling round-up covers the order; underpayments and other discrepancies are rejected', () => {
  const { matchesPesapalAmount: matches } = load('supabase/functions/_shared/littleCab/paymentAmount.ts');
  assert.equal(matches(1083, 1082.8, 'KES'), true);
  assert.equal(matches(1082.8, 1082.8, 'KES'), true);
  for (const [paid, due, currency] of [[1082,1082.8,'KES'], [1084,1082.8,'KES'],
    [1083,1082.8,'USD'], [1083,1082,'KES'], [1083,1082.2,'USD'], [null,1082.8,'KES'], [0,0,'KES']]) {
    assert.equal(matches(paid, due, currency), false);
  }
});

test('localhost checkout reaches the provider and saves its browser return URL', async () => {
  let stored, providerCalls = 0;
  const api = load('supabase/functions/myplug-pay/websiteCheckout.ts', {
    '../_shared/littleCab/paymentAmount.ts': load('supabase/functions/_shared/littleCab/paymentAmount.ts'),
    './checkoutValidation.ts': load('supabase/functions/myplug-pay/checkoutValidation.ts'),
    './websiteCallback.ts': load('supabase/functions/myplug-pay/websiteCallback.ts'),
    './middleware.ts': { rateLimit: () => ({ allowed: true }) },
    '../_shared/littleCab/settlement.ts': {},
    './providers/pesapal.ts': { async initiateCardPayment() { providerCalls++; return { transaction_id: 'tx', status: 'pending', provider: 'Pesapal', reference_id: 'ref', redirect_url: 'https://pay.example.test' }; } },
  });
  const rows = {
    orders: { id: 'o', user_id: 'u', fulfillment_method: 'pickup', currency: 'KES', subtotal: 100, delivery_fee: 0, total_amount: 100 },
    order_items: [{ product_id: 'p', vendor_id: 'v', quantity: 1, unit_price: 100, total_price: 100 }],
    products: [{ id: 'p', vendor_id: 'v', price: 100, stock_quantity: 3, status: 'approved', is_active: true }],
    delivery_estimates: [], transactions: null,
  };
  const db = { auth: { async getUser() { return { data: { user: { id: 'u' } } }; } }, from(table) {
    const q = { select() { return q; }, eq() { return q; }, in() { return q; }, order() { return q; }, limit() { return q; },
      single() { return Promise.resolve({ data: rows[table] }); }, maybeSingle() { return q.single(); },
      async insert(value) { stored = value; return {}; }, then(resolve) { return Promise.resolve({ data: rows[table] }).then(resolve); } };
    return q;
  } };
  const response = await api.initiateWebsiteCheckout(db, new Request('http://localhost:8080', { headers: { authorization: 'Bearer test' } }),
    { user_id: 'u', order_id: 'o', amount: 100, currency: 'KES', callback_url: 'http://localhost:8080/payment/callback' }, {});
  assert.equal(response.status, 200);
  assert.equal(providerCalls, 1);
  assert.equal(stored.metadata.customer_return_url, 'http://localhost:8080/payment/callback');
  assert.equal((await response.json()).iframe_url, 'https://pay.example.test');
});

test('a customer without an active subscription returns null through an optional-row lookup', async () => {
  let optionalReads = 0;
  const q = { select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return this; },
    async maybeSingle() { optionalReads++; return { data: null, error: null }; },
    single() { throw Error('A subscription is optional'); } };
  const { SubscriptionService } = load('src/services/subscriptionService.ts', { '@/integrations/supabase/client': { supabase: { from: () => q } } });
  assert.equal(await SubscriptionService.getUserSubscription('user'), null);
  assert.equal(optionalReads, 1);
});

test('website payment rejects another customer before any database or provider writes', async () => {
  const api = website();
  const db = { auth: { async getUser() { return { data: { user: { id: 'other' } } }; } }, from() { throw Error('Must not query'); } };
  const result = await api.initiateWebsiteCheckout(db, new Request('https://example.test', { headers: { authorization: 'Bearer token' } }), { user_id: 'owner' }, {});
  assert.equal(result.status, 401);
});

test('website callbacks support localhost development and production without arbitrary redirects', () => {
  const { resolveWebsiteCallback } = load('supabase/functions/myplug-pay/websiteCallback.ts');
  for (const url of ['http://localhost:8080/payment/callback', 'http://127.0.0.1:5173/payment/callback',
    'http://[::1]:8080/payment/callback', 'https://www.myplug.co.ke/payment/callback', 'https://myplug.co.ke/payment/success']) {
    assert.equal(resolveWebsiteCallback(url), url);
  }
  for (const url of ['https://evil.example/payment/callback', 'http://myplug.co.ke/payment/callback',
    'http://localhost.evil.example/payment/callback', 'https://user:pass@myplug.co.ke/payment/callback',
    'javascript:alert(1)', 'http://192.168.1.5:8080/payment/callback', 'http://localhost:8080/redirect',
    'https://myplug.co.ke/payment/callback?next=https://evil.example', '']) {
    assert.throws(() => resolveWebsiteCallback(url));
  }
});

test('website reconciliation verifies reference and amount, then confirms fulfillment before notification settlement', async () => {
  const calls = [];
  const tx = { id: 'tx', order_id: 'order', user_id: 'user', status: 'pending', reference_id: 'ref', amount: 250, currency: 'KES' };
  const api = website(async () => calls.push('settle'));
  const db = { from(table) {
    return { select() { return this; }, eq() { return this; }, update() { calls.push('update'); return this; }, async single() {
      return { data: table === 'orders' ? { total_amount: 250, currency: 'KES', user_id: 'user' } : { ...tx, status: 'success' } };
    } };
  }, async rpc(name) { calls.push(name); return {}; } };
  const verified = { referenceId: 'ref', status: 'success', gatewayResponse: { merchant_reference: 'tx', amount: 250, currency: 'KES' } };
  await assert.rejects(api.reconcileWebsiteCheckout(db, tx, { ...verified, referenceId: 'wrong' }), /reference/);
  await assert.rejects(api.reconcileWebsiteCheckout(db, tx, { ...verified, gatewayResponse: { ...verified.gatewayResponse, amount: 1 } }), /amount/);
  assert.equal(calls.length, 0);
  await api.reconcileWebsiteCheckout(db, tx, verified);
  assert.deepEqual(calls, ['update', 'confirm_delivery_payment', 'settle']);
  calls.length = 0;
  await api.reconcileWebsiteCheckout(db, { ...tx, status: 'success' }, { ...verified, status: 'failed' });
  assert.equal(calls.length, 0);
});
