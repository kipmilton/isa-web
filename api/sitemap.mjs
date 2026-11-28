import { SUPABASE_URL, SUPABASE_PUBLIC_KEY } from '../server/publicSupabaseConfig.mjs';

const SITE = 'https://www.myplug.co.ke';

function slugify(value) {
  return String(value || 'product')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'product';
}

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[ch]);
}

function formatDate(value) {
  try {
    const d = value ? new Date(value) : new Date();
    if (!Number.isFinite(d.getTime())) return new Date().toISOString().slice(0, 10);
    return d.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/chat', changefreq: 'daily', priority: '0.95' },
  { path: '/shop', changefreq: 'daily', priority: '0.95' },
  { path: '/gift', changefreq: 'weekly', priority: '0.95' },
  { path: '/vendors', changefreq: 'weekly', priority: '0.95' },
  { path: '/help-center', changefreq: 'monthly', priority: '0.85' },
  { path: '/signin', changefreq: 'monthly', priority: '0.85' },
  { path: '/vendor-signup', changefreq: 'monthly', priority: '0.8' },
  { path: '/promo/launch', changefreq: 'daily', priority: '0.8' },
  { path: '/shop?category=Electronics', changefreq: 'daily', priority: '0.75' },
  { path: '/shop?category=Fashion', changefreq: 'daily', priority: '0.75' },
  { path: '/shop?category=Swimwear', changefreq: 'daily', priority: '0.75' },
  { path: '/shop?category=Beauty%20%26%20Personal%20Care', changefreq: 'daily', priority: '0.75' },
  { path: '/shop?category=Home%20%26%20Living', changefreq: 'daily', priority: '0.75' },
  { path: '/shop?category=Baby%20%26%20Kids', changefreq: 'daily', priority: '0.75' },
];

async function fetchApprovedProducts() {
  const products = [];
  const PAGE_SIZE = 1000;
  const MAX_PAGES = 5;

  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL('/rest/v1/products', SUPABASE_URL);
    url.searchParams.set('select', 'id,name,updated_at,created_at');
    url.searchParams.set('status', 'eq.approved');
    url.searchParams.set('is_active', 'eq.true');
    url.searchParams.set('banned', 'not.is.true');
    url.searchParams.set('order', 'updated_at.desc');
    url.searchParams.set('limit', String(PAGE_SIZE));
    url.searchParams.set('offset', String(page * PAGE_SIZE));

    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_PUBLIC_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) break;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) break;
    products.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }

  return products;
}

export default async function handler(req, res) {
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    return res.end();
  }

  const today = new Date().toISOString().slice(0, 10);
  let products = [];
  try {
    products = await fetchApprovedProducts();
  } catch (err) {
    console.warn('Sitemap product fetch failed, serving static routes:', err?.message || err);
  }

  const entries = [
    ...STATIC_ROUTES.map((route) =>
      `  <url>\n    <loc>${escapeXml(`${SITE}${route.path}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority}</priority>\n  </url>`
    ),
    ...products.map((product) => {
      const slug = slugify(product.name);
      const loc = `${SITE}/products/${slug}--${product.id}`;
      const lastmod = formatDate(product.updated_at || product.created_at);
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.65</priority>\n  </url>`;
    }),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
  ].join('\n');

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.statusCode = 200;
  return res.end(req.method === 'HEAD' ? undefined : xml);
}
