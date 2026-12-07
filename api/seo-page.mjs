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
    description:
      'Sign in or create your MyPlug account to shop through chat, track deliveries live, save favorites, and order with same-day delivery in Kenya.',
    heading: 'Sign In to MyPlug Kenya',
    eyebrow: 'Customer & Seller Account',
    highlights: [
      'Access your saved shopping chats, wishlists, and active orders',
      'Track deliveries live across Nairobi and all 47 Kenyan counties',
      'Checkout faster with saved M-Pesa and delivery details',
    ],
  },
  '/auth': {
    title: 'Sign In | MyPlug Kenya',
    description:
      'Sign in or create your MyPlug account to shop through chat, track deliveries live, and order with same-day delivery in Kenya.',
    heading: 'Sign In to MyPlug Kenya',
    eyebrow: 'Account Access',
    canonicalPath: '/signin',
    highlights: [
      'Sign in with email or continue with Google or Apple',
      'Manage your MyPlug orders, returns, and delivery addresses',
    ],
  },
  '/signup': {
    title: 'Create an Account | MyPlug Kenya',
    description:
      'Join MyPlug Kenya to shop through chat, get personalized gift ideas, and enjoy fast same-day delivery across Nairobi & nationwide.',
    heading: 'Create Your MyPlug Account',
    eyebrow: 'Join MyPlug Kenya',
    canonicalPath: '/signin',
    highlights: [
      'Create a free customer account in seconds',
      'Discover verified Kenyan stores through chat and gifting',
    ],
  },
  '/chat': {
    title: 'Shop Through Chat — Ask MyPlug | MyPlug Kenya',
    description:
      'Tell Ask MyPlug what you need in chat to get instant product matches, gift ideas, and shopping recommendations from verified Kenyan vendors.',
    heading: 'Shop Through Chat with Ask MyPlug',
    eyebrow: 'Conversational Shopping Assistant',
    highlights: [
      'Describe what you want, your style, and your budget in plain language',
      'Compare verified Kenyan products, prices, and delivery options inside chat',
      'Order directly with M-Pesa, card, or cash on delivery with same-day Nairobi shipping',
    ],
  },
  '/gift': {
    title: 'Gift Someone in Kenya — Same-Day Gift Delivery | MyPlug',
    description:
      'Send thoughtful gifts, surprises, electronics, fashion, and gift sets to loved ones anywhere in Kenya with same-day delivery.',
    heading: 'Gift Someone Across Kenya',
    eyebrow: 'Curated Kenyan Gifting',
    highlights: [
      'Pick gifts for birthdays, anniversaries, graduations, and corporate appreciation',
      'Add personalized gift notes and schedule doorstep delivery across Kenya',
      'Shop curated hampers, fragrances, fashion, tech, and home surprises',
    ],
  },
  '/vendors': {
    title: 'Sell on MyPlug — For Vendors | MyPlug Kenya',
    description:
      'Grow your brand on MyPlug Kenya. Put your products in front of high-intent shoppers buying through chat, gifting, and direct browse.',
    heading: 'Grow Your Brand on MyPlug',
    eyebrow: 'Vendor Onboarding — Now Open',
    highlights: [
      'Reach high-intent Kenyan shoppers through chat discovery, gifting, and browse',
      'Unlock founding vendor privileges and priority onboarding support',
      'Manage inventory, orders, and payouts from one simple seller storefront',
    ],
  },
  '/vendor-signup': {
    title: 'Vendor Registration | Sell on MyPlug Kenya',
    description:
      'Create your MyPlug vendor account to list products, manage inventory, and start selling to shoppers across Kenya.',
    heading: 'Create Your MyPlug Vendor Account',
    eyebrow: 'Seller Registration',
    highlights: [
      'Register your business with email and complete store onboarding in minutes',
      'Upload products individually or in bulk and reach buyers nationwide',
    ],
  },
  '/shop': {
    title: 'Browse Shop & Products in Kenya | MyPlug Shop',
    description:
      'Browse electronics, fashion, swimwear, beauty, home essentials, and gifts from verified Kenyan vendors with M-Pesa checkout and same-day delivery.',
    heading: 'Browse Products on MyPlug Shop',
    eyebrow: 'Verified Kenyan Marketplace',
    highlights: [
      'Explore Electronics, Fashion, Swimwear, Beauty & Personal Care, Home & Living, and Baby & Kids',
      'Compare prices from verified local Kenyan brands and trusted sellers',
      'Pay securely with M-Pesa or card for same-day Nairobi and nationwide courier delivery',
    ],
  },
  '/promo/launch': {
    title: 'MyPlug Promo Codes & Shopping Vouchers | MyPlug Kenya',
    description:
      'Claim your MyPlug promo code (MYPLUG5) and shopping vouchers for instant discounts on electronics, fashion, gifts, and more in Kenya.',
    heading: 'MyPlug Promo Codes & Shopping Vouchers',
    eyebrow: 'Exclusive Launch Offer',
    highlights: [
      'Save 5% on your order with launch promo code MYPLUG5',
      'Redeem across electronics, fashion, beauty, gifting, and home essentials',
    ],
  },
  '/promo/ticket': {
    title: 'MyPlug Special Promo Voucher | MyPlug Kenya',
    description:
      'Unlock your exclusive MyPlug shopping voucher for instant savings on electronics, fashion, gifts, and home essentials across Kenya.',
    heading: 'Claim Your MyPlug Shopping Voucher',
    eyebrow: 'Special Offer',
    highlights: [
      'Apply your MyPlug voucher at checkout for instant savings',
      'Valid across verified Kenyan vendors on MyPlug',
    ],
  },
  '/help-center': {
    title: 'Help Center & FAQs | MyPlug Kenya',
    description:
      'Find answers about MyPlug orders, M-Pesa payments, same-day Nairobi delivery, nationwide shipping, returns, and vendor onboarding.',
    heading: 'MyPlug Help Center & FAQs',
    eyebrow: 'Customer & Vendor Support',
    highlights: [
      'Delivery timelines for Nairobi same-day riders and nationwide couriers',
      'M-Pesa, card payments, order tracking, and return/refund policies',
      'Direct support via support@myplug.co.ke or +254 782 009417',
    ],
  },
};

let template;

function buildRouteStructuredData(canonicalUrl, seo) {
  const webPage = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: seo.title,
    description: seo.description,
    url: canonicalUrl,
    isPartOf: {
      '@type': 'WebSite',
      name: 'MyPlug',
      url: SITE,
    },
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${SITE}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: seo.heading,
        item: canonicalUrl,
      },
    ],
  };

  return [
    `<script type="application/ld+json">${JSON.stringify(webPage)}</script>`,
    `<script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`,
  ].join('\n');
}

function buildRouteBodyShell(seo) {
  const items = (seo.highlights || [])
    .map((line) => `<li style="margin:6px 0">${escapeHtml(line)}</li>`)
    .join('');

  return `<div id="root">
  <header style="border-bottom:1px solid #f1f5f9;background:#fff">
    <nav aria-label="Main navigation" style="max-width:1200px;margin:0 auto;padding:16px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;font-family:'Plus Jakarta Sans',system-ui,sans-serif">
      <a href="/" style="font-size:1.25rem;font-weight:800;color:#111827;text-decoration:none">MyPlug</a>
      <ul style="list-style:none;padding:0;margin:0;display:flex;gap:20px;flex-wrap:wrap;font-size:14px">
        <li><a href="/chat" style="color:#24324a;font-weight:600;text-decoration:none">Shop Through Chat</a></li>
        <li><a href="/shop" style="color:#24324a;font-weight:600;text-decoration:none">Browse Shop</a></li>
        <li><a href="/gift" style="color:#24324a;font-weight:600;text-decoration:none">Gift Someone</a></li>
        <li><a href="/vendors" style="color:#24324a;font-weight:600;text-decoration:none">For Vendors</a></li>
        <li><a href="/help-center" style="color:#24324a;font-weight:600;text-decoration:none">Help Center</a></li>
        <li><a href="/signin" style="color:#ea580c;font-weight:700;text-decoration:none">Sign In</a></li>
      </ul>
    </nav>
  </header>
  <main style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#141b2d">
    <p style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#ea580c;margin:0 0 10px">${escapeHtml(seo.eyebrow || 'MyPlug Kenya')}</p>
    <h1 style="font-size:2.25rem;line-height:1.15;font-weight:800;margin:0 0 16px;color:#111827">${escapeHtml(seo.heading)}</h1>
    <p style="font-size:1.0625rem;line-height:1.65;color:#4b5563;max-width:680px;margin:0 0 24px">${escapeHtml(seo.description)}</p>
    ${items ? `<ul style="padding-left:20px;margin:0 0 28px;color:#374151;line-height:1.7">${items}</ul>` : ''}
    <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:14px">
      <a href="/" style="color:#ea580c;font-weight:600;text-decoration:none">MyPlug Home</a>
      <a href="/shop" style="color:#374151;text-decoration:none">Browse Products</a>
      <a href="/chat" style="color:#374151;text-decoration:none">Ask MyPlug Chat</a>
      <a href="/gift" style="color:#374151;text-decoration:none">Send a Gift</a>
      <a href="/vendors" style="color:#374151;text-decoration:none">Sell on MyPlug</a>
    </div>
  </main>
</div>`;
}

function injectRouteSeo(html, path, seo) {
  const canonicalPath = seo.canonicalPath || path;
  const canonicalUrl = `${SITE}${canonicalPath}`;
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

  // Strip homepage-only JSON-LD blocks (Organization, WebSite, FAQPage, SiteNavigationElement)
  // so Google does not mistake subpages for duplicates of the homepage.
  html = html.replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

  const meta = Object.entries(tags)
    .map(([name, value]) => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escapeHtml(value)}" />`)
    .join('\n');

  const routeSchemas = buildRouteStructuredData(canonicalUrl, seo);

  html = html.replace(
    '</head>',
    `${meta}\n<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n${routeSchemas}\n</head>`
  );

  // Inject unique, route-specific semantic HTML inside <div id="root">...</div>
  // Skip the pre-hydration shell on promo landing routes so visitors don't see a flash of unstyled SEO copy.
  if (!path.startsWith('/promo/')) {
    html = html.replace(/<div id="root"><\/div>/i, buildRouteBodyShell(seo));
  }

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
