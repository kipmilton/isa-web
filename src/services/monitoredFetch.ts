/** Monitor status and duration only. Never inspect headers, bodies, queries or responses. */
export function monitoredFetch(fetcher: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  return async (input, init) => {
    const started = Date.now();
    const diagnostic = (status: number, error?: unknown) => {
      try { window.dispatchEvent(new CustomEvent('myplug:diagnostic-api', { detail: { kind, status, error } })); } catch { /* Diagnostics must not affect requests. */ }
    };
    let kind = 'api';
    try {
      const path = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).pathname;
      kind = path.startsWith('/auth/') ? 'auth' : path.startsWith('/functions/') ? 'function' : path.startsWith('/storage/') ? 'storage' : 'database';
    } catch { /* Use a generic name for malformed URLs. */ }
    const report = (status: number) => {
      try {
        if (localStorage.getItem('myplug.analytics.consent') === 'denied' || navigator.doNotTrack === '1') return;
        if (status >= 400 || status === 0 || Date.now() - started >= 1500) window.dispatchEvent(new CustomEvent('myplug:api-metric', { detail: { kind, status, started, ended: Date.now() } }));
      } catch { /* Monitoring cannot change request behavior. */ }
    };
    try { const response = await fetcher(input, init); diagnostic(response.status); report(response.status); return response; }
    catch (error) { if (!(error instanceof Error && error.name === 'AbortError')) diagnostic(0, error); report(0); throw error; }
  };
}
