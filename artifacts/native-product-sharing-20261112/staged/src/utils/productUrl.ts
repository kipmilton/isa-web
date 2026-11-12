interface ProductLink {
  id: string;
  name?: string;
  main_category?: string;
  category?: string;
  subcategory?: string;
  sub_subcategory?: string;
}

export const slugify = (value: string) => value.normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Keep the immutable ID so duplicate names and later category edits remain safe.
export function getProductPath(product: ProductLink): string {
  const categories = [...new Set([
    product.main_category, product.category, product.subcategory, product.sub_subcategory,
  ].filter(Boolean).map(value => slugify(value!)).filter(Boolean))];
  return `/products/${[...categories.length ? categories : ['all'], `${slugify(product.name || 'product') || 'product'}--${product.id}`].join('/')}`;
}

export function getProductIdFromPath(path: string): string | undefined {
  return path.split('/').pop()?.match(/--([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i)?.[1];
}
