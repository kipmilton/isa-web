import * as ReactSentry from '@sentry/react';
const Sentry = ReactSentry;
import { sanitizeEvent, sanitizeTransaction } from './monitoringPrivacy';
let initialized = false;
export function initializeMonitoring() {
  if (initialized || !import.meta.env.VITE_SENTRY_DSN) return;
  initialized = true;
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    release: import.meta.env.VITE_APP_RELEASE || undefined,
    dist: import.meta.env.VITE_APP_DIST || undefined,
    sendDefaultPii: false,
    sendClientReports: false,
    enableLogs: false,
    maxBreadcrumbs: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    
    tracesSampleRate: import.meta.env.PROD ? 0.01 : 0,
    tracePropagationTargets: [],
    integrations: defaults => [...defaults.filter(i => !['Breadcrumbs', 'BrowserSession', 'Replay', 'HttpContext'].includes(i.name)), ReactSentry.browserTracingIntegration()],
    beforeBreadcrumb: () => null,
    beforeSend: sanitizeEvent,
    beforeSendTransaction: sanitizeTransaction,
  });
}
initializeMonitoring();
// Report only unexpected failures; one per category/status per minute.
const reported = new Map<string, number>();
window.addEventListener('myplug:diagnostic-api', event => {
  if (!initialized) return;
  const { kind, status, error } = (event as CustomEvent<{ kind: string; status: number; error?: unknown }>).detail;
  if (!['api', 'auth', 'function', 'storage', 'database'].includes(kind) || !(status === 0 || status >= 500)) return;
  const key = kind + ':' + status;
  if (Date.now() - (reported.get(key) || 0) < 60_000) return;
  reported.set(key, Date.now());
  // Reuse rejected Error objects so Sentry can suppress a later unhandled duplicate.
  ReactSentry.captureException(error instanceof Error ? error : new Error('API request failed'), { tags: { api_kind: kind, http_status: String(status) } });
});
// Fetch owns API reporting; this wrapper only times operations to avoid duplicate reports.
export async function monitorOperation<T>(_name: string, operation: () => Promise<T>): Promise<T> {
  if (!initialized) return operation();
  return ReactSentry.startSpan({ name: 'myplug.api', op: 'myplug.api' }, operation);
}
if (import.meta.env.DEV && import.meta.env.VITE_SENTRY_TEST_ENABLED === 'true') {
  Object.assign(window, { myplugSentryTest: async () => {
    if (!initialized) throw new Error('Configure this application’s VITE_SENTRY_DSN first');
    const eventId = ReactSentry.captureException(new Error('MyPlug monitoring verification'));
    return { eventId, flushed: await ReactSentry.flush(5000) };
  } });
}
