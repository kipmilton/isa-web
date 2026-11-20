import { useEffect, useId, useState } from 'react';
import { hasAnalyticsConsent, setAnalyticsConsent } from '@/services/analyticsService';

export default function AnalyticsPrivacySettings() {
  const id = useId();
  const [enabled, setEnabled] = useState(hasAnalyticsConsent);
  const doNotTrack = navigator.doNotTrack === '1';
  useEffect(() => {
    const update = () => setEnabled(hasAnalyticsConsent());
    window.addEventListener('myplug:analytics-consent', update);
    window.addEventListener('myplug:analytics-ready', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('myplug:analytics-consent', update);
      window.removeEventListener('myplug:analytics-ready', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return <section aria-label="Analytics and personalization" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <div className="flex items-start justify-between gap-4">
      <div><label htmlFor={id} className="font-semibold">Shopping analytics and personalization</label>
        <p id={`${id}-description`} className="mt-1 text-sm text-slate-600 dark:text-slate-300">Enabled by default. We use searches and shopping activity to improve recommendations and understand product demand. This setting also controls optional error diagnostics.</p>
      </div>
      <input id={id} role="switch" type="checkbox" checked={enabled} disabled={doNotTrack} aria-describedby={`${id}-description`} className="mt-1 h-5 w-5 shrink-0 accent-orange-600" onChange={event => {
        setAnalyticsConsent(event.target.checked, true); setEnabled(hasAnalyticsConsent());
      }} />
    </div>
    <p className="text-xs text-slate-600 dark:text-slate-300">Private chat messages, passwords and payment details are excluded. Turning this off stops future collection and behavior-based personalization; general recommendations remain available.</p>
    <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{doNotTrack ? 'Disabled because Do Not Track is enabled.' : enabled ? 'Analytics and personalization are on.' : 'Analytics and personalization are off.'} Changes apply immediately on this device and sync to your signed-in account when connected.</p>
  </section>;
}
