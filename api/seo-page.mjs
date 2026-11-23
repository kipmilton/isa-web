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
  '/auth': {
    title: 'Sign In or Sign Up | MyPlug Kenya',
    description: 'Sign in or create your free MyPlug account to shop through chat, track deliveries live, claim shopping vouchers, and order with same-day delivery in Kenya.',
    heading: 'Sign In or Create Your MyPlug Account',
  },
  '/signup': {
    title: 'Create an Account | Sign Up on MyPlug Kenya',
    description: 'Join MyPlug Kenya today to shop through chat, get personalized gift & shopping ideas, and enjoy fast same-day delivery across Nairobi & nationwide.',
    heading: 'Sign Up for MyPlug Kenya',
  },
  '/chat': {
    title: 'Shop Through Chat — Ask MyPlug | MyPlug Kenya',
    description: 'Tell Ask MyPlug what you need in chat to get instant product matches, gift ideas, and shopping ideas from verified Kenyan vendors with same-day delivery.',
    heading: 'Shop Through Chat with Ask MyPlug',
  },
  '/gift': {
    title: 'Gift Someone in Kenya — Same-Day Gift Delivery | MyPlug',
    description: 'Send thoughtful gifts, surprises, electronics, fashion, and gift sets to loved ones across Kenya. Get curated gift ideas through chat with same-day delivery.',
    heading: 'Send Gifts Online Across Kenya',
  },
  '/vendors': {
    title: 'Join as a Vendor — Sell on MyPlug Kenya',
    description: 'Grow your business on MyPlug Kenya. Reach shoppers through chat, upload your catalog in minutes, and enjoy automated M-Pesa payouts and reliable delivery.',
    heading: 'Become a Verified Vendor on MyPlug Kenya',
  },
  '/shop': {
    title: 'Browse Products & Deals in Kenya | MyPlug Shop',
    description: 'Shop electronics, iPhones, fashion, swimwear, beauty, home essentials, and gifts from verified Kenyan vendors. Pay securely with M-Pesa for same-day delivery.',
    heading: 'Browse Products on MyPlug Kenya',
  },
  '/promo/launch': {
    title: 'MyPlug Promo Codes & Shopping Vouchers | 5% Off Orders in Kenya',
    description: 'Claim your MyPlug promo code (MYPLUG5) and shopping vouchers for instant discounts on electronics, fashion, gifts, and more with same-day delivery in Kenya.',
    heading: 'MyPlug Promo Codes & Shopping Vouchers',
  },
  '/promo/ticket': {
    title: 'MyPlug Special Promo Voucher | Save on Your Order in Kenya',
    description: 'Unlock your exclusive MyPlug shopping voucher and promo code for instant savings on electronics, fashion, gifts, and home essentials across Kenya.',
    heading: 'Claim Your MyPlug Shopping Voucher',
  },
  '/help-center': {
    title: 'Help Center & FAQs | MyPlug Kenya',
    description: 'Find answers about MyPlug orders, M-Pesa payments, same-day delivery in Nairobi, nationwide courier shipping, returns, and vendor onboarding.',
    heading: 'MyPlug Help Center & FAQs',
  },
};

let template;

function injectRouteSeo(html, path, seo) {
  const canonicalUrl = `${SITE}${path}`;
  const tags = {
    title: seo.title,
    description: seo.description,
    'og:title': seo.title,
    'og:description': seo.description,
    'og:url': canonicalUrl,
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
  html = html.replace(
    /<h1[^>]*>[\s\S]*?<\/h1>/i,
    `<h1 style="font-size:2.5rem;font-weight:700;color:#111;margin-bottom:16px">${escapeHtml(seo.heading)}</h1>`
  );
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
  }

  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600');
  res.statusCode = 200;
  return res.end(req.method === 'HEAD' ? undefined : html);
}
