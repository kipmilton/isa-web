// One owner for Google and Apple callbacks. Never log callback URLs or tokens.
let browserReturn: string | null = null;
let nativeError: string | null = null;
export function rememberOAuthError(message: string) { nativeError = message; }
const completions = new Map<string, Promise<void>>();
export function isNativeAuthReturn(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'com.myplugshopke.app:' && url.hostname === 'auth-callback' && ['', '/'].includes(url.pathname);
  } catch { return false; }
}
export function oauthParameters(value: string): URLSearchParams {
  const url = new URL(value);
  const hash = url.hash.slice(1);
  const nested = hash.startsWith('/') ? hash.split('?').slice(1).join('?') : hash;
  const result = new URLSearchParams(url.search);
  new URLSearchParams(nested).forEach((v, k) => result.set(k, v));
  return result;
}
export function captureBrowserOAuthReturn() {
  if (typeof window === 'undefined') return;
  const params = oauthParameters(window.location.href);
  if (!['code', 'access_token', 'error', 'error_description'].some(key => params.has(key)) && !params.has('auth_callback')) return;
  browserReturn = window.location.href;
  // HashRouter must see a route, not the OAuth token fragment. Keep credentials
  // only in this module until Supabase has consumed them.
  window.history.replaceState(null, '', `${window.location.pathname}#/auth-callback`);
}
export const getBrowserOAuthReturn = () => browserReturn;
export function completeOAuthReturn(auth: any, value: string | null): Promise<void> {
  if (nativeError) {
    const message = nativeError; nativeError = null;
    return Promise.reject(new Error(message));
  }
  const params = value ? oauthParameters(value) : new URLSearchParams();
  const key = params.get('code') || params.get('access_token') || 'existing-session';
  const previous = completions.get(key);
  if (previous) return previous;
  const run = (async () => {
    const providerError = params.get('error_description') || params.get('error');
    if (providerError) throw new Error(providerError);
    const access = params.get('access_token'), refresh = params.get('refresh_token');
    if (access && refresh) {
      const { error } = await auth.setSession({ access_token: access, refresh_token: refresh });
      if (error) throw error;
    } else if (params.get('code')) {
      const { error } = await auth.exchangeCodeForSession(params.get('code'));
      if (error) throw error;
    } else {
      const { data, error } = await auth.getSession();
      if (error || !data?.session) throw error || new Error('Sign-in did not return a session. Please try again.');
    }
    browserReturn = null;
  })();
  if (key !== 'existing-session') completions.set(key, run);
  // Failed callbacks may be retried; successful one-use codes are never exchanged twice.
  void run.catch(() => { completions.delete(key); });
  return run;
}
