import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(file, globals = {}) {
  const source = fs.readFileSync(file, 'utf8');
  const { outputText, diagnostics } = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  assert.equal(diagnostics.length, 0);
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, console, AbortSignal, ...globals,
    require: name => load(path.resolve(path.dirname(file), name), globals),
  }, { filename: file });
  return exports;
}
const core = load('supabase/functions/gift-finder/recommendations.ts');
const service = load('supabase/functions/gift-finder/service.ts');
const input = { age: '25', hobbies: 'Books, Art', budgetMin: '0', budgetMax: '3000', additionalInfo: 'Already owns a journal', occasion: 'Birthday', relationship: 'Friend' };
const profile = core.normalizeGiftProfile(input);
const product = (id, extra = {}) => ({ id, name: 'Drawing set ' + id, price: 1000, currency: 'KES', status: 'approved', is_active: true, banned: false, stock_quantity: 2, description: 'Set of drawing pencils', ...extra });
const pick = id => ({ product_id: id, reason: 'Drawing pencils suit their stated art interest.' });

test('independent review can reject every proposed gift without an arbitrary fallback', async () => {
  const reviewed = await core.reviewGiftPicks(profile, [pick('a')], [product('a')], async messages => {
    const payload = JSON.parse(messages[1].content);
    assert.equal(payload.proposedRecommendations[0].product_id, 'a');
    assert.equal(payload.recipient.additionalInfo, input.additionalInfo);
    return {recommendations: []};
  });
  assert.equal(reviewed.length, 0);
});

test('independent review drops an ID outside the proposed shortlist', async () => {
  const result = await core.reviewGiftPicks(profile, [pick('a')], [product('a'),product('b')], async () => ({recommendations:[pick('b')]}));
  assert.equal(result.length, 0);
});

function database(rows, refreshed = rows, error = null) {
  const operations = [];
  let reads = 0;
  return {
    operations, get reads() { return reads; },
    from(table) {
      assert.equal(table, 'products');
      const calls = [];
      operations.push(calls);
      const builder = {};
      for (const method of ['select', 'eq', 'gt', 'gte', 'lte', 'or', 'order', 'range', 'in']) {
        builder[method] = (...args) => { calls.push([method, ...args]); return builder; };
      }
      builder.then = (resolve, reject) => {
        reads++;
        const ids = calls.find(c => c[0] === 'in');
        let data = ids ? refreshed.filter(p => ids[2].includes(p.id)) : rows;
        const range = calls.find(c => c[0] === 'range');
        if (range) data = data.slice(range[1], range[2] + 1);
        return Promise.resolve({ data, error }).then(resolve, reject);
      };
      return builder;
    },
  };
}

test('Zero budget minimum and self-gifting retain the full profile', () => {
  const p = core.normalizeGiftProfile({ ...input, recipient: 'myself', gender: 'Other' });
  assert.equal(p.budgetMin, 0);
  assert.equal(p.relationship, 'Self');
  const data = JSON.parse(core.giftMessages(p, [product('art')])[1].content);
  assert.equal(data.recipient.additionalInfo, input.additionalInfo);
  assert.equal(data.recipient.occasion, 'Birthday');
  assert.equal(data.catalog[0].id, 'art');
  assert.equal(data.catalog[0].description, 'Set of drawing pencils');
});

for (const invalid of [{ age: -1 }, { age: 2.5 }, { age: '' }, { budgetMin: 4000 }, { budgetMax: 'Infinity' }, { budgetMin: null }, { hobbies: [] }, { additionalInfo: 'x'.repeat(701) }]) {
  test('Reject malformed profile ' + JSON.stringify(invalid).slice(0, 70), () => {
    assert.throws(() => core.normalizeGiftProfile({ ...input, ...invalid }));
  });
}

test('Unavailable, unapproved, banned, unknown-stock and over-budget products never reach AI', async () => {
  const products = [product('ok'), product('stock', { stock_quantity: 0 }), product('unknown', { stock_quantity: null }),
    product('banned', { banned: true }), product('inactive', { is_active: false }), product('pending', { status: 'pending' }),
    product('expensive', { price: 3001 }), product('usd', { currency: 'USD' })];
  const result = await core.rankGifts(profile, products, async messages => {
    const data = JSON.parse(messages[1].content);
    assert.deepEqual(data.catalog.map(p => p.id), ['ok']);
    return { recommendations: [pick('ok')] };
  });
  assert.equal(result[0].product_id, 'ok');
});

test('AI can choose a later product instead of the first database rows', async () => {
  const results = await core.rankGifts(profile, [product('first'), product('best')], async () => ({ recommendations: [pick('best')] }));
  assert.equal(results.length, 1);
  assert.equal(results[0].product_id, 'best');
});

test('AI no-match result stays empty; no arbitrary fallback', async () => {
  const result = await core.rankGifts(profile, [product('first')], async () => ({ recommendations: [] }));
  assert.equal(result.length, 0);
});

test('Hallucinated or malformed picks are dropped; valid siblings survive and duplicates are deduplicated', () => {
  assert.equal(core.validateGiftPicks({ recommendations: [pick('invented')] }, [product('real')]).length, 0);
  assert.equal(core.validateGiftPicks({ recommendations: [{ product_id: 'real' }] }, [product('real')]).length, 0);
  const valid = core.validateGiftPicks({ recommendations: [pick('invented'), pick('real'), pick('real')] }, [product('real')]);
  assert.equal(valid.length, 1);
  assert.equal(valid[0].product_id, 'real');
});

test('All retrieved batches are evaluated and finalists are reranked by AI', async () => {
  let calls = 0;
  const seen = new Set();
  const rows = Array.from({ length: 170 }, (_, i) => product(String(i)));
  const result = await core.rankGifts(profile, rows, async messages => {
    calls++;
    const ids = JSON.parse(messages[1].content).catalog.map(p => p.id);
    ids.forEach(id => seen.add(id));
    return { recommendations: [pick(ids.at(-1))] };
  });
  assert.equal(seen.size, 170);
  assert.equal(calls, 4);
  assert.equal(result[0].product_id, '169');
});

test('Final stock/price recheck drops changed products and preserves AI ranking and reasons', async () => {
  const rows = [product('a'), product('b'), product('c')];
  const db = database(rows, [product('b'), product('a', { price: 9999 }), product('c', { stock_quantity: 0 })]);
  const result = await service.findGifts(db, profile, async () => async () => ({ recommendations: [pick('c'), pick('b'), pick('a')] }));
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].id, 'b');
  assert.equal(result.products[0].gift_reason, pick('b').reason);
  assert.equal(result.giftReasons[0], pick('b').reason);
  for (const query of db.operations) {
    for (const condition of [['eq','status','approved'],['eq','is_active',true],['eq','banned',false],['gt','stock_quantity',0],['lte','price',3000]]) {
      assert.ok(query.some(call => JSON.stringify(call) === JSON.stringify(condition)));
    }
  }
});

test('Empty catalog skips AI and provider configuration entirely', async () => {
  const result = await service.findGifts(database([]), profile, async () => assert.fail('AI not needed'));
  assert.equal(result.products.length, 0);
});

test('Catalog errors and AI outages do not return fallback products', async () => {
  await assert.rejects(service.findGifts(database([], [], { message: 'DB down' }), profile, async () => assert.fail()), /catalog query/);
  await assert.rejects(service.findGifts(database([product('a')]), profile, async () => async () => { throw new Error('AI down'); }), /AI down/);
});

test('Provider uses admin search model, JSON mode and configured server key', async () => {
  let request;
  const { createGiftAI } = load('supabase/functions/gift-finder/ai.ts', {
    fetch: async (url, options) => {
      request = { url, ...options };
      return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"recommendations":[]}' } }] }) };
    },
  });
  const db = { from: () => ({ select: () => ({ in: async () => ({ data: [{ key: 'search_model', value: 'gpt-4o-mini' }] }) }) }) };
  const ai = await createGiftAI(db, key => key === 'OPENAI_API_KEY' ? 'test-key' : undefined);
  await ai(core.giftMessages(profile, [product('a')]));
  const body = JSON.parse(request.body);
  assert.equal(body.model, 'gpt-4o-mini');
  assert.equal(body.response_format.type, 'json_object');
  assert.ok(request.signal);
  assert.equal(request.headers.Authorization, 'Bearer test-key');
});

test('Catalog pagination is bounded and AI considers every retrieved eligible product', async () => {
  const rows = Array.from({ length: 300 }, (_, i) => product(String(i)));
  const db = database(rows);
  const seen = new Set();
  await service.findGifts(db, profile, async () => async messages => {
    const ids = JSON.parse(messages[1].content).catalog.map(p => p.id);
    ids.forEach(id => seen.add(id));
    return { recommendations: [] };
  });
  assert.equal(db.reads, 3);
  assert.equal(seen.size, 240);
});

for (const choice of [
  { finish_reason: 'length', message: { content: '{"recommendations":[]}' } },
  { finish_reason: 'stop', message: { refusal: 'Cannot comply', content: null } },
  { finish_reason: 'stop', message: { content: 'not json' } },
]) {
  test('Reject incomplete/refused/malformed model response: ' + JSON.stringify(choice), async () => {
    const { createGiftAI } = load('supabase/functions/gift-finder/ai.ts', {
      fetch: async () => ({ ok: true, json: async () => ({ choices: [choice] }) }),
    });
    const db = { from: () => ({ select: () => ({ in: async () => ({ data: [] }) }) }) };
    const ai = await createGiftAI(db, () => 'test-key');
    await assert.rejects(ai(core.giftMessages(profile, [product('a')])));
  });
}
