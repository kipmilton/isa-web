import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the actual TypeScript modules with isolated Supabase and UI adapters.
function load(file, modules = {}) {
  const source = fs.readFileSync(file, 'utf8').replaceAll('import.meta.env', '({})');
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  assert.equal(diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  vm.runInNewContext(outputText, {
    exports, console: { ...console, error() {} }, Date, URL,
    require(name) {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      return modules[name] || new Proxy({}, { get: (_, key) => String(key) });
    },
  });
  return exports;
}

const conditions = load('src/utils/productCondition.tsx');
test('non-electronics never display condition, including legacy specifications', () => {
  for (const category of ['Fashion', 'Home & Living', 'Beauty & Personal Care', '', null]) {
    for (const condition of ['brand_new', 'refurbished', undefined]) {
      assert.equal(conditions.getProductConditionInfo({ category, condition, specifications: { condition: 'brand_new' } }), null);
    }
  }
  assert.equal(conditions.getProductConditionInfo({ category: 'Electronics', main_category: 'Fashion', condition: 'brand_new' }), null);
});
test('electronics retain explicit condition and legacy brand-new default', () => {
  assert.equal(conditions.getProductConditionInfo({ category: 'Electronics' }).value, 'brand_new');
  assert.equal(conditions.getProductConditionInfo({ category: 'Electronics', condition: 'refurbished' }).value, 'refurbished');
  assert.equal(conditions.getProductConditionInfo({ category: 'Accessories', main_category: 'Electronics', specifications: { condition: 'refurbished' } }).value, 'refurbished');
});
test('explicit category wins over electronics keywords in a product name', () => {
  const { detectMainCategory } = load('src/utils/categoryDetection.ts');
  assert.equal(detectMainCategory('Fashion', 'Accessories', 'Watch').mainCategory, 'Fashion');
  assert.equal(detectMainCategory('Home & Living', '', 'Storage organizer').mainCategory, 'Home & Living');
});

function find(node, predicate) {
  if (Array.isArray(node)) return node.flatMap(child => find(child, predicate));
  if (!node || typeof node !== 'object') return [];
  return [...(predicate(node) ? [node] : []), ...find(node.props?.children, predicate)];
}

function application({ uploadError = false, saveError = false, agreementError = false } = {}) {
  const form = {
    accountType: 'corporate', businessName: 'Test Business', brandName: 'Test Brand',
    email: 'vendor@example.test', phone: '0700000000', businessType: 'fashion',
    description: 'Clothing', websiteUrl: 'https://example.test', heardAboutUs: 'other', otherHeardAboutUs: 'Market',
    location: { county: 'Nairobi', constituency: '', ward: '' }, logo: null,
    documents: { idCard: { name: 'id.pdf' }, businessCert: { name: 'cert.pdf' }, pinCert: { name: 'pin.pdf' }, bankName: 'Bank', accountNumber: '001234', accountHolderName: 'Test Business' },
    supportRequest: { phone: '', message: '' },
  };
  const writes = [];
  let completed = 0;
  let hook = 0;
  const supabase = {
    storage: { from: () => ({ upload: async () => ({ error: uploadError ? new Error('Upload failed') : null }), getPublicUrl: key => ({ data: { publicUrl: `https://example.test/${key}` } }) }) },
    from: table => ({
      update: data => { writes.push({ table, data }); return { eq: () => ({ select: () => ({ single: async () => ({ data: { id: 'vendor' }, error: null }) }) }) }; },
      upsert: async data => { writes.push({ table, data }); return { error: saveError ? new Error('Save failed') : null }; },
      delete: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }),
    }),
  };
  const { default: Form } = load('src/components/vendor/VendorApplicationForm.tsx', {
    react: {
      useState: initial => { const i = hook++; return [i === 0 ? true : initial === 1 ? 2 : initial?.accountType === '' ? form : initial, () => {}]; },
      useEffect() {}, useMemo: fn => fn(), useRef: value => ({ current: value }),
    },
    '@/integrations/supabase/client': { supabase },
    '@/hooks/use-toast': { useToast: () => ({ toast() {} }) },
    '@/contexts/ConfettiContext': { useConfetti: () => ({ triggerConfetti() {} }) },
    '@/utils/onboardingCache': { saveFormCache: async () => true, clearFormCache: async () => true, getCacheInfo: () => ({}) },
    '@/services/legalDocumentService': { needsAcceptance: async () => { if (agreementError) throw new Error('Unavailable'); return { required: false }; } },
  });
  const tree = Form({ userId: 'vendor', onComplete: () => completed++ });
  const agreement = find(tree, node => typeof node.props?.onSigned === 'function')[0];
  return { tree, writes, form, agreement, get completed() { return completed; } };
}

async function settle() { for (let i = 0; i < 30; i++) await Promise.resolve(); }
test('successful application preserves contact, referral, bank details and every uploaded document', async () => {
  const app = application();
  app.agreement.props.onSigned();
  await settle();
  assert.equal(app.completed, 1);
  const saved = app.writes.find(write => write.data.step_name === 'application_form').data;
  assert.equal(saved.is_completed, true);
  assert.equal(saved.step_data.otherHeardAboutUs, 'Market');
  assert.equal(saved.step_data.email, app.form.email);
  assert.equal(saved.step_data.documents.accountNumber, '001234');
  for (const field of ['idCard', 'businessCert', 'pinCert']) assert.match(saved.step_data.documents[field], /^https:/);
});
test('failed uploads cannot complete the application or discard its draft', async () => {
  const app = application({ uploadError: true });
  app.agreement.props.onSigned();
  await settle();
  assert.equal(app.completed, 0);
  assert.equal(app.writes.length, 0);
});
test('failed application save cannot advance to training', async () => {
  const app = application({ saveError: true });
  app.agreement.props.onSigned();
  await settle();
  assert.equal(app.completed, 0);
});
test('failed agreement lookup blocks submission', async () => {
  const app = application({ agreementError: true });
  const submit = find(app.tree, node => node.type === 'Button' && node.props?.onClick && node.props?.disabled === false)[0];
  assert.ok(submit);
  await submit.props.onClick();
  await settle();
  assert.equal(app.completed, 0);
  assert.equal(app.writes.length, 0);
});

test('training completion and skip stay on the page when saving fails', async () => {
  for (const fail of [true, false]) {
    const writes = [];
    let completed = 0;
    let hook = 0;
    const { default: Training } = load('src/components/vendor/VendorTraining.tsx', {
      react: {
        useState: value => {
          const i = hook++;
          return [i === 0 ? [{ id: 'module', title: 'Training', description: '', module_order: 1, is_active: true }] : i === 1 ? [{ module_id: 'module', is_completed: true }] : i === 3 ? false : value, () => {}];
        }, useEffect() {},
      },
      '@/hooks/use-toast': { useToast: () => ({ toast() {} }) },
      '@/contexts/ConfettiContext': { useConfetti: () => ({ triggerConfetti() {} }) },
      '@/integrations/supabase/client': { supabase: { from: () => ({ upsert: async (data, options) => {
        writes.push({ data, options });
        return { error: fail ? new Error('Save failed') : null };
      } }) } },
    });
    const tree = Training({ userId: 'vendor', onComplete: () => completed++ });
    const actions = find(tree, node => node.type === 'Button' && node.props?.onClick?.constructor.name === 'AsyncFunction');
    for (const action of actions) await action.props.onClick();
    assert.ok(writes.some(write => write.data.step_name === 'training_skipped'));
    assert.ok(writes.some(write => write.data.step_name === 'training_completed'));
    for (const write of writes) assert.equal(write.options.onConflict, 'user_id,step_name');
    assert.equal(completed, fail ? 0 : writes.length);
  }
});

test('product saves clear non-electronic condition instead of copying it to specifications', async () => {
  let payload;
  const { ProductService } = load('src/services/productService.ts', {
    '@/utils/productCondition': conditions,
    '@/integrations/supabase/client': { supabase: { from: () => ({ insert: rows => {
      payload = rows[0];
      return { select: async () => ({ data: rows, error: null }) };
    } }) } },
  });
  await ProductService.createProduct({ category: 'Fashion', condition: 'brand_new', specifications: { material: 'cotton' } });
  assert.equal(payload.condition, null);
  assert.equal(payload.specifications.condition, null);
  assert.equal(payload.specifications.material, 'cotton');
});

test('CSV imports assign condition only to electronics', () => {
  const { ProductImportService } = load('src/services/productImportService.ts', {
    '@/utils/productCondition': conditions,
    '@/utils/categoryDetection': load('src/utils/categoryDetection.ts'),
  });
  const fashion = ProductImportService.buildInsertRow('vendor', 'session', 'csv', {
    name: 'Fashion watch', category: 'Fashion', condition: 'brand_new', price: 1000,
  });
  assert.equal(fashion.category, 'Fashion');
  assert.equal(fashion.condition, null);
  const electronics = ProductImportService.buildInsertRow('vendor', 'session', 'csv', {
    name: 'Laptop', category: 'Electronics', condition: 'refurbished', price: 1000,
  });
  assert.equal(electronics.condition, 'refurbished');
});
