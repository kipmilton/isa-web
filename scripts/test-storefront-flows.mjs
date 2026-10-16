import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function chatHarness(invoke) {
  const source = readFileSync('src/pages/Chat.tsx', 'utf8');
  const start = source.indexOf('  const handleSendMessage =');
  const end = source.indexOf('  const handleKeyPress', start);
  let messages = [];
  const context = {
    currentMessage: 'Old draft', user: { id: 'customer' }, currentConversationId: 'conversation',
    sendingRef: { current: false }, conversationGeneration: { current: 0 },
    setIsSending() {}, setCurrentMessage() {},
    setMessages(update) { messages = update(messages); },
    loadConversations: async () => {}, normalizeChatProduct: product => product,
    withTimeout: promise => promise,
    supabase: { functions: { invoke } },
  };
  const compiled = ts.transpileModule(source.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(`${compiled}\nthis.send = handleSendMessage;`, context);
  return { context, messages: () => messages };
}

test('chat retry sends the supplied message and discards invalid or duplicate cards', async () => {
  let body;
  const harness = chatHarness(async (_, options) => {
    body = options.body;
    return { data: { response: 'Found one', products: [
      { id: 'p1', name: 'Bag', price: 1500 }, { id: 'p1', name: 'Bag', price: 1500 },
      { name: 'Missing ID', price: 100 }, { id: 'p2', name: 'Invalid price', price: 'bad' },
    ] } };
  });
  await harness.context.send('Retry this exact request');
  assert.equal(body.message, 'Retry this exact request');
  assert.equal(body.conversationId, 'conversation');
  assert.equal(harness.messages().at(-1).products.length, 1);
  assert.equal(harness.context.sendingRef.current, false);
});

test('chat blocks duplicate sends and ignores a reply after switching conversations', async () => {
  let resolve;
  let calls = 0;
  const harness = chatHarness(() => { calls++; return new Promise(done => { resolve = done; }); });
  const pending = harness.context.send('First');
  await harness.context.send('Second');
  assert.equal(calls, 1);
  harness.context.conversationGeneration.current++;
  resolve({ data: { response: 'Stale response', products: [] } });
  await pending;
  assert.ok(!harness.messages().some(message => message.content === 'Stale response'));
  assert.equal(harness.context.sendingRef.current, false);
});

test('chat errors preserve the original retry text and unlock sending', async () => {
  const harness = chatHarness(async () => ({ error: new Error('Offline') }));
  await harness.context.send('Find a bag');
  assert.equal(harness.messages().at(-1).retryText, 'Find a bag');
  assert.equal(harness.messages().at(-1).retryable, true);
  assert.equal(harness.context.sendingRef.current, false);
});

test('bounded requests return successful values and release stalled UI waits', async () => {
  const exports = {};
  const compiled = ts.transpileModule(readFileSync('src/lib/withTimeout.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(compiled, { exports, setTimeout, clearTimeout });
  assert.equal(await exports.withTimeout(Promise.resolve('done'), 20), 'done');
  await assert.rejects(exports.withTimeout(new Promise(() => {}), 5), /timed out/);
});
