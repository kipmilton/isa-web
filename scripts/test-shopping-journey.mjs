import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function load(file, context = {}) {
  const exports = {};
  const result = ts.transpileModule(readFileSync(file, 'utf8'), {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  assert.equal(result.diagnostics.length, 0);
  vm.runInNewContext(result.outputText, { exports, console, ...context });
  return exports;
}
const groups = load('src/lib/cartGroups.ts');
const items = [
  { id: 'a', product_id: 'p1', cart_name: 'Gift', quantity: 2, product: { price: 100, vendor_id: 'v1' } },
  { id: 'b', product_id: 'p2', cart_name: ' gift ', quantity: 1, product: { price: 150, vendor_id: 'v2' } },
  { id: 'c', product_id: 'p3', cart_name: 'Home', quantity: 3, product: { price: 200, vendor_id: 'v3' } },
  { id: 'd', product_id: 'p4', cart_name: null, quantity: 1, product: { price: 50, vendor_id: 'v3' } },
];
test('cart groups combine trimmed names, keep a General group, and total exact quantities', () => {
  const result = groups.groupCartItems(items);
  assert.equal(result.length, 3);
  assert.equal(result[0].items.length, 2);
  assert.equal(result[2].name, 'General');
  assert.equal(groups.cartSubtotal(result[0].items), 350);
  assert.equal(groups.cartSubtotal(items), 1000);
});
test('successful group checkout removes only purchased cart IDs; full checkout removes all', () => {
  const selected = groups.groupCartItems(items)[0].items;
  assert.equal(groups.remainingCartItems(items, selected).map(item => item.id).join(','), 'c,d');
  assert.equal(groups.remainingCartItems(items, items).length, 0);
  assert.equal(items.length, 4);
});

function database({ notificationError = false, attempts = 1, status = 'pending' } = {}) {
  const calls = [];
  const db = {
    async rpc() { return { data: [{ order_id: 'o', attempts }] }; },
    functions: { async invoke(name, options) { calls.push({ name, options }); return { error: notificationError ? new Error('offline') : null }; } },
    from(table) {
      const call = { table };
      const q = {
        select() { return q; }, eq(key, value) { (call.filters ||= []).push([key, value]); return q; },
        in(key, value) { call.condition = [key, value]; return q; },
        single() { return Promise.resolve({ data: { id: 'o', status, payment_status: 'pending' } }); },
        update(value) { call.update = value; calls.push(call); return q; },
        upsert(value, options) { call.upsert = value; call.options = options; calls.push(call); return q; },
        then(resolve) { return Promise.resolve({ error: null }).then(resolve); },
      };
      return q;
    },
  };
  return { db, calls };
}
test('verified payment updates order and payment and durably enqueues confirmation', async () => {
  const { settleVerifiedOrder } = load('supabase/functions/_shared/littleCab/settlement.ts');
  const { db, calls } = database();
  await settleVerifiedOrder(db, { id: 'tx', order_id: 'o', status: 'success' });
  assert.equal(calls.find(call => call.table === 'orders').update.payment_status, 'completed');
  assert.equal(calls.find(call => call.table === 'payments').update.status, 'succeeded');
  assert.equal(calls.find(call => call.table === 'order_notification_jobs').options.ignoreDuplicates, true);
  assert.equal(calls.find(call => call.update?.status === 'paid').condition[1].join(','), 'pending,failed');
});
test('pending payment never sends confirmations; failed payment cannot overwrite paid state', async () => {
  const { settleVerifiedOrder } = load('supabase/functions/_shared/littleCab/settlement.ts');
  const { db, calls } = database();
  await settleVerifiedOrder(db, { id: 'tx', order_id: 'o', status: 'pending' });
  assert.equal(calls.length, 0);
  await settleVerifiedOrder(db, { id: 'tx', order_id: 'o', status: 'failed' });
  assert.equal(calls.length, 2);
  assert.ok(!calls[0].condition[1].includes('completed'));
});
test('confirmation worker records success, retries outages and exposes exhausted failures to admin', async () => {
  const { processOrderNotification } = load('supabase/functions/_shared/littleCab/notifications.ts');
  for (const [notificationError, attempts, expected] of [[false, 1, 'sent'], [true, 1, 'pending'], [true, 5, 'failed']]) {
    const { db, calls } = database({ notificationError, attempts });
    await processOrderNotification(db);
    assert.equal(calls[0].name, 'website-order-notifications');
    assert.equal(calls.at(-1).update.status, expected);
  }
});

test('payment opens either app iframe_url or legacy redirect_url response', async () => {
  const source = readFileSync('src/components/payments/PesaPalPayment.tsx', 'utf8');
  const start = source.indexOf('  const initiatePayment =');
  const end = source.indexOf('  const startPolling', start);
  const compiled = ts.transpileModule(source.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const field of ['iframe_url', 'redirect_url']) {
    let url, polled;
    const ctx = {
      generation: { current: 1 }, completed: { current: false },
      setLoading() {}, setStatus() {}, setInitiationError() {}, setTransactionId() {}, setIframeUrl(value) { url = value; },
      startPolling(value) { polled = value; }, normalizeFunctionData: value => value,
      window: { location: { origin: 'https://www.myplug.co.ke' } },
      userId: 'u', amount: 100, currency: 'KES', orderId: 'o', subscriptionId: undefined,
      description: '', email: '', phoneNumber: '', firstName: '', lastName: '',
      supabase: { functions: { async invoke() { return { data: { transaction_id: 'tx', [field]: 'https://pay.example.test' } }; } } },
    };
    vm.runInNewContext(`${compiled}\nthis.initiate=initiatePayment;`, ctx);
    await ctx.initiate();
    assert.equal(url, 'https://pay.example.test');
    assert.equal(polled, 'tx');
  }
});

test('server checkout validates catalog prices, stock, vendor quotes and aggregate totals', () => {
  const { validateCheckout } = load('supabase/functions/myplug-pay/checkoutValidation.ts');
  const order = { id: 'o', user_id: 'u', currency: 'KES', subtotal: 200, delivery_fee: 50, total_amount: 250, delivery_location_lat: 0, delivery_location_lng: 36 };
  const product = { id: 'p', price: 100, status: 'approved', is_active: true, banned: false, stock_quantity: 3, vendor_id: 'v' };
  const item = { product_id: 'p', vendor_id: 'v', quantity: 2, unit_price: 100, total_price: 200 };
  const quote = { order_id: 'o', customer_id: 'u', vendor_id: 'v', currency: 'KES', fee_kes: 50, dropoff_lat: 0, dropoff_lng: 36 };
  assert.doesNotThrow(() => validateCheckout(order, [item], [product], [quote]));
  assert.throws(() => validateCheckout(order, [{ ...item, unit_price: 1 }], [product], [quote]));
  assert.throws(() => validateCheckout(order, [item], [{ ...product, stock_quantity: 1 }], [quote]));
  assert.throws(() => validateCheckout(order, [item], [product], [{ ...quote, vendor_id: 'other' }]));
  assert.throws(() => validateCheckout({ ...order, total_amount: 200 }, [item], [product], [quote]));
  assert.throws(() => validateCheckout(order, [item], [product], []));
  assert.doesNotThrow(() => validateCheckout({ ...order, fulfillment_method: 'pickup', delivery_fee: 0, total_amount: 200 }, [item], [product], []));
});
