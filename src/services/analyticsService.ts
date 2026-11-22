import { supabase } from '@/integrations/supabase/client';

type Properties = Record<string, string | number | boolean | null>;
type AnalyticsEvent = { event_id: string; event_name: string; session_id: string; platform: string; occurred_at: string; properties: Properties; owner: string | null; forwarded?: boolean };
type NativeAdapter = { logEvent: (event: { name: string; params: Record<string, unknown> }) => Promise<void>; setEnabled: (options: { enabled: boolean }) => Promise<void> };
let native: NativeAdapter | undefined;
let nativeReady = Promise.resolve(), identityReady = true;
let flushFinished: Promise<void> = Promise.resolve();
let consentRevision = 0;
let identityRevision = 0;
let consentReady = true;
const restored = new Set<string>();
let platform = 'web', owner: string | null = null, started = false, flushing = false;
let queue: AnalyticsEvent[] = [], timer: ReturnType<typeof setTimeout> | undefined;
const recent = new Map<string, number>();
const key = 'myplug.analytics.v1';
const storage = (name: string, unavailable: string | null = null) => { try { return localStorage.getItem(name); } catch { return unavailable; } };
let runtimePreference: string | null = null;
// Historical API name: this is the collection preference, not evidence of affirmative consent.
// A missing preference uses the product's default-on policy; explicit refusals remain effective.
export const hasAnalyticsConsent = () => (runtimePreference ?? storage('myplug.analytics.consent', 'denied')) !== 'denied' && navigator.doNotTrack !== '1';
export const canSendOptionalTelemetry = () => hasAnalyticsConsent() && started && identityReady && consentReady;
const persist = () => { try { localStorage.setItem(key, JSON.stringify(queue)); } catch { /* Storage may be unavailable. */ } };
let session = '';
let installation = '';
let installationSecret = '';
const put = (name: string, value: string) => { try { localStorage.setItem(name, value); } catch { /* Optional storage. */ } };
const remove = (name: string) => { try { localStorage.removeItem(name); } catch { /* Optional storage. */ } };
let consentWrites: Promise<unknown> = Promise.resolve();
const pendingConsentKey = (userId: string) => `myplug.analytics.pending_consent.${userId}`;
const pendingChoices = new Map<string, string>();
const pendingConsent = (userId: string) => pendingChoices.get(userId) ?? storage(pendingConsentKey(userId));
function persistAccountConsent(userId: string) {
  consentWrites = consentWrites.then(async () => {
    const pending = pendingConsent(userId);
    if (owner !== userId || pending === null) return;
    const { error } = await supabase.from('user_consent').upsert({ user_id: userId, consent_type: 'analytics', consent_given: pending === 'true', consent_date: new Date().toISOString() }, { onConflict: 'user_id,consent_type' });
    if (!error && pendingConsent(userId) === pending) { pendingChoices.delete(userId); remove(pendingConsentKey(userId)); }
  }).catch(() => {}).finally(() => {
    if (owner === userId && pendingConsent(userId) !== null) setTimeout(() => persistAccountConsent(userId), 30000);
  });
}
export const getAnalyticsPlatform = () => platform;
export function getAnalyticsInstallation() {
  if (!installation) {
    installation = storage('myplug.analytics.installation') || crypto.randomUUID();
    installationSecret = storage('myplug.analytics.proof') || crypto.randomUUID();
    put('myplug.analytics.installation', installation); put('myplug.analytics.proof', installationSecret);
  }
  return { id: installation, secret: installationSecret };
}
const rotateIdentity = () => {
  installation = ''; installationSecret = ''; session = '';
  for (const name of ['installation', 'proof', 'session', 'last_activity', 'attribution']) remove(`myplug.analytics.${name}`);
};
const sessionId = () => {
  const last = Number(storage('myplug.analytics.last_activity') || 0);
  if (!last || Date.now() - last >= 30 * 60 * 1000) session = '';
  if (!session) {
    session = last && Date.now() - last < 30 * 60 * 1000 ? storage('myplug.analytics.session') || crypto.randomUUID() : crypto.randomUUID();
    put('myplug.analytics.session', session);
  }
  put('myplug.analytics.last_activity', String(Date.now()));
  return session;
};
// Free text is limited to explicit catalog keywords. Never pass assistant messages here.
export function safeSearchTerm(value: string) {
  const term = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (term.length > 80 || /@|https?:|(?:\d[\s-]*){7,}|password|passcode|cvv|cvc|card.?number|pin[ :=_-]*\d|token|secret|address|phone/i.test(term)) return '[redacted]';
  return term;
}
export const safeScreen = (path: string) => path.split(/[?#]/)[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\/products\/.+/, '/products/:product').replace(/\/shared\/.+/, '/shared/:id').slice(0, 100);
const syncNativeConsent = () => {
  const permitted = canSendOptionalTelemetry();
  (window as unknown as Record<string, unknown>)['ga-disable-G-T2X6NTDCL6'] = !permitted;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.('consent', 'update', { analytics_storage: permitted ? 'granted' : 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  if (!native && permitted && gtag && typeof document !== 'undefined' && !document.getElementById('myplug-ga4')) {
    const script = document.createElement('script'); script.id = 'myplug-ga4'; script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-T2X6NTDCL6'; document.head.appendChild(script);
  }
  if (native) nativeReady = nativeReady.then(() => native!.setEnabled({ enabled: canSendOptionalTelemetry() })).catch(() => {});
  window.dispatchEvent(new Event('myplug:analytics-ready'));
};
let appVersion = '';
let highEntropyDevice: { model?: string; osVersion?: string; browserVersion?: string } = {};
export function setAnalyticsAppVersion(version: string) { appVersion = version; }
function collectDeviceContext(): Record<string, string> {
  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { userAgent?: string; language?: string; userAgentData?: { platform?: string; mobile?: boolean; brands?: { brand: string; version: string }[]; getHighEntropyValues?: (hints: string[]) => Promise<Record<string, unknown>> } }) : undefined;
    const ua = nav?.userAgent || '';
    const uad = nav?.userAgentData;
    let os_name = '', os_version = '', browser_name = '', browser_version = '', device_type = 'desktop', device_model = '';

    if (/android/i.test(ua) || uad?.platform === 'Android' || platform === 'android') {
      os_name = 'Android';
      os_version = highEntropyDevice.osVersion || (ua.match(/Android\s+([\d.]+)/i)?.[1] || '');
      device_type = /tablet|ipad/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua)) ? 'tablet' : 'mobile';
      const uaModel = ua.match(/Android[^;]*;\s*(?:[^;]*;\s*)?([^;)]+?)\s+Build\//i)?.[1]?.trim() || '';
      device_model = highEntropyDevice.model || uaModel || 'Android Device';
    } else if (/iPhone|iPad|iPod/i.test(ua) || platform === 'ios') {
      os_name = 'iOS';
      os_version = (ua.match(/OS\s+([\d_]+)/i)?.[1] || '').replace(/_/g, '.');
      device_type = /iPad/i.test(ua) ? 'tablet' : 'mobile';
      device_model = /iPad/i.test(ua) ? 'iPad' : /iPod/i.test(ua) ? 'iPod' : 'iPhone';
    } else if (/Windows/i.test(ua) || uad?.platform === 'Windows') {
      os_name = 'Windows';
      os_version = highEntropyDevice.osVersion || (ua.match(/Windows NT\s+([\d.]+)/i)?.[1] || '');
      device_model = 'Windows PC';
    } else if (/Macintosh|Mac OS X/i.test(ua) || uad?.platform === 'macOS') {
      os_name = 'macOS';
      os_version = (ua.match(/Mac OS X\s+([\d_]+)/i)?.[1] || '').replace(/_/g, '.');
      device_model = 'Mac';
    } else if (/CrOS/i.test(ua) || uad?.platform === 'Chrome OS') {
      os_name = 'ChromeOS';
      device_model = 'Chromebook';
    } else if (/Linux/i.test(ua) || uad?.platform === 'Linux') {
      os_name = 'Linux';
      device_model = 'Linux PC';
    }
    if (uad?.mobile && device_type === 'desktop') device_type = 'mobile';

    if (platform === 'android' || /; wv\)/i.test(ua)) {
      browser_name = 'Android WebView';
      browser_version = highEntropyDevice.browserVersion || (ua.match(/Chrome\/([\d.]+)/i)?.[1] || '');
    } else if (platform === 'ios') {
      browser_name = 'iOS WebView';
      browser_version = ua.match(/Version\/([\d.]+)/i)?.[1] || '';
    } else if (/EdgA?\/([\d.]+)/i.test(ua)) {
      browser_name = 'Edge';
      browser_version = ua.match(/EdgA?\/([\d.]+)/i)?.[1] || '';
    } else if (/SamsungBrowser\/([\d.]+)/i.test(ua)) {
      browser_name = 'Samsung Internet';
      browser_version = ua.match(/SamsungBrowser\/([\d.]+)/i)?.[1] || '';
    } else if (/OPR\/([\d.]+)/i.test(ua)) {
      browser_name = 'Opera';
      browser_version = ua.match(/OPR\/([\d.]+)/i)?.[1] || '';
    } else if (/Firefox\/([\d.]+)/i.test(ua)) {
      browser_name = 'Firefox';
      browser_version = ua.match(/Firefox\/([\d.]+)/i)?.[1] || '';
    } else if (/Chrome\/([\d.]+)/i.test(ua) && !/Edg|OPR/i.test(ua)) {
      browser_name = 'Chrome';
      browser_version = highEntropyDevice.browserVersion || (ua.match(/Chrome\/([\d.]+)/i)?.[1] || '');
    } else if (/Safari\/([\d.]+)/i.test(ua) && !/Chrome|Chromium/i.test(ua)) {
      browser_name = 'Safari';
      browser_version = ua.match(/Version\/([\d.]+)/i)?.[1] || '';
    }

    const scr = typeof window !== 'undefined' && (window as unknown as { screen?: { width?: number; height?: number } }).screen;
    const screen_resolution = scr?.width && scr?.height ? `${scr.width}x${scr.height}` : '';
    let timezone = '';
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* ignore */ }
    const language = nav?.language || '';

    const out: Record<string, string> = { platform };
    if (device_type) out.device_type = device_type;
    if (device_model) out.device_model = device_model;
    if (os_name) out.os_name = os_name;
    if (os_version) out.os_version = os_version;
    if (browser_name) out.browser_name = browser_name;
    if (browser_version) out.browser_version = browser_version;
    if (appVersion || platform === 'web') out.app_version = appVersion || 'web';
    if (screen_resolution) out.screen_resolution = screen_resolution;
    if (timezone) out.timezone = timezone;
    if (language) out.language = language;
    return out;
  } catch {
    return { platform };
  }
}
export function configureNativeAnalytics(adapter: NativeAdapter, devicePlatform: string) { native = adapter; platform = devicePlatform; nativeReady = adapter.setEnabled({ enabled: false }).catch(() => {}); }
export function setAnalyticsConsent(granted: boolean, persistAccount = false) {
  const wasGranted = hasAnalyticsConsent();
  consentRevision += 1;
  if (persistAccount) consentReady = true;
  granted = granted && navigator.doNotTrack !== '1';
  const preference = granted ? 'granted' : 'denied';
  try { localStorage.setItem('myplug.analytics.consent', preference); runtimePreference = null; } catch { runtimePreference = preference; }
  if (!granted) { queue = []; recent.clear(); persist(); rotateIdentity(); }
  syncNativeConsent();
  if (wasGranted !== hasAnalyticsConsent()) window.dispatchEvent(new Event('myplug:analytics-consent'));
  if (persistAccount && owner) {
    pendingChoices.set(owner, String(granted));
    put(pendingConsentKey(owner), String(granted));
    persistAccountConsent(owner);
  }
}
type RpcResponse = { data: unknown; error: { message: string } | null };
export const analyticsRpc = (name: string, args: Record<string, unknown>) =>
  (supabase.rpc as unknown as (name: string, args: Record<string, unknown>) => PromiseLike<RpcResponse>)(name, args);
function emitProvider(event: AnalyticsEvent) {
  if (event.forwarded || !hasAnalyticsConsent()) return;
  event.forwarded = true;
  // GA4/Firebase own this reserved automatic event; the explicit session is Supabase-only.
  if (event.event_name === 'session_start') return;
  const params: Record<string, unknown> = { ...event.properties, platform: event.platform };
  if (['view_item', 'add_to_cart', 'remove_from_cart', 'select_item', 'add_to_wishlist'].includes(event.event_name)) params.items = [{ item_id: event.properties.item_id, quantity: event.properties.quantity || 1 }];
  const revision = consentRevision, identity = identityRevision;
  if (native) void nativeReady.then(() => {
    if (hasAnalyticsConsent() && revision === consentRevision && identity === identityRevision) return native!.logEvent({ name: event.event_name, params });
  }).catch(() => {});
  else (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag?.('event', event.event_name, {
    ...params, page_title: 'MyPlug', page_location: location.origin + safeScreen(location.pathname || '/'), page_referrer: '', send_to: 'G-T2X6NTDCL6',
  });
}
export async function flushAnalytics() {
  if (flushing) return flushFinished;
  if (!identityReady || !consentReady || !hasAnalyticsConsent() || !navigator.onLine || !queue.length) return;
  flushing = true;
  let finish: () => void = () => {};
  flushFinished = new Promise<void>(resolve => { finish = resolve; });
  queue = queue.filter(e => e.owner === owner && Date.now() - Date.parse(e.occurred_at) < 7 * 86400000);
  const batch = queue.slice(0, 25), revision = identityRevision, consent = consentRevision;
  try {
    if (!batch.length) { queue = []; persist(); return; }
    if (owner && pendingConsent(owner) !== null) {
      persistAccountConsent(owner); await consentWrites;
      if (pendingConsent(owner) !== null || revision !== identityRevision || consent !== consentRevision || !hasAnalyticsConsent()) return;
    }
    const identity = getAnalyticsInstallation();
    const { data, error } = await analyticsRpc('ingest_myplug_activity', {
      p_events: batch.map(({ owner: _owner, forwarded: _forwarded, ...event }) => event),
      p_installation: identity.id, p_secret: identity.secret, p_consented: true,
      p_device: collectDeviceContext(),
    });
    if (!error && revision === identityRevision && consent === consentRevision && hasAnalyticsConsent()) {
      const ack = data as { accepted?: string[]; rejected?: string[]; duplicates?: string[] } | null;
      // An explicit server acknowledgment is required; an HTTP success alone is insufficient.
      const accepted = new Set(ack?.accepted || []), duplicates = new Set(ack?.duplicates || []);
      const removed = new Set([...accepted, ...duplicates, ...(ack?.rejected || [])]);
      for (const event of batch) if (accepted.has(event.event_id)) {
        emitProvider(event);
        if (event.event_name === 'purchase') put(`myplug.analytics.purchase.${owner}.${event.properties.transaction_id}`, 'acknowledged');
      }
      for (const event of batch) if (duplicates.has(event.event_id) && event.event_name === 'purchase') put(`myplug.analytics.purchase.${owner}.${event.properties.transaction_id}`, 'acknowledged');
      queue = queue.filter(e => !removed.has(e.event_id)); persist();
    }
  } catch { /* Best effort, retry with the same event IDs. */ }
  finally { flushing = false; finish(); if (queue.length && hasAnalyticsConsent()) timer = setTimeout(() => void flushAnalytics(), 30000); }
}
function track(event_name: string, properties: Properties, unique?: string) {
  try {
    if (!hasAnalyticsConsent()) return;
    const fingerprint = unique || `${event_name}:${JSON.stringify(properties)}`;
    const now = Date.now();
    if (now - (recent.get(fingerprint) || 0) < 2000) return;
    recent.set(fingerprint, now); if (recent.size > 200) recent.delete(recent.keys().next().value!);
    const oldSession = session || storage('myplug.analytics.session'), sid = sessionId();
    if (oldSession !== sid && event_name !== 'session_start') queue.push({ event_id: crypto.randomUUID(), event_name: 'session_start', session_id: sid, platform, occurred_at: new Date().toISOString(), properties: {}, owner });
    const event: AnalyticsEvent = { event_id: crypto.randomUUID(), event_name, session_id: sid, platform, occurred_at: new Date().toISOString(), properties, owner };
    // Preserve pending purchase confirmations when the ordinary offline queue is full.
    queue.push(event);
    while (queue.length > 200) {
      const discard = queue.findIndex(e => e.event_name !== 'purchase');
      queue.splice(discard < 0 ? 0 : discard, 1);
    }
    persist();
    window.dispatchEvent(new CustomEvent('myplug:activity', { detail: { event_name } }));
    if (timer) clearTimeout(timer); timer = setTimeout(() => void flushAnalytics(), 1500);
  } catch { /* Analytics must never affect a shopping operation. */ }
}
type Attribution = { recommendation_id: string; recommendation_source: string; at: number; owner: string | null };
const recommendationCandidates = new Map<string, { id: string; source: string; installation: string }>();
export function getRecommendationCandidate(id: string) {
  const candidate = recommendationCandidates.get(id);
  return hasAnalyticsConsent() && candidate?.installation === getAnalyticsInstallation().id ? candidate : null;
}
export function rememberRecommendationCandidates(ids: string[], recommendationId: string, source: string) {
  if (!hasAnalyticsConsent()) return;
  for (const id of ids) recommendationCandidates.set(id, { id: recommendationId, source, installation: getAnalyticsInstallation().id });
  while (recommendationCandidates.size > 200) recommendationCandidates.delete(recommendationCandidates.keys().next().value!);
  window.dispatchEvent(new CustomEvent('myplug:recommendation-context', { detail: { ids } }));
}
function attribution(id: string): Properties {
  try {
    const entry = (JSON.parse(storage('myplug.analytics.attribution') || '{}') as Record<string, Attribution>)[id];
    if (entry && entry.owner === owner && Date.now() - entry.at < 7 * 86400000) return { recommendation_id: entry.recommendation_id, recommendation_source: entry.recommendation_source };
  } catch { /* Optional metadata. */ }
  return {};
}
export function rememberRecommendation(id: string, recommendationId: string, source: string) {
  if (!hasAnalyticsConsent()) return;
  try {
    const entries = Object.fromEntries(Object.entries(JSON.parse(storage('myplug.analytics.attribution') || '{}') as Record<string, Attribution>).filter(([,v]) => v.owner === owner && Date.now() - v.at < 7 * 86400000).slice(-99));
    entries[id] = { recommendation_id: recommendationId, recommendation_source: source, at: Date.now(), owner };
    put('myplug.analytics.attribution', JSON.stringify(entries));
  } catch { /* Optional metadata. */ }
}
export const analytics = {
  trackPageView: (path: string) => track('page_view', { page_path: safeScreen(path), page_location: location.origin + safeScreen(path) }),
  trackScreenView: (name: string) => track('screen_view', { screen_name: safeScreen(name) }),
  trackSearch: (term: string, category: string, count: number) => track('search', { search_term: safeSearchTerm(term), search_category: category.slice(0, 80), result_count: count, results_found: count > 0 }),
  trackChatSearch: (count: number, source = 'assistant') => track('chat_search', { search_category: source, result_count: count, results_found: count > 0 }),
  trackFilterApplied: (category: string, count: number) => track('filter_applied', { search_category: category.slice(0, 80), result_count: count, results_found: count > 0 }),
  trackNavigation: (screen: string) => track('navigation', { screen_name: safeScreen(screen) }),
  trackProductClick: (id: string) => track('product_click', { item_id: id, ...attribution(id) }),
  trackProductImpression: (id: string) => track('product_impression', { item_id: id }),
  trackProductView: (id: string) => track('view_item', { item_id: id, ...attribution(id) }),
  trackWishlistAdded: (id: string) => track('add_to_wishlist', { item_id: id, ...attribution(id) }),
  trackWishlistRemoved: (id: string) => track('remove_from_wishlist', { item_id: id }),
  trackAddToCart: (id: string, quantity = 1) => track('add_to_cart', { item_id: id, quantity, ...attribution(id) }),
  trackRemoveFromCart: (id: string, quantity = 1) => track('remove_from_cart', { item_id: id, quantity }),
  trackCheckoutStarted: (id: string) => track('begin_checkout', { checkout_id: id }),
  trackPurchaseCompleted: (id: string) => {
    if (!hasAnalyticsConsent() || storage(`myplug.analytics.purchase.${owner}.${id}`) === 'acknowledged' || queue.some(e => e.owner === owner && e.event_name === 'purchase' && e.properties.transaction_id === id)) return;
    track('purchase', { transaction_id: id }, `purchase:${id}`);
  },
  trackShare: (id: string, method: string, type = 'product') => track('share', { item_id: id, method, content_type: type }),
  trackLogin: (method = 'supabase') => track('login', { method }),
  trackRegistration: (method = 'supabase') => track('sign_up', { method }),
  trackRecommendation: (count: number) => track('recommendation_results', { result_count: count, search_category: 'facecard' }),
  trackRecommendationImpression: (id: string, recommendationId: string, source: string, position: number) => track('recommendation_impression', { item_id: id, recommendation_id: recommendationId, recommendation_source: source, position }),
  trackRecommendationClick: (id: string, recommendationId?: string, source = 'personalized') => {
    const candidate = getRecommendationCandidate(id);
    if (!recommendationId && candidate) { recommendationId = candidate.id; source = candidate.source; }
    if (recommendationId) rememberRecommendation(id, recommendationId, source);
    const context = attribution(id);
    if (context.recommendation_id) track('select_item', { item_id: id, ...context });
    else track('product_click', { item_id: id });
  },
};
export function initializeAnalytics() {
  if (started) return; started = true;
  identityReady = false;
  try {
    const uad = (navigator as unknown as { userAgentData?: { getHighEntropyValues?: (h: string[]) => Promise<Record<string, unknown>> } })?.userAgentData;
    uad?.getHighEntropyValues?.(['model', 'platformVersion', 'uaFullVersion']).then(v => {
      highEntropyDevice = {
        model: typeof v.model === 'string' && v.model ? v.model : undefined,
        osVersion: typeof v.platformVersion === 'string' && v.platformVersion ? v.platformVersion : undefined,
        browserVersion: typeof v.uaFullVersion === 'string' && v.uaFullVersion ? v.uaFullVersion : undefined,
      };
    }).catch(() => {});
  } catch { /* ignore */ }
  try { const saved = JSON.parse(storage(key) || '[]'); if (Array.isArray(saved) && hasAnalyticsConsent()) queue = saved.slice(-200); } catch { queue = []; }
  queue.forEach(event => restored.add(event.event_id));
  // Do not write an affirmative preference or create a consent record just because the default is on.
  syncNativeConsent();
  supabase.auth.onAuthStateChange((event, session) => {
    const next = session?.user.id || null;
    const changed = owner !== next;
    const initializing = !identityReady;
    if (!identityReady) {
      queue = queue.filter(e => e.owner === next || (e.owner === null && next !== null && Date.now() - Date.parse(e.occurred_at) < 86400000) || !restored.has(e.event_id)).map(e => ({ ...e, owner: next }));
      restored.clear(); owner = next; identityReady = true; persist();
    }
    if (changed) {
      identityRevision += 1;
      if (!initializing) {
        // Only the current anonymous installation may link on its first login.
        // Signing out or switching accounts always rotates its capability.
        if (owner === null && next !== null) queue = queue.filter(e => e.owner === null && Date.now() - Date.parse(e.occurred_at) < 86400000).map(e => ({ ...e, owner: next }));
        else { queue = []; rotateIdentity(); }
        persist();
      }
      owner = next; recent.clear();
      // Resolve persisted account consent outside the auth callback to avoid an auth lock.
      const revision = consentRevision;
      if (next) { consentReady = false; setTimeout(() => {
        void (async function loadConsent() {
          let resolved = false;
          try {
            const { data, error } = await supabase.from('user_consent').select('consent_given').eq('user_id', next).eq('consent_type', 'analytics').maybeSingle();
            resolved = !error;
            if (owner === next && revision === consentRevision) {
              const pending = pendingConsent(next);
              if (pending !== null) { setAnalyticsConsent(pending === 'true'); persistAccountConsent(next); }
              else if (!error && data && (data.consent_given !== true || hasAnalyticsConsent())) setAnalyticsConsent(data.consent_given === true);
            }
          } catch { /* Server ingestion also enforces account consent. */ }
          finally {
            if (owner === next) {
              consentReady = resolved || revision !== consentRevision;
              syncNativeConsent();
              if (consentReady) void flushAnalytics();
              else setTimeout(() => { if (owner === next) void loadConsent(); }, 30000);
            }
          }
        })();
      }, 0); } else consentReady = true;
    }
    if (event === 'SIGNED_IN' && changed) analytics.trackLogin();
    syncNativeConsent();
    void flushAnalytics();
  });
  window.addEventListener('online', () => { if (owner) persistAccountConsent(owner); void flushAnalytics(); });
  window.addEventListener('storage', event => {
    if (event.key !== 'myplug.analytics.consent') return;
    consentRevision += 1;
    if (!hasAnalyticsConsent()) { queue = []; recent.clear(); persist(); rotateIdentity(); }
    syncNativeConsent(); window.dispatchEvent(new Event('myplug:analytics-consent'));
    void flushAnalytics();
  });
  window.addEventListener('pagehide', () => void flushAnalytics());
  void flushAnalytics();
}
