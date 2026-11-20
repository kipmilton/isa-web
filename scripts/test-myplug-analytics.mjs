import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { webcrypto } from 'node:crypto';
function harness(seed = []) {
  const values = new Map(seed), calls = [], ga = [], listeners = {}, timers = [];
  let authCallback, failure = false;
  const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  const window = { gtag: (...args) => ga.push(args), addEventListener: (key, callback) => { (listeners[key] ||= []).push(callback); }, dispatchEvent: e => { for (const callback of listeners[e.type] || []) callback(); } };
  const consentQuery = { select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null, error: null }; } };
  const supabase = { from: () => consentQuery, auth: { onAuthStateChange: callback => { authCallback = callback; } }, rpc: async (name, data) => { calls.push({ name, data: { ...data, p_events: data.p_events.filter(e => e.event_name !== 'session_start') } }); return { data: { accepted: data.p_events.map(e => e.event_id), rejected: [] }, error: failure ? { message: 'offline' } : null }; } };
  const source = ts.transpileModule(readFileSync('src/services/analyticsService.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('exports', 'require', 'localStorage', 'navigator', 'window', 'crypto', 'location', 'setTimeout', 'clearTimeout', 'Event', source)(exports, () => ({ supabase }), storage, { onLine: true, doNotTrack: '0' }, window, webcrypto, { origin: 'https://www.myplug.co.ke' }, cb => { timers.push(cb); return timers.length; }, () => {}, globalThis.Event);
  return { api: exports, values, calls, ga, timers, auth: (...args) => authCallback(...args), fail: value => { failure = value; } };
}
test('analytics defaults on without recording consent, and opt-out clears the queue and prevents sends', async () => {
  const h = harness(); assert.equal(h.api.hasAnalyticsConsent(), true); assert.equal(h.values.has('myplug.analytics.consent'), false);
  h.api.analytics.trackSearch('shoes', 'All', 4); await h.api.flushAnalytics(); assert.equal(h.calls.length, 1);
  h.api.analytics.trackSearch('boots', 'All', 4); h.api.setAnalyticsConsent(false); await h.api.flushAnalytics(); assert.deepEqual(JSON.parse(h.values.get('myplug.analytics.v1')), []); assert.equal(h.calls.length, 1);
});
test('product search and zero results contain actual counts and deduplicate', async () => {
  const h = harness(); h.api.setAnalyticsConsent(true);
  h.api.analytics.trackSearch(' shoes ', 'Fashion', 4); h.api.analytics.trackSearch('shoes', 'Fashion', 4); h.api.analytics.trackSearch('unavailable', 'All', 0);
  await h.api.flushAnalytics(); const events = h.calls[0].data.p_events; assert.equal(events.length, 2); assert.equal(events[1].properties.results_found, false); assert.equal(events[0].properties.result_count, 4); assert.ok(events[0].session_id); assert.ok(events[0].occurred_at); assert.equal(events[0].platform, 'web'); assert.ok(!('owner' in events[0]));
});
test('assistant search accepts counts only and sensitive catalog terms are redacted', async () => {
  const h = harness(); h.api.setAnalyticsConsent(true); h.api.analytics.trackChatSearch(3); h.api.analytics.trackSearch('me@example.com', 'All', 0); await h.api.flushAnalytics();
  assert.deepEqual(h.calls[0].data.p_events[0].properties, { search_category: 'assistant', result_count: 3, results_found: true }); assert.equal(h.calls[0].data.p_events[1].properties.search_term, '[redacted]');
});
test('shopping funnel methods use consistent event names', async () => {
  const h = harness(); h.api.setAnalyticsConsent(true); const a = h.api.analytics;
  a.trackProductView('p1'); a.trackAddToCart('p1', 2); a.trackRemoveFromCart('p1', 1); a.trackCheckoutStarted('o1'); a.trackPurchaseCompleted('o1'); a.trackRegistration(); a.trackShare('p1', 'copy'); a.trackFilterApplied('Fashion', 4);
  await h.api.flushAnalytics(); assert.deepEqual(h.calls[0].data.p_events.map(e => e.event_name), ['view_item', 'add_to_cart', 'remove_from_cart', 'begin_checkout', 'purchase', 'sign_up', 'share', 'filter_applied']);
});
test('retry retains event IDs and never resends GA events', async () => {
  const h = harness(); h.api.setAnalyticsConsent(true); h.fail(true); h.api.analytics.trackProductView('p1'); await h.api.flushAnalytics(); const event = h.calls[0].data.p_events[0]; h.fail(false); await h.api.flushAnalytics(); assert.equal(h.calls[1].data.p_events[0].event_id, event.event_id); assert.equal(h.ga.filter(c => c[0] === 'event' && c[1] !== 'session_start').length, 1);
});
test('restored offline events wait for matching account identity before delivery', async () => {
  const seed = harness(); seed.api.setAnalyticsConsent(true); seed.api.initializeAnalytics(); seed.auth('INITIAL_SESSION', { user: { id: 'user-a' } }); seed.api.analytics.trackSearch('shoes','All',2);
  const pending = JSON.parse(seed.values.get('myplug.analytics.v1'));
  const restored = harness([...seed.values]); restored.api.initializeAnalytics(); await restored.api.flushAnalytics(); assert.equal(restored.calls.length,0);
  restored.auth('INITIAL_SESSION', { user: { id: 'user-a' } }); restored.timers.forEach(cb => cb()); await new Promise(setImmediate); await restored.api.flushAnalytics(); assert.equal(restored.calls[0].data.p_events[0].event_id,pending.find(e => e.event_name === 'search').event_id);
  const other = harness([...seed.values]); other.api.initializeAnalytics(); other.auth('INITIAL_SESSION', { user: { id: 'user-b' } }); await other.api.flushAnalytics(); assert.equal(other.calls.length,0);
});
test('anonymous transition waits for persisted account consent before linking queued history', async () => {
  const h = harness(); h.api.initializeAnalytics(); h.auth('INITIAL_SESSION', null); h.api.setAnalyticsConsent(true); h.api.analytics.trackSearch('shoes', 'All', 2); h.auth('SIGNED_IN', { user: { id: 'user-a' } }); await h.api.flushAnalytics(); assert.equal(h.calls.length, 0); assert.ok(JSON.parse(h.values.get('myplug.analytics.v1')).some(e => e.event_name === 'search')); 
});
test('native events never also go through web GA', async () => {
  const h = harness(), native = []; h.api.setAnalyticsConsent(true); h.api.configureNativeAnalytics({ setEnabled: async () => {}, logEvent: async e => { native.push(e); } }, 'android'); h.api.analytics.trackScreenView('/product/12345678-1234-1234-1234-123456789012?token=private'); await h.api.flushAnalytics(); assert.equal(h.ga.filter(c => c[0] === 'event').length, 0); assert.equal(native.filter(e => e.name === 'screen_view').length, 1); assert.equal(native.find(e => e.name === 'screen_view').params.screen_name, '/product/:id'); assert.equal(h.calls[0].data.p_events[0].platform, 'android');
});
test('request monitoring reports only status and timing, preserves responses and failures', async () => {
  const events = [], exports = {};
  const source = ts.transpileModule(readFileSync('src/services/monitoredFetch.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('exports','localStorage','navigator','window','CustomEvent', source)(exports, { getItem: () => 'granted' }, { doNotTrack: '0' }, { dispatchEvent: e => events.push(e.detail) }, class { constructor(type, options) { this.type=type; this.detail=options.detail; } });
  const response = new Response('private response', { status: 503 });
  const fetcher=exports.monitoredFetch(async () => response);
  assert.equal(await fetcher('https://example.com/functions/v1/assistant?token=private', { body: 'private message', method: 'POST' }),response);
  assert.equal(events[0].kind,'function'); assert.equal(events[0].status,503); assert.ok(!JSON.stringify(events).includes('private'));
  const original=new Error('original failure'); const failed=exports.monitoredFetch(async () => { throw original; });
  await assert.rejects(failed('https://example.com/rest/v1/products'),e=>e===original); assert.equal(events[1].status,0);
});
test('Sentry initialization is optional and its event hook removes private context', async () => {
  const source = ts.transpileModule(readFileSync('src/services/monitoring.ts', 'utf8').replaceAll('import.meta.env','environment'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  let options, imports=0;
  const sdk={init: value => { options=value; },close:async()=>{},browserTracingIntegration:()=>({}),startSpan:(_,callback)=>callback(),captureException:()=>{}};
  const run = environment => { const exports={}; new Function('exports','require','window','environment',source)(exports,name => name==='./analyticsService' ? {hasAnalyticsConsent:()=>true,canSendOptionalTelemetry:()=>true} : (imports++,sdk),{addEventListener:()=>{}},environment); return exports; };
  run({MODE:'production'}); await new Promise(setImmediate); assert.equal(imports,0);
  run({MODE:'production',VITE_SENTRY_DSN:'https://public@example.invalid/1',VITE_APP_RELEASE:'myplug@test'}); await new Promise(setImmediate); assert.ok(options); assert.equal(options.release,'myplug@test');
  const event=options.beforeSend({user:{email:'private@example.com'},request:{data:'private chat'},extra:{token:'private'},breadcrumbs:[{message:'private'}],message:'private',exception:{values:[{type:'Error',value:'private',stacktrace:{frames:[{filename:'app.js?token=private',vars:{password:'private'}}]}}]}});
  assert.ok(!JSON.stringify(event).includes('private')); assert.equal(event.exception.values[0].stacktrace.frames[0].filename,'app.js'); assert.equal(options.beforeBreadcrumb({message:'private'}),null);
});
