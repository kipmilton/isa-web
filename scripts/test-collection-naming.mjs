import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function harness(type, service = {}) {
  const calls = [];
  const context = {
    window: { dispatchEvent() {} }, Event: class {},
    type, name: '  Personal  ', existingNames: ['personal'], loading: false, loadError: false,
    userId: 'user-1', product: { id: 'product-1', name: 'Bag', price: 1200 }, quantity: 3,
    saveLock: { current: false }, setSaving() {},
    toast: { success() {}, error() {}, info() {} },
    onClose: () => calls.push(['close']), onSaved: () => calls.push(['refresh']),
    OrderService: {
      addToCart: async (...args) => calls.push(['cart', ...args]),
      createWishlistGroup: async (...args) => { calls.push(['group', ...args]); return { id: 'group-1' }; },
      addToWishlist: async (...args) => calls.push(['wishlist', ...args]),
      ...service,
    },
  };
  const source = readFileSync('src/components/shop/NameCollectionDialog.tsx', 'utf8');
  const start = source.indexOf('  const save =');
  const end = source.indexOf('\n  return (', start);
  const compiled = ts.transpileModule(source.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(`${compiled}\nthis.submit = save;`, context);
  return { context, calls, submit: () => context.submit({ preventDefault() {} }) };
}

test('named carts reuse existing casing and retain product quantity', async () => {
  const h = harness('cart');
  await h.submit();
  assert.equal(h.calls[0][0], 'cart');
  assert.equal(h.calls[0][2].cart_name, 'personal');
  assert.equal(h.calls[0][2].quantity, 3);
  assert.deepEqual(h.calls.slice(1), [['close'], ['refresh']]);
});

test('wishlists save the selected group ID with the product', async () => {
  const h = harness('wishlist');
  h.context.name = 'Future Gift';
  await h.submit();
  assert.deepEqual(h.calls[0], ['group', 'user-1', 'Future Gift']);
  assert.equal(h.calls[1][2].wishlist_group_id, 'group-1');
  assert.equal(h.calls[1][2].product_id, 'product-1');
});

test('blank names and repeated submits cannot write', async () => {
  const h = harness('cart');
  h.context.name = '  ';
  await h.submit();
  assert.equal(h.calls.length, 0);
  h.context.name = 'Gift';
  await h.submit();
  await h.submit();
  assert.equal(h.calls.filter(call => call[0] === 'cart').length, 1);
});

test('save failures retain the dialog and permit retry', async () => {
  const h = harness('cart', { addToCart: async () => { throw new Error('offline'); } });
  await h.submit();
  assert.equal(h.context.saveLock.current, false);
  assert.equal(h.calls.length, 0);
});
