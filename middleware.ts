// Vercel Edge Middleware to return dynamic server-rendered Open Graph HTML to social crawlers (WhatsApp, Facebook, Twitter, etc.)

const BOT_UA_REGEX = /whatsapp|facebookexternalhit|twitterbot|telegrambot|linkedinbot|discordbot|applebot|googlebot|bingbot|yandex|baiduspider|slurp|duckduckbot|skypeuripreview|slackbot|vkshare|w3c_validator/i;

const SUPABASE_URL = "https://cwaeldxeuqxzcohnflun.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3YWVsZHhldXF4emNvaG5mbHVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4NTQyNjYsImV4cCI6MjA2NjQzMDI2Nn0.Mq1BIhsvpT78f5TNqXaejRSnERehVfo9teJ_lk-UllY";

const BASE_URL = "https://www.myplug.co.ke";
const DEFAULT_IMAGE = "https://www.myplug.co.ke/myplug-share-banner.png";
const DEFAULT_TITLE = "MyPlug - Shop Through Chat Kenya | Do It Anyway";
const DEFAULT_DESCRIPTION = "Kenya's first Shop Through Chat marketplace. Browse products, chat with vendors, pay securely. Fast delivery in Nairobi & nationwide. 🛍️";

function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toAbsoluteImageUrl(img?: string | null): string {
  if (!img) return DEFAULT_IMAGE;
  const trimmed = img.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${BASE_URL}${trimmed}`;
  }
  // If it's a Supabase storage path without bucket or full URL
  if (trimmed.includes('/') && !trimmed.startsWith('data:')) {
    return `${SUPABASE_URL}/storage/v1/object/public/${trimmed}`;
  }
  return `${BASE_URL}/${trimmed}`;
}

function truncateText(text: string, maxLength: number = 150): string {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  return clean.substring(0, maxLength).trim() + '...';
}

function buildMetaHtml({
  title,
  description,
  image,
  url,
  type = 'website'
}: {
  title: string;
  description: string;
  image: string;
  url: string;
  type?: string;
}): string {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeImg = escapeHtml(image);
  const safeUrl = escapeHtml(url);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}">
  <link rel="canonical" href="${safeUrl}">

  <!-- Open Graph / Facebook / WhatsApp -->
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="MyPlug">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${safeImg}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${safeTitle}">
  <meta property="og:url" content="${safeUrl}">
  <meta property="og:locale" content="en_KE">

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@myplug_tech">
  <meta name="twitter:creator" content="@myplug_tech">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${safeImg}">
  <meta name="twitter:image:alt" content="${safeTitle}">
</head>
<body>
  <h1>${safeTitle}</h1>
  <p>${safeDesc}</p>
  <img src="${safeImg}" alt="${safeTitle}" style="max-width:100%;height:auto;" />
  <p><a href="${safeUrl}">View on MyPlug</a></p>
</body>
</html>`;
}

export default async function middleware(request: Request) {
  try {
    const url = new URL(request.url);
    const ua = request.headers.get('user-agent') || '';
    const accept = request.headers.get('accept') || '';
    const method = request.method || 'GET';

    // Only handle GET HTML requests from known social bots/crawlers
    const isBot = BOT_UA_REGEX.test(ua);
    const isHtml = accept.includes('text/html') || !accept;

    if (method !== 'GET' || !isBot || !isHtml) {
      return fetch(request);
    }

    const pathname = url.pathname;

    // 1. Handle Product detail page preview: /product/:id
    const productMatch = pathname.match(/^\/product\/([a-zA-Z0-9_-]+)/);
    if (productMatch) {
      const productId = productMatch[1];
      try {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/products?id=eq.${productId}&select=id,name,description,main_image,category,price,original_price,images`,
          {
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`,
              Accept: 'application/json',
            },
          }
        );

        if (res.ok) {
          const products = await res.json();
          if (Array.isArray(products) && products.length > 0) {
            const product = products[0];
            const title = `${product.name} | MyPlug`;
            const description = product.description
              ? truncateText(product.description, 150)
              : `Buy ${product.name} on MyPlug - Kenya's first Shop Through Chat marketplace!`;
            
            const rawImage = product.main_image || (Array.isArray(product.images) && product.images[0]) || null;
            const image = toAbsoluteImageUrl(rawImage);
            const canonicalUrl = `${BASE_URL}/product/${product.id}`;

            const html = buildMetaHtml({
              title,
              description,
              image,
              url: canonicalUrl,
              type: 'website'
            });

            return new Response(html, {
              status: 200,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
              },
            });
          }
        }
      } catch (err) {
        console.error('Error fetching product for preview:', err);
      }
    }

    // 2. Handle Shared content preview: /shared/:shareCode
    const sharedMatch = pathname.match(/^\/shared\/([a-zA-Z0-9_-]+)/);
    if (sharedMatch) {
      const shareCode = sharedMatch[1];
      try {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/shared_content?share_code=eq.${shareCode}&select=*`,
          {
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`,
              Accept: 'application/json',
            },
          }
        );

        if (res.ok) {
          const sharedList = await res.json();
          if (Array.isArray(sharedList) && sharedList.length > 0) {
            const shared = sharedList[0];
            let title = DEFAULT_TITLE;
            let description = DEFAULT_DESCRIPTION;
            let image = DEFAULT_IMAGE;

            if (shared.content_type === 'product' && shared.content_id) {
              const pRes = await fetch(
                `${SUPABASE_URL}/rest/v1/products?id=eq.${shared.content_id}&select=id,name,description,main_image,category,price`,
                {
                  headers: {
                    apikey: SUPABASE_KEY,
                    Authorization: `Bearer ${SUPABASE_KEY}`,
                    Accept: 'application/json',
                  },
                }
              );
              if (pRes.ok) {
                const prods = await pRes.json();
                if (prods && prods[0]) {
                  title = `${prods[0].name} | MyPlug`;
                  description = prods[0].description
                    ? truncateText(prods[0].description, 150)
                    : `Check out ${prods[0].name} on MyPlug!`;
                  image = toAbsoluteImageUrl(prods[0].main_image);
                }
              }
            } else if (shared.content_type === 'cart') {
              title = "🛒 Shared Cart | MyPlug";
              description = "Check out this curated shopping cart on MyPlug - Shop Through Chat Kenya!";
              image = DEFAULT_IMAGE;
            } else if (shared.content_type === 'wishlist') {
              title = "❤️ Shared Wishlist | MyPlug";
              description = "Check out this wishlist on MyPlug - Shop Through Chat Kenya!";
              image = DEFAULT_IMAGE;
            } else if (shared.content_type === 'conversation') {
              title = "💬 Shared Chat | MyPlug";
              description = "Check out this shopping conversation on MyPlug - Shop Through Chat Kenya!";
              image = DEFAULT_IMAGE;
            }

            const canonicalUrl = `${BASE_URL}/shared/${shareCode}`;
            const html = buildMetaHtml({
              title,
              description,
              image,
              url: canonicalUrl,
            });

            return new Response(html, {
              status: 200,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
              },
            });
          }
        }
      } catch (err) {
        console.error('Error fetching shared content for preview:', err);
      }
    }

    // 3. Fallback for other routes / home page for crawlers
    const defaultHtml = buildMetaHtml({
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      image: DEFAULT_IMAGE,
      url: `${BASE_URL}${pathname}`,
    });

    return new Response(defaultHtml, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    return fetch(request);
  }
}
