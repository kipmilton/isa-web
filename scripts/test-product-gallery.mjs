import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const compile = source => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {} };
vm.runInNewContext(compile(readFileSync(new URL('../src/utils/productGallery.ts', import.meta.url), 'utf8')), context);
const resolve = context.exports.resolveProductGallery;
const product = { id: 'imported', main_image: 'main-copy.jpg', images: ['one.jpg', 'two.jpg', 'three.jpg', 'four.jpg'] };
const urls = images => Array.from(images, image => image.image_url);

test('imported gallery remains four images with no image rows or a partial image table', () => {
  for (const rows of [[], [{ image_url: 'one.jpg', display_order: 0 }]]) {
    const gallery = resolve(product, rows);
    assert.deepEqual(urls(gallery), product.images);
    assert.equal(gallery[0].is_main_image, true);
    assert.equal(gallery[3].display_order, 3);
  }
});

test('does not duplicate migrated photos with separate main/table URLs', () => {
  assert.deepEqual(urls(resolve(product, product.images.map((url, index) => ({ image_url: `copy-${url}`, display_order: index })))), product.images);
});

test('legacy gallery preserves row order, IDs and captions when rows are fuller', () => {
  const gallery = resolve({ id: 'legacy', images: ['one.jpg'] }, [
    { id: 'second', image_url: 'two.jpg', display_order: 1, image_description: 'Side view' },
    { id: 'first', image_url: 'one.jpg', display_order: 0 },
  ]);
  assert.deepEqual(urls(gallery), ['one.jpg', 'two.jpg']);
  assert.equal(gallery[1].id, 'second');
  assert.equal(gallery[1].image_description, 'Side view');
});

test('handles duplicate/invalid URLs and main-image-only products', () => {
  assert.deepEqual(urls(resolve({ id: 'p', images: [' one.jpg ', null, '', 'one.jpg'] })), ['one.jpg']);
  assert.deepEqual(urls(resolve({ id: 'p', main_image: 'main.jpg' })), ['main.jpg']);
  assert.equal(resolve({ id: 'p' }).length, 0);
});

// Optionally test the actual app service against both database result shapes.
if (process.argv[2]) {
  const serviceSource = readFileSync(join(process.argv[2], 'src/services/productService.ts'), 'utf8')
    .replace(/^import .*;\r?\n/gm, '')
    .replaceAll('import.meta.env', '({})');
  test('app gallery service reads products.images even when image rows are missing or denied', async () => {
    for (const rowError of [null, { message: 'denied' }]) {
      const queries = [];
      const serviceContext = { exports: {}, resolveProductGallery: resolve, supabase: {
        from(table) {
          queries.push(table);
          const query = {
            select: () => query, eq: () => query,
            order: async () => ({ data: [], error: rowError }),
            maybeSingle: async () => ({ data: product, error: null }),
          };
          return query;
        },
      } };
      vm.runInNewContext(compile(serviceSource), serviceContext);
      const result = await serviceContext.exports.ProductService.getProductImages(product.id);
      assert.equal(result.error, null);
      assert.deepEqual(urls(result.data), product.images);
      assert.deepEqual(queries, ['product_images', 'products']);
    }
  });
}
