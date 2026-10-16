import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const root = process.env.PRODUCT_REVIEW_ROOT || '.';
const tick = () => new Promise(resolve => setImmediate(resolve));
function load(path, mocks, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(join(root, path), 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  vm.runInNewContext(source, { exports, console: { warn() {}, error() {}, debug() {} }, Date, Map, Set, URL, ...globals,
    require: key => key in mocks ? mocks[key] : require(key) });
  return exports;
}
const destination = { address: 'Test location', latitude: 0, longitude: 36, source: 'GPS' };
test('product quotes are idle until requested, deduplicated and cached by account, vendor and coordinates', async () => {
  let calls = 0;
  const service = load('src/services/productDeliveryQuote.ts', { '@/services/deliveryService': {
    DeliveryService: { getEstimate: async () => { calls++; return { estimateId: 'quote', fee: 150, currency: 'KES' }; } },
  } }).getProductDeliveryQuote;
  assert.equal(calls, 0);
  await Promise.all([service('u', 'v', destination), service('u', 'v', destination)]);
  assert.equal(calls, 1);
  await service('u', 'v', destination); assert.equal(calls, 1);
  await service('u2', 'v', destination); await service('u', 'v2', destination);
  await service('u', 'v', { ...destination, longitude: 37 }); assert.equal(calls, 4);
});
test('expired quotes are fetched only on another explicit request; failures remain retryable', async () => {
  let now = 0, calls = 0, fail = true;
  const service = load('src/services/productDeliveryQuote.ts', { '@/services/deliveryService': {
    DeliveryService: { getEstimate: async () => { calls++; if (fail) throw Error('offline'); return { estimateId: 'q', fee: 0, currency: 'KES' }; } },
  } }, { Date: { now: () => now } }).getProductDeliveryQuote;
  await assert.rejects(service('u', 'v', destination), /offline/); fail = false;
  await service('u', 'v', destination); assert.equal(calls, 2);
  now = 300001; assert.equal(calls, 2);
  await service('u', 'v', destination); assert.equal(calls, 3);
});
test('invalid locations and unavailable prices never become a fallback county fee', async () => {
  let calls = 0;
  const service = load('src/services/productDeliveryQuote.ts', { '@/services/deliveryService': {
    DeliveryService: { getEstimate: async () => { calls++; return { fee: 1, currency: 'KES' }; } },
  } }).getProductDeliveryQuote;
  await assert.rejects(service('', 'v', destination), /sign in/);
  await assert.rejects(service('u', '', destination), /vendor/);
  await assert.rejects(service('u', 'v', { ...destination, latitude: NaN }), /location/);
  assert.equal(calls, 0);
  await assert.rejects(service('u', 'v', destination), /unavailable/);
});
test('estimate endpoint resolves pickup without an extra browser database query', async () => {
  let body;
  const { DeliveryService } = load('src/services/deliveryService.ts', { '@/integrations/supabase/client': {
    supabase: { from: () => { throw Error('Unexpected database query'); }, functions: { invoke: async (name, input) => {
      assert.equal(name, 'little-cab-estimate'); body = input.body;
      return { data: { estimateId: 'q', fee: 240, currency: 'KES', courierProvider: 'little_cab' } };
    } } },
  } });
  const quote = await DeliveryService.getEstimate({ vendorId: 'v', dropoff: destination });
  assert.equal(quote.fee, 240); assert.equal(body.vendorId, 'v'); assert.equal(body.dropoff.lat, 0); assert.equal(body.pickup, undefined);
});

function hooks() {
  const slots = []; let cursor = 0, pending = [];
  const changed = (before, after) => !before || !after || after.some((value, i) => value !== before[i]);
  const react = {
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }]; },
    useRef(initial) { const index = cursor++; return slots[index] ||= { current: initial }; },
    useMemo(fn, deps) { const index = cursor++; if (changed(slots[index]?.deps, deps)) slots[index] = { value: fn(), deps }; return slots[index].value; },
    useEffect(fn, deps) { const index = cursor++; if (changed(slots[index]?.deps, deps)) pending.push(() => { slots[index]?.cleanup?.(); slots[index] = { deps, cleanup: fn() }; }); },
    lazy: () => 'location-picker', Suspense: 'suspense',
  };
  return { react, render(fn) { cursor = 0; pending = []; const tree = fn(); pending.forEach(fn => fn()); return tree; } };
}
function find(element, predicate) {
  if (predicate(element)) return element;
  for (const child of [element?.props?.children].flat(Infinity)) {
    if (child && typeof child === 'object') { const result = find(child, predicate); if (result) return result; }
  }
}
function estimatePanel(userId = 'u', saved = []) {
  const runtime = hooks(), navigations = []; let reads = 0, writes = 0, quotes = 0;
  const Component = load('src/components/ProductDeliveryEstimate.tsx', {
    react: runtime.react,
    'react-router-dom': { useNavigate: () => (...args) => navigations.push(args), useLocation: () => ({ pathname: '/product/p', search: '' }) },
    'lucide-react': { Loader2: 'loader', MapPin: 'pin', Truck: 'truck' },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/dialog': { Dialog: 'dialog', DialogContent: 'content', DialogDescription: 'description', DialogHeader: 'header', DialogTitle: 'title' },
    '@/services/customerAddressService': { CustomerAddressService: {
      list: async () => { reads++; return saved; },
      create: async payload => { writes++; return { ...payload, id: 'saved' }; },
    } },
    '@/services/productDeliveryQuote': { getProductDeliveryQuote: async () => { quotes++; return { estimateId: 'q', fee: 200, currency: 'KES' }; } },
  }).default;
  return { render: () => runtime.render(() => Component({ userId, vendorId: 'v' })), navigations,
    counts: () => ({ reads, writes, quotes }) };
}
test('delivery panel makes no mount requests and no quotes while selecting a location', async () => {
  const panel = estimatePanel(); let tree = panel.render(); await tick();
  assert.deepEqual(panel.counts(), { reads: 0, writes: 0, quotes: 0 });
  find(tree, item => item?.props?.children === 'Get delivery cost').props.onClick(); await tick(); tree = panel.render();
  assert.deepEqual(panel.counts(), { reads: 1, writes: 0, quotes: 0 });
  find(tree, item => item?.type === 'location-picker').props.onChange(destination); tree = panel.render();
  assert.equal(panel.counts().quotes, 0);
  const submit = find(tree, item => item?.type === 'button' && item.props.className === 'w-full');
  submit.props.onClick(); submit.props.onClick(); await tick(); tree = panel.render();
  assert.deepEqual(panel.counts(), { reads: 1, writes: 1, quotes: 1 });
  assert(find(tree, item => [item?.props?.children].flat().includes('Delivery estimate: KSh 200')));
  find(tree, item => item?.props?.children === 'Change location').props.onClick(); await tick(); panel.render();
  assert.equal(panel.counts().reads, 1);
});
test('saved addresses can be reused without another write or automatic quote', async () => {
  const panel = estimatePanel('u', [{ id: 'home', address: 'Home', latitude: 0, longitude: 36, is_default: true }]);
  let tree = panel.render(); find(tree, item => item?.props?.children === 'Get delivery cost').props.onClick(); await tick(); tree = panel.render();
  assert.equal(find(tree, item => item?.type === 'select').props.value, 'home');
  assert.equal(panel.counts().quotes, 0);
  find(tree, item => item?.type === 'button' && item.props.className === 'w-full').props.onClick(); await tick();
  assert.deepEqual(panel.counts(), { reads: 1, writes: 0, quotes: 1 });
});
test('guest clicks request sign-in without reading addresses or calling courier', () => {
  const panel = estimatePanel(null); const tree = panel.render();
  find(tree, item => item?.props?.children === 'Get delivery cost').props.onClick();
  assert.equal(panel.navigations[0][0], '/auth'); assert.deepEqual(panel.counts(), { reads: 0, writes: 0, quotes: 0 });
});
test('product request dependencies stay stable across auth object refreshes', async () => {
  // Exercise the real product component with hook and service mocks; a new
  // user object with the same ID must not reload the page or related products.
  const runtime = hooks(); let user = { id: 'u' }, products = 0, similar = 0, interactions = 0;
  const dummy = new Proxy({ default: 'component' }, { get: (target, key) => target[key] || 'component' });
  const text = readFileSync(join(root, 'src/pages/ProductDetail.tsx'), 'utf8');
  const imports = [...text.matchAll(/from\s+["']([^"']+)["']/g)].map(match => match[1]);
  const mocks = Object.fromEntries(imports.filter(key => key !== 'react/jsx-runtime').map(key => [key, dummy]));
  const product = { id: 'p', name: 'Product', vendor_id: 'v', status: 'approved', price: 100, vendor: {}, specifications: {}, stock_quantity: 1 };
  Object.assign(mocks, {
    react: { ...runtime.react, default: { lazy: () => 'lazy' } },
    'react-router-dom': { useParams: () => ({ productId: 'p' }), useNavigate: () => () => {} },
    '@/hooks/useAuth': { useAuth: () => ({ user }) },
    '@/contexts/UserProfileContext': { useUserProfile: () => ({ profile: null }) },
    '@/hooks/use-toast': { useToast: () => ({ toast() {} }) },
    '@/contexts/SoundContext': { useUISound: () => () => {} },
    '@/hooks/usePageMeta': { usePageMeta() {} }, '@/hooks/useSEO': { default() {} },
    '@/utils/seo/seoConfig': { PAGE_SEO: { product: () => ({}) } },
    '@/utils/seo/schemaMarkup': { generateProductSchema: () => ({}), generateBreadcrumbSchema: () => ({}) },
    '@/services/socialShareService': { SocialShareService: { generateProductMetadata: () => ({}) } },
    '@/services/productService': { ProductService: {
      getProduct: async () => { products++; return { data: product }; }, getProductImages: async () => [],
      getProductAttributes: async () => [], getProductReviews: async () => [], getUserReview: async () => null,
      getSimilarProducts: async () => { similar++; return []; },
    } },
    '@/services/orderService': { OrderService: { getCartItems: async () => { interactions++; return []; }, getWishlistItems: async () => [] } },
  });
  const Component = load('src/pages/ProductDetail.tsx', mocks, { window: { location: { href: 'https://myplug.co.ke/product/p' } } }).default;
  runtime.render(Component); await tick(); runtime.render(Component); await tick();
  user = { id: 'u' }; runtime.render(Component); await tick(); runtime.render(Component);
  assert.equal(products, 1); assert.equal(similar, 1); assert.equal(interactions, 1);
});
