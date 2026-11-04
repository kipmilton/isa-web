import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function loadService(path, supabase) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    exports, console: { log() {}, warn() {}, error() {} },
    require(name) {
      if (name === '@/integrations/supabase/client') return { supabase };
      throw Error('Optional notification dependency unavailable');
    },
  });
  return exports;
}

test('multi-vendor checkout sums parcel quotes and preserves provider routing', async () => {
  const { DeliveryService, determineCourierPartner } = loadService('src/services/deliveryService.ts', {});
  const requested = [];
  DeliveryService.getVendorPickupLocation = async () => ({ latitude: 0, longitude: 36 });
  DeliveryService.getEstimate = async ({ vendorId }) => {
    requested.push(vendorId);
    return { estimateId: vendorId, fee: vendorId === 'far' ? 2000 : 1400,
      currency: 'KES', courierPartner: vendorId === 'far' ? 'dhl' : 'little_cab' };
  };
  const local = await DeliveryService.estimateCart({ vendorIds: ['local-a', 'local-b', 'local-a'], dropoff: {} });
  assert.equal(local.total, 2800);
  assert.equal(local.courierPartner, 'little_cab', 'aggregate fees must not reroute local parcels');
  assert.equal(local.mixedCouriers, false);
  assert.equal(requested.length, 2, 'one quote per vendor');
  const mixed = await DeliveryService.estimateCart({ vendorIds: ['local-a', 'far'], dropoff: {} });
  assert.equal(mixed.total, 3400);
  assert.equal(mixed.mixedCouriers, true);
  assert.equal(mixed.courierPartner, 'dhl');
  assert.equal(determineCourierPartner(2800, 'Mombasa', '', 'little_cab').partner, 'little_cab');
});

function orderHarness(linkError = null) {
  const calls = [];
  const supabase = {
    async rpc(name, args) {
      calls.push({ name, args });
      return name === 'generate_order_number' ? { data: 'ORDER-1', error: null }
        : { data: null, error: linkError };
    },
    from(table) {
      let payload;
      const query = {
        insert(value) { payload = value; calls.push({ table, payload }); return query; },
        select() { return query; },
        in() { return Promise.resolve({ data: [
          { id: 'product-1', vendor_id: 'vendor-1', name: 'Product',price:100,currency:'KES',status:'approved',is_active:true,banned:false,stock_quantity:10 },
        ], error: null }); },
        single() { return Promise.resolve({ data: { id: 'order-1', ...payload }, error: null }); },
        then(resolve) { return Promise.resolve({ data: null, error: null }).then(resolve); },
      };
      return query;
    },
  };
  return { ...loadService('src/services/orderService.ts', supabase), calls };
}

const orderInput = {
  items: [{ product_id: 'product-1', quantity: 1, unit_price: 100 }],
  subtotal: 100, total_amount: 100, delivery_fee: 0, is_gift: true,
  delivery_estimate_id: 'quote-1', delivery_estimate_ids: ['quote-1'],
  delivery_location_lat: 0, delivery_location_lng: 36,
};

test('order keeps zero delivery, destination and gift choice and links quotes after items', async () => {
  const { OrderService, calls } = orderHarness();
  const order = await OrderService.createOrder('customer-1', orderInput);
  const saved = calls.find(call => call.table === 'orders').payload;
  assert.equal(saved.delivery_fee, 0);
  assert.equal(saved.shipping_amount, 0);
  assert.equal(saved.currency, 'KES');
  assert.equal(saved.delivery_location_lat, 0);
  assert.equal(saved.is_gift, true);
  const linkIndex = calls.findIndex(call => call.name === 'link_order_delivery_estimates');
  assert.ok(linkIndex > calls.findIndex(call => call.table === 'order_items'));
  assert.equal(calls[linkIndex].args.p_order_id, order.id);
  assert.deepEqual(Array.from(calls[linkIndex].args.p_estimate_ids), ['quote-1']);
});

test('failed quote linkage rejects checkout before an order is returned for payment', async () => {
  const { OrderService } = orderHarness({ message: 'Destination does not match' });
  await assert.rejects(OrderService.createOrder('customer-1', orderInput), /Delivery details could not be saved/);
});

test('vendor orders come from the private server projection with item compatibility', async () => {
  const { OrderService } = loadService('src/services/orderService.ts', {
    rpc: async (name) => {
      assert.equal(name, 'vendor_orders_safe');
      return { data: [{ id: 'order-1', items: [{ id: 'item-1' }] }], error: null };
    },
  });
  const orders = await OrderService.getVendorOrders('vendor-1');
  assert.equal(orders[0].order_items[0].id, 'item-1');
});
