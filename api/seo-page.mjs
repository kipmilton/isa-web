import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const SITE = 'https://www.myplug.co.ke';

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);

const ROUTE_SEO = {
  '/signin': {
    title: 'Sign In | MyPlug Kenya',
    description: 'Sign in or create your MyPlug account to shop through chat, track deliveries live, and order with same-day delivery in Kenya.',
    heading: 'Sign In to MyPlug',
  },
  '/auth': {
    title: 'Sign In | MyPlug Kenya',
    description: 'Sign in or create your MyPlug account to shop through chat, track deliveries live, and order with same-day delivery in Kenya.',
    heading: 'Sign In to MyPlug',
    canonicalPath: '/signin',
  },
  '/signup': {
    title: 'Create an Account | MyPlug Kenya',
    description: 'Join MyPlug Kenya to shop through chat, get personalized gift ideas, and enjoy fast same-day delivery across Nairobi & nationwide.',
    heading: 'Create Your MyPlug Account',
    canonicalPath: '/signin',
  },
  '/chat': {
    title: 'Shop Through Chat | MyPlug Kenya',
    description: 'Tell Ask MyPlug what you need in chat to get instant product matches, gift ideas, and shopping recommendations from verified Kenyan vendors.',
    heading: 'Shop Through Chat with Ask MyPlug',
  },
  '/gift': {
    title: 'Gift Someone | MyPlug Kenya',
    description: 'Send thoughtful gifts, surprises, electronics, fashion, and gift sets to loved ones anywhere in Kenya with same-day delivery.',
    heading: 'Gift Someone Across Kenya',
  },
  '/vendors': {
    title: 'Sell on MyPlug — For Vendors | MyPlug Kenya',
    description: 'Grow your brand on MyPlug Kenya. Reach high-intent shoppers buying through chat, gifting, and direct browse with reliable payouts.',
    heading: 'Grow Your Brand on MyPlug',
  },
  '/vendor-signup': {
    title: 'Vendor Registration | Sell on MyPlug Kenya',
    description: 'Create your MyPlug vendor account to list products, manage inventory, and start selling to shoppers across Kenya.',
    heading: 'Create Your MyPlug Vendor Account',
  },
  '/shop': {
    title: 'Browse Shop & Products | MyPlug Kenya',
    description: 'Browse electronics, fashion, swimwear, beauty, home essentials, and gifts from verified Kenyan vendors with M-Pesa checkout and same-day delivery.',
    heading: 'Browse Products on MyPlug',
  },
  '/promo/launch': {
    title: 'MyPlug Promo Codes & Shopping Vouchers | MyPlug Kenya',
    description: 'Claim your MyPlug promo code (MYPLUG5) and shopping vouchers for instant discounts on electronics, fashion, gifts, and more in Kenya.',
    heading: 'MyPlug Promo Codes & Vouchers',
  },
  '/promo/ticket': {
    title: 'MyPlug Special Promo Voucher | MyPlug Kenya',
    description: 'Unlock your exclusive MyPlug shopping voucher for instant savings on electronics, fashion, gifts, and home essentials across Kenya.',
    heading: 'Claim Your MyPlug Shopping Voucher',
  },
  '/help-center': {
    title: 'Help Center & FAQs | MyPlug Kenya',
    description: 'Find answers about MyPlug orders, M-Pesa payments, same-day Nairobi delivery, nationwide shipping, returns, and vendor onboarding.',
    heading: 'MyPlug Help Center & FAQs',
  },
  '/terms': {
    title: 'Terms of Service | MyPlug Kenya',
    description: 'Read the official Terms of Service and user agreement for the MyPlug Kenya marketplace.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | MyPlug Kenya',
    description: 'Read how MyPlug Technologies Limited handles account, order, and marketplace data.',
  },
  '/app-support': {
    title: 'MyPlug App Support | MyPlug Kenya',
    description: 'Get help with your MyPlug account, orders, payments, deliveries, and account deletion.',
  },
  '/my-orders': {
    title: 'My Orders | MyPlug Kenya',
    description: 'View your MyPlug orders and delivery updates.',
    robots: 'noindex, nofollow',
  },
};

let template;

function injectRouteSeo(html, path, seo) {
  const canonicalPath = seo.canonicalPath || path;
  const canonicalUrl = `${SITE}${canonicalPath}`;
  const tags = {
    title: seo.title,
    description: seo.description,
    'og:title': seo.title,
    'og:description': seo.description,
    'og:url': canonicalUrl,
    robots: seo.robots || 'index, follow, max-image-preview:large',
    'twitter:title': seo.title,
    'twitter:description': seo.description,
    'twitter:url': canonicalUrl,
  };

  html = html.replace(/<meta\b[^>]*(?:name|property)=["']([^"']+)["'][^>]*>/gi, (tag, name) =>
    Object.hasOwn(tags, name) ? '' : tag
  );
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '');

  const meta = Object.entries(tags)
    .map(([name, value]) => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escapeHtml(value)}" />`)
    .join('\n');

  html = html.replace('</head>', `${meta}\n<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n</head>`);
  return html;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    return res.end();
  }

  let html;
  try {
    if (!template) template = await readFile(join(process.cwd(), 'dist', 'index.html'), 'utf8');
    html = template;
  } catch {
    res.statusCode = 503;
    return res.end('Temporarily unavailable');
  }

  const incoming = new URL(req.url, SITE);
  const rawPath = req.query?.routePath || incoming.searchParams.get('routePath') || incoming.pathname;
  const normalized = String(rawPath || '/').replace(/\/+$/, '') || '/';
  const seo = ROUTE_SEO[normalized];

  if (seo) {
    html = injectRouteSeo(html, normalized, seo);
  } else {
    // Unmapped SPA routes must not inherit the homepage canonical or be indexed as duplicates.
    html = html
      .replace(/<meta\b[^>]*name=["']robots["'][^>]*>/gi, '')
      .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '')
      .replace('</head>', '<meta name="robots" content="noindex, follow" />\n</head>');
  }

  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600');
  res.statusCode = 200;
  return res.end(req.method === 'HEAD' ? undefined : html);
}
