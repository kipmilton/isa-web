const SITE = 'https://www.myplug.co.ke';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const text = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function productIdFromRequest(url) {
  const path = new URL(url, SITE).pathname;
  const legacy = path.match(/^\/product\/([0-9a-f-]{36})\/?$/i)?.[1];
  const slug = path.startsWith('/products/') ? path.match(/--([0-9a-f-]{36})\/?$/i)?.[1] : undefined;
  const id = legacy || slug;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '') ? id : undefined;
}

export function injectProductPreview(html, product, path) {
  const title = `${text(product.name)} | MyPlug`;
  const price = Number.isFinite(Number(product.price)) ? `${product.currency || 'KES'} ${Number(product.price).toLocaleString('en-KE')}` : '';
  const description = [price, text(product.description).slice(0, 300), 'Shop on MyPlug.'].filter(Boolean).join(' · ');
  const candidate = product.main_image || product.images?.find(value => typeof value === 'string') || '/myplug-share-banner.png';
  let image;
  try {
    image = /^(?:\/?)(?:product-images|myplug-uploads|lovable-uploads)\//.test(candidate)
      ? `https://cwaeldxeuqxzcohnflun.supabase.co/storage/v1/object/public/${candidate.replace(/^\//, '')}`
      : new URL(candidate, `${SITE}/`).href;
    if (!image.startsWith('https://')) image = `${SITE}/myplug-share-banner.png`;
  } catch { image = `${SITE}/myplug-share-banner.png`; }
  const url = new URL(path, SITE); url.search = ''; url.hash = '';
  const tags = {
    description,
    'og:title': title, 'og:description': description, 'og:image': image, 'og:image:alt': text(product.name),
    'og:url': url.href, 'og:type': 'product', 'og:site_name': 'MyPlug',
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': image, 'twitter:image:alt': text(product.name), 'twitter:url': url.href,
    'product:price:amount': product.price, 'product:price:currency': product.currency || 'KES',
  };
  // Remove generic tags so crawlers see exactly one product value per property.
  html = html.replace(/<meta\b[^>]*(?:name|property)=["']([^"']+)["'][^>]*>/gi, (tag, name) =>
    Object.hasOwn(tags, name) || name === 'og:image:width' || name === 'og:image:height' ? '' : tag);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '');
  const meta = Object.entries(tags).map(([name, value]) => `<meta ${name.startsWith('og:') || name.startsWith('product:') ? 'property' : 'name'}="${name}" content="${escapeHtml(value)}" />`).join('\n');
  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: text(product.name),
    description: text(product.description).slice(0, 500) || `Buy ${text(product.name)} on MyPlug Kenya with fast same-day delivery.`,
    image: [image],
    url: url.href,
    offers: {
      '@type': 'Offer',
      url: url.href,
      priceCurrency: product.currency || 'KES',
      price: Number.isFinite(Number(product.price)) ? Number(product.price) : 0,
      availability: 'https://schema.org/InStock',
      seller: { '@type': 'Organization', name: 'MyPlug Kenya', url: SITE },
    },
  };
  const safeLdJson = JSON.stringify(productLd).replace(/</g, '\\u003c');
  return html.replace('</head>', `${meta}\n<link rel="canonical" href="${escapeHtml(url.href)}" />\n<script type="application/ld+json">${safeLdJson}</script>\n</head>`);
}

export function createProductPageHandler({ readTemplate, fetchProduct }) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
      res.setHeader('Allow', 'GET, HEAD'); res.statusCode = 405; return res.end();
    }
    let html;
    try { html = await readTemplate(); }
    catch { res.statusCode = 503; return res.end('The shop is temporarily unavailable. Please try again.'); }
    const incoming = new URL(req.url, SITE);
    const requestedPath = req.query?.productPath || incoming.searchParams.get('productPath') || incoming.pathname;
    const path = typeof requestedPath === 'string' && requestedPath.startsWith('/') && !requestedPath.startsWith('//') ? requestedPath : '/';
    const id = productIdFromRequest(path);
    if (!id) { res.statusCode = 404; return res.end(req.method === 'HEAD' ? undefined : html); }
    try {
      const product = await fetchProduct(id);
      if (!product || product.status !== 'approved' || product.is_active === false || product.banned === true) {
        res.statusCode = 404; return res.end(req.method === 'HEAD' ? undefined : html);
      }
      html = injectProductPreview(html, product, path);
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    } catch {
      // Preserve the storefront on transient metadata failures; never cache generic previews.
      res.statusCode = 200;
    }
    return res.end(req.method === 'HEAD' ? undefined : html);
  };
}
