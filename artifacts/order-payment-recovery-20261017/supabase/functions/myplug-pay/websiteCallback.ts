// PesaPal returns to the public edge callback; this URL is the subsequent
// browser redirect. Loopback URLs support local website development only.
export function resolveWebsiteCallback(value: unknown): string {
  const url = new URL(String(value || ''));
  const production = url.protocol === 'https:' && ['www.myplug.co.ke', 'myplug.co.ke'].includes(url.hostname) && !url.port;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && ['http:', 'https:'].includes(url.protocol);
  if ((!production && !local) || url.username || url.password ||
      !['/payment/callback', '/payment/success'].includes(url.pathname) || url.search || url.hash) {
    throw new Error('Invalid checkout return URL');
  }
  return url.toString();
}
