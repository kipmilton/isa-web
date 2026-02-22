// Vercel Edge Middleware to return prerendered HTML to crawlers (Prerender.io)
// Requires environment variable PRERENDER_TOKEN set in Vercel project settings.

const BOT_UA_REGEX = /googlebot|bingbot|yandex|baiduspider|twitterbot|facebookexternalhit|linkedinbot|slurp|duckduckbot/i;

export default async function middleware(request: Request) {
  try {
    const ua = request.headers.get('user-agent') || '';
    const accept = request.headers.get('accept') || '';
    const method = request.method || 'GET';

    // Only handle GET HTML requests and known bot user agents
    if (method !== 'GET' || !accept.includes('text/html') || !BOT_UA_REGEX.test(ua)) {
      return fetch(request);
    }

    // Build Prerender service URL
    const prerenderToken = process.env.PRERENDER_TOKEN;
    if (!prerenderToken) {
      // If no token configured, fall back to normal request
      return fetch(request);
    }

    const originalUrl = request.url;
    const prerenderUrl = `https://service.prerender.io/${originalUrl}`;

    const prerenderResp = await fetch(prerenderUrl, {
      headers: {
        'X-Prerender-Token': prerenderToken,
        'User-Agent': ua,
        'Accept': 'text/html',
      },
      // forwarding credentials isn't necessary for prerender
      method: 'GET',
    });

    // If prerender failed, fallback to normal request
    if (!prerenderResp.ok) return fetch(request);

    // Return prerendered response directly
    const body = await prerenderResp.arrayBuffer();
    const headers = new Headers(prerenderResp.headers);
    // Ensure no conflicting cache headers are forced here; allow prerender service to control

    return new Response(body, {
      status: prerenderResp.status,
      headers,
    });
  } catch (err) {
    return fetch(request);
  }
}
