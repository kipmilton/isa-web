import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { test } from 'node:test';
const require = createRequire(import.meta.url);
const root = process.env.WEBSITE_REVIEW_ROOT || '.';
function load(file, mocks = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, require: key => key in mocks ? mocks[key] : require(key), console: { error() {}, warn() {}, log() {} }, URL, URLSearchParams, Event, setTimeout, ...globals });
  return exports;
}
const { customerAuthDestination } = load('src/lib/postAuthDestination.ts');
test('customer destinations preserve real customer routes and reject auth/foreign/other-role routes', () => {
  for (const path of ['/my-orders?order=1', '/shop', '/chat', '/profile', '/product/abc']) assert.equal(customerAuthDestination(path), path);
  for (const path of [null, '//evil.test', 'https://evil.test', '/auth/callback?code=old', '/callback', '/vendor-dashboard', '/admin', '/delivery-dashboard', '/%2fauth', '/\\evil.test', '/auth', '/signup']) assert.equal(customerAuthDestination(path), '/shop');
});
async function callback({ role = 'customer', status = 'approved', admin = false, search = '?code=one-use&next=%2Fchat', sessionError = null, profileError = null, newProfile = false, insertError = null, strict = false, cancel = false, waitlist = false } = {}) {
  const effects = [], navigations = [], errors = [], events = [], timers = new Map();
  let timerId = 0, exchanges = 0, reads = 0;
  const user = { id: 'u', email: 'test@example.invalid', email_confirmed_at: 'now', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Test User' } };
  const db = {
    auth: { getSession: async () => ({ data: { session: { user } }, error: sessionError }), exchangeCodeForSession: async () => { exchanges++; throw Error('Code already used'); } },
    from: table => {
      const q = { select: () => q, eq: () => q, single: async () => {
        if (table === 'delivery_personnel') return { data: { status } };
        reads++;
        if (profileError) return { data: null, error: profileError };
        if (newProfile && reads === 1) return { data: null, error: { code: 'PGRST116' } };
        return { data: { id: 'u', user_type: role, status }, error: null };
      }, insert: async () => ({ error: insertError }), upsert: async () => ({ error: null }) };
      return q;
    },
  };
  const component = load('src/pages/AuthCallback.tsx', {
    react: { useEffect: fn => effects.push(fn) },
    'react-router-dom': { useNavigate: () => path => navigations.push(path), useLocation: () => ({ search }) },
    '@/integrations/supabase/client': { supabase: db },
    '@/contexts/VendorContext': { useVendor: () => ({ setIsVendor() {}, setVendorStatus() {} }) },
    sonner: { toast: { error: message => errors.push(message) } },
    '@/lib/navigationHistory': { getPreviousLocation: () => null, clearPreviousLocation() {} },
    '@/lib/adminAccess': { getActiveAdminRoleForUser: async () => admin ? { role: 'admin' } : null },
    '@/config/waitlistMode': { WAITLIST_MODE: waitlist, isWaitlistBypassedUser: () => false },
    'lucide-react': { Loader2: () => null },
    '@/lib/postAuthDestination': { customerAuthDestination },
  }, { window: { setTimeout: fn => { timers.set(++timerId, fn); return timerId; }, clearTimeout: id => timers.delete(id), dispatchEvent: event => events.push(event.type) } }).default;
  component();
  const cleanup = effects[0]();
  if (strict) { cleanup(); effects[0](); }
  if (cancel) cleanup();
  for (const fn of timers.values()) fn();
  await new Promise(resolve => setImmediate(resolve));
  return { navigations, exchanges, errors, reads, events };
}
for (const [role, status, expected] of [
  ['customer', 'approved', '/chat'], ['vendor', 'approved', '/vendor-dashboard'],
  ['vendor', 'pending', '/vendor-onboarding'], ['vendor', 'rejected', '/vendor-rejection'],
  ['delivery', 'approved', '/delivery-dashboard'], ['delivery', 'pending', '/delivery-pending'],
  ['delivery', 'rejected', '/delivery-rejection'], ['admin', 'approved', '/admin'],
]) test(`Google callback routes ${role}/${status} once without reusing its code`, async () => {
  const result = await callback({ role, status });
  assert.deepEqual(result.navigations, [expected]); assert.equal(result.exchanges, 0); assert.equal(result.errors.length, 0);
});
test('active admin role takes priority over customer profile', async () => assert.deepEqual((await callback({ admin: true })).navigations, ['/admin']));
test('new OAuth profile and concurrent duplicate insert both complete sign-in', async () => {
  for (const insertError of [null, { code: '23505' }]) {
    const result = await callback({ newProfile: true, insertError });
    assert.deepEqual(result.navigations, ['/chat']); assert(result.events.includes('myplug:profile-updated'));
  }
});
test('failed session or profile hydration never guesses customer access', async () => {
  for (const options of [{ sessionError: { message: 'Session failed' } }, { profileError: { code: '503' } }, { newProfile: true, insertError: { code: '42501' } }]) {
    const result = await callback(options); assert.deepEqual(result.navigations, ['/auth']); assert.equal(result.errors.length, 1);
  }
});
test('Strict Mode replay completes once and unmounted callback does no work', async () => {
  assert.deepEqual((await callback({ strict: true })).navigations, ['/chat']);
  const cancelled = await callback({ cancel: true }); assert.equal(cancelled.navigations.length, 0); assert.equal(cancelled.reads, 0);
});
test('customer callback rejects an old callback destination and respects waitlist', async () => {
  assert.deepEqual((await callback({ search: '?code=once&next=%2Fauth%2Fcallback' })).navigations, ['/shop']);
  assert.deepEqual((await callback({ waitlist: true })).navigations, ['/waitlist']);
});
