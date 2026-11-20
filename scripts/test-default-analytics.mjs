import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
function harness({ choice, dnt = '0', accountChoice = null, blockedStorage = false } = {}) {
 const values = new Map(choice ? [['myplug.analytics.consent', choice]] : []), requests = [], writes = [], tasks = [], listeners = {};
 let auth;
 const navigator = { onLine: true, doNotTrack: dnt };
 const window = { gtag() {}, addEventListener: (name, fn) => (listeners[name] ||= []).push(fn), dispatchEvent: event => { for (const fn of listeners[event.type] || []) fn(event); } };
 const supabase = {
  auth: { onAuthStateChange: fn => { auth = fn; } },
  from: () => ({ select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: accountChoice === null ? null : { consent_given: accountChoice }, error: null }), upsert: async row => { writes.push(row); return { error: null }; } }),
  rpc: async (name, args) => { requests.push({ name, args }); return { error: null, data: { accepted: args.p_events.map(e => e.event_id), rejected: [] } }; },
 };
 const exports = {};
 const source = ts.transpileModule(readFileSync('src/services/analyticsService.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
 new Function('exports','require','localStorage','navigator','window','crypto','location','setTimeout','clearTimeout','Event','CustomEvent',source)(exports,()=>({supabase}),{getItem:k=>{if(blockedStorage)throw Error('Storage blocked');return values.get(k)??null;},setItem:(k,v)=>{if(blockedStorage)throw Error('Storage blocked');return values.set(k,v);},removeItem:k=>values.delete(k)},navigator,window,webcrypto,{origin:'https://example.test',pathname:'/shop'},fn=>{tasks.push(fn);return tasks.length;},()=>{},Event,CustomEvent);
 return { api: exports, values, requests, writes, auth: (...args) => auth(...args), async settle() { for (const task of tasks.splice(0)) task(); await new Promise(setImmediate); }, fireStorage: () => window.dispatchEvent({type:'storage',key:'myplug.analytics.consent'}) };
}
test('a fresh visitor starts collecting without an affirmative consent record', async () => {
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.analytics.trackSearch('shoes','Fashion',3);await h.api.flushAnalytics();
 assert.equal(h.api.hasAnalyticsConsent(),true);assert.equal(h.values.has('myplug.analytics.consent'),false);assert.equal(h.writes.length,0);assert.ok(h.requests[0].args.p_events.some(e=>e.event_name==='search'));
});
test('a stored device refusal stays disabled after reopening', async () => {
 const h=harness({choice:'denied'});h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.analytics.trackProductView('p1');await h.api.flushAnalytics();assert.equal(h.requests.length,0);assert.equal(h.api.hasAnalyticsConsent(),false);
});
test('a stored account refusal stops the default-on queue before transmission', async () => {
 const h=harness({accountChoice:false});h.api.initializeAnalytics();h.auth('INITIAL_SESSION',{user:{id:'customer'}});h.api.analytics.trackProductView('p1');await h.settle();await h.api.flushAnalytics();assert.equal(h.requests.length,0);assert.equal(h.api.hasAnalyticsConsent(),false);assert.equal(h.writes.length,0);
});
test('an account grant does not erase an existing device refusal', async () => {
 const h=harness({choice:'denied',accountChoice:true});h.api.initializeAnalytics();h.auth('INITIAL_SESSION',{user:{id:'customer'}});await h.settle();assert.equal(h.api.hasAnalyticsConsent(),false);
});
test('Do Not Track overrides the default and a manual enable action', async () => {
 const h=harness({dnt:'1'});h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.setAnalyticsConsent(true);h.api.analytics.trackProductView('p1');await h.api.flushAnalytics();assert.equal(h.api.hasAnalyticsConsent(),false);assert.equal(h.requests.length,0);
});
test('settings opt-out applies immediately and persists only the explicit account choice', async () => {
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',{user:{id:'customer'}});await h.settle();h.api.analytics.trackProductView('p1');h.api.setAnalyticsConsent(false,true);await h.settle();await h.api.flushAnalytics();assert.equal(h.requests.length,0);assert.equal(h.writes.at(-1).consent_given,false);assert.equal(h.writes.at(-1).user_id,'customer');
});
test('another tab opting out clears the local pending queue', async () => {
 const h=harness();h.api.initializeAnalytics();h.auth('INITIAL_SESSION',null);h.api.analytics.trackProductView('p1');h.values.set('myplug.analytics.consent','denied');h.fireStorage();await h.api.flushAnalytics();assert.equal(h.requests.length,0);assert.deepEqual(JSON.parse(h.values.get('myplug.analytics.v1')),[]);
});
test('blocked storage fails closed and explicit opt-out still reaches the signed-in account', async () => {
 const h=harness({blockedStorage:true});assert.equal(h.api.hasAnalyticsConsent(),false);
 h.api.initializeAnalytics();h.auth('INITIAL_SESSION',{user:{id:'customer'}});await h.settle();
 h.api.setAnalyticsConsent(true,true);await h.settle();assert.equal(h.api.hasAnalyticsConsent(),true);
 h.api.setAnalyticsConsent(false,true);await h.settle();await h.api.flushAnalytics();
 assert.equal(h.api.hasAnalyticsConsent(),false);assert.equal(h.writes.at(-1).consent_given,false);assert.equal(h.requests.length,0);
});
function component(path, mocks, navigator = {doNotTrack:'0'}) {
 const api={};const source=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('exports','require','navigator',source)(api,name=>mocks[name]||require(name),navigator);return api.default;
}
test('privacy settings display a working default-on switch; the entry point does not auto-open a prompt', () => {
 const Privacy=component('src/components/AnalyticsPrivacySettings.tsx',{'@/services/analyticsService':{hasAnalyticsConsent:()=>true,setAnalyticsConsent(){}}});
 const Entry=component('src/components/AnalyticsConsent.tsx',{'./AnalyticsPrivacySettings':{default:Privacy}});
 const settings=renderToStaticMarkup(React.createElement(Privacy)),entry=renderToStaticMarkup(React.createElement(Entry));
 assert.match(settings,/role="switch"/);assert.match(settings,/checked=""/);assert.match(settings,/Enabled by default/);assert.ok(!entry.includes('<aside'));assert.ok(!entry.includes('Decline'));assert.ok(!entry.includes('>Allow<'));
});
