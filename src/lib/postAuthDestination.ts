
// Only resume customer routes that exist and cannot start another auth flow.
export function customerAuthDestination(target: string | null | undefined): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || /[\\\s]/.test(target)) return '/shop';
  const url = new URL(target, 'https://myplug.co.ke');
  const allowed = ['/shop', '/dashboard', '/chat', '/gift', '/my-orders', '/shipping', '/profile', '/premium'];
  return allowed.includes(url.pathname) || /^\/product\/[^/]+$/.test(url.pathname)
    ? url.pathname + url.search + url.hash
    : '/shop';
}
