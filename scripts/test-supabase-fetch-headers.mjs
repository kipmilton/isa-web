import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

function harness() {
  let options;
  const requests = [];
  const source = ts.transpileModule(fs.readFileSync('src/integrations/supabase/client.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const require = name => {
    if (name === '@supabase/ssr') return { createBrowserClient: (_url, _key, config) => { options = config; return {}; } };
    if (name === '@/services/monitoredFetch') return { monitoredFetch: fetcher => fetcher };
    throw new Error('Unexpected dependency: ' + name);
  };
  new Function('exports', 'require', 'fetch', 'Headers', 'Request', source)({}, require, async (input, init) => { requests.push(new Request(input, init)); return new Response('[]'); }, Headers, Request);
  return { fetch: (...args) => options.global.fetch(...args), requests };
}

for (const [name, headers] of [
  ['Headers instance', new Headers({ apikey: 'test-key', Authorization: 'Bearer test-token' })],
  ['header tuples', [['apikey', 'test-key'], ['Authorization', 'Bearer test-token']]],
  ['plain object', { apikey: 'test-key', Authorization: 'Bearer test-token' }],
]) {
  test(`Supabase fetch preserves API key and bearer token from ${name}`, async () => {
    const h = harness();
    await h.fetch('https://example.test/rest/v1/profiles', { headers });
    assert.equal(h.requests[0].headers.get('apikey'), 'test-key');
    assert.equal(h.requests[0].headers.get('Authorization'), 'Bearer test-token');
    assert.equal(h.requests[0].headers.get('Accept'), 'application/json');
  });
}

test('Request input retains authentication, body, signal and explicit response media type', async () => {
  const h = harness();
  const controller = new AbortController();
  const request = new Request('https://example.test/rest/v1/profiles', { method: 'POST', headers: { apikey: 'test-key', Authorization: 'Bearer test-token', Accept: 'application/vnd.pgrst.object+json', 'Content-Type': 'application/json' }, body: '{"example":true}', signal: controller.signal });
  await h.fetch(request);
  const sent = h.requests[0];
  assert.equal(sent.headers.get('apikey'), 'test-key');
  assert.equal(sent.headers.get('Authorization'), 'Bearer test-token');
  assert.equal(sent.headers.get('Accept'), 'application/vnd.pgrst.object+json');
  assert.equal(await sent.text(), '{"example":true}');
  controller.abort();
  assert.equal(sent.signal.aborted, true);
});

test('explicit init headers override Request headers using standard fetch semantics', async () => {
  const h = harness();
  await h.fetch(new Request('https://example.test/rest/v1/profiles', { headers: { apikey: 'old-key' } }), { headers: new Headers({ apikey: 'test-key', Authorization: 'Bearer test-token' }) });
  assert.equal(h.requests[0].headers.get('apikey'), 'test-key');
  assert.equal(h.requests[0].headers.get('Authorization'), 'Bearer test-token');
});
