import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createProductPageHandler } from '../server/productPreview.mjs';
import { SUPABASE_URL, SUPABASE_PUBLIC_KEY } from '../server/publicSupabaseConfig.mjs';

let template;
export default createProductPageHandler({
  readTemplate: async () => {
    if (!template) template = await readFile(join(process.cwd(), 'dist', 'index.html'), 'utf8');
    return template;
  },
  fetchProduct: async id => {
    // Use only the public key: product visibility remains subject to Supabase RLS.
    const url = new URL('/rest/v1/products', SUPABASE_URL);
    url.searchParams.set('id', `eq.${id}`);
    url.searchParams.set('select', 'id,name,description,price,currency,main_image,images,status,is_active,banned');
    url.searchParams.set('status', 'eq.approved');
    url.searchParams.set('limit', '1');
    const response = await fetch(url, { headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}` }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Product preview unavailable');
    return (await response.json())[0];
  },
});
