import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
function load(file, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('exports', ...Object.keys(globals), code)(exports, ...Object.values(globals));
  return exports;
}
const { sanitizeEvent, sanitizeTransaction } = load('src/services/monitoringPrivacy.ts');
test('secrets and customer content are removed while bundled stack positions survive', () => {
  const event = { user: { email: 'private@example.test' }, request: { headers: { Authorization: 'secret' }, data: 'card' }, extra: { chat: 'private message' }, contexts: { payment: { secret: 'mpesa' } }, breadcrumbs: [{ message: 'password' }], message: 'token', logentry: { message: 'token' }, tags: { email: 'private@example.test', api_kind: 'database', http_status: '503' }, exception: { values: [{ type: 'TypeError', value: 'secret', stacktrace: { frames: [{ filename: 'https://example.test/assets/app.js?token=secret', lineno: 23, vars: { password: 'secret' }, context_line: 'secret' }] } }] } };
  const clean = sanitizeEvent(event);
  const text = JSON.stringify(clean);
  for (const secret of ['secret', 'private@example.test', 'password', 'mpesa', 'private message']) assert.ok(!text.includes(secret), secret);
  assert.equal(clean.exception.values[0].stacktrace.frames[0].lineno, 23);
  assert.equal(clean.tags.http_status, '503');
});
test('expected cancellations are dropped', () => assert.equal(sanitizeEvent({ exception: { values: [{ type: 'AbortError' }] } }), null));
test('transaction routes, network descriptions and span data are removed', () => {
  const clean = sanitizeTransaction({ transaction: '/checkout/customer-id', contexts: { private: 'secret' }, spans: [{ op: 'http.client', description: '/chat?token=secret', data: { body: 'private' } }] });
  assert.ok(!JSON.stringify(clean).includes('secret'));
  assert.equal(clean.transaction, 'myplug-operation');
});
test('diagnostic fetch reporting works independently of shopping analytics refusal, without request contents', async () => {
  const events = [];
  class CustomEvent { constructor(type, options) { this.type = type; this.detail = options.detail; } }
  const { monitoredFetch } = load('src/services/monitoredFetch.ts', { URL, Request, CustomEvent, window: { dispatchEvent: e => events.push(e) }, localStorage: { getItem: () => 'denied' }, navigator: { doNotTrack: '1' } });
  const response = { status: 503 };
  assert.equal(await monitoredFetch(async () => response)('https://example.test/rest/v1/profiles?token=secret'), response);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'myplug:diagnostic-api');
  assert.ok(!JSON.stringify(events).includes('secret'));
});
test('cancelled fetches preserve rejection without reporting a diagnostic error', async () => {
  const events = [];
  const { monitoredFetch } = load('src/services/monitoredFetch.ts', { URL, Request, CustomEvent: class { constructor(type) { this.type = type; } }, window: { dispatchEvent: e => events.push(e) }, localStorage: { getItem: () => 'denied' }, navigator: {} });
  const error = new Error('cancel'); error.name = 'AbortError';
  await assert.rejects(monitoredFetch(async () => { throw error; })('https://example.test/rest/v1/profiles'), e => e === error);
  assert.equal(events.length, 0);
});
test('initialization is single, early, independent of analytics, and test hooks are absent in production', () => {
  let calls = 0;
  let options;
  const sdk = { init: value => { calls++; options = value; }, browserTracingIntegration: () => ({ name: 'BrowserTracing' }) };
  const text = fs.readFileSync('src/services/monitoring.ts', 'utf8').replaceAll('import.meta.env', 'TEST_ENV');
  const code = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {}, window = { addEventListener() {} };
  new Function('exports', 'require', 'window', 'TEST_ENV', code)(exports, name => name.includes('monitoringPrivacy') ? { sanitizeEvent, sanitizeTransaction } : sdk, window, { VITE_SENTRY_DSN: 'https://public@example.test/123', PROD: true, DEV: false, MODE: 'production', VITE_SENTRY_TEST_ENABLED: 'true' });
  exports.initializeMonitoring();
  assert.equal(calls, 1);
  assert.equal(options.tracesSampleRate, 0.01);
  assert.equal(options.sendDefaultPii, false);
  assert.equal(options.maxBreadcrumbs, 0);
  assert.equal(window.myplugSentryTest, undefined);
});
