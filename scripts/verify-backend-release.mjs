import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const project = 'cwaeldxeuqxzcohnflun';
const list = JSON.parse(execFileSync('supabase.exe', ['functions', 'list', '--project-ref', project, '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
const unchanged = { 'little-cab-worker': 30, 'send-email': 112, 'order-status-handler': 87, 'myplug-chat': 182, 'gift-finder': 112, 'little-cab-estimate': 55 };
for (const [name, version] of Object.entries(unchanged)) {
  const fn = list.find(f => f.slug === name || f.name === name);
  assert.equal(fn?.version, version, `${name} changed unexpectedly`);
  assert.equal(fn.status, 'ACTIVE');
}
const deployed = ['myplug-pay', 'website-send-email', 'website-order-notifications', 'website-order-worker'].map(name => {
  const fn = list.find(f => f.slug === name || f.name === name);
  assert.equal(fn?.status, 'ACTIVE', `${name} is not active`);
  return { name, version: fn.version, status: fn.status, verify_jwt: fn.verify_jwt };
});
// No valid customer, payment reference, email recipient or ride request is submitted.
const probes = [
  ['myplug-pay/initiate', 'OPTIONS', undefined, 200],
  ['myplug-pay/initiate', 'POST', {}, 400],
  ['myplug-pay/initiate', 'POST', { platform: 'web', order_id: '00000000-0000-0000-0000-000000000000', user_id: '00000000-0000-0000-0000-000000000000' }, 401],
  ['myplug-pay/status', 'POST', {}, 400],
  ['myplug-pay/callback', 'GET', undefined, 302],
  ['website-send-email', 'POST', {}, 401],
  ['website-order-notifications', 'POST', {}, 401],
  ['website-order-worker', 'POST', {}, 401],
];
const results = [];
for (const [path, method, body, expected] of probes) {
  const response = await fetch(`https://${project}.supabase.co/functions/v1/${path}`, { method, redirect: 'manual',
    headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(25000) });
  const result = { path, method, expected, actual: response.status };
  results.push(result);
  console.log(JSON.stringify(result));
  assert.equal(response.status, expected, `${method} ${path} failed`);
  await response.body?.cancel();
}
writeFileSync('artifacts/backend-release-20261016/live-verification.json', JSON.stringify({ at: new Date().toISOString(), deployed, unchanged, results }, null, 2));
console.log(JSON.stringify({ deployed, unchangedFunctions: Object.keys(unchanged), probesPassed: results.length }, null, 2));
