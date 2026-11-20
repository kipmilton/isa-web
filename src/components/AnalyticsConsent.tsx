import { useState } from 'react';
import AnalyticsPrivacySettings from './AnalyticsPrivacySettings';
export default function AnalyticsConsent() {
  const [open, setOpen] = useState(false);
  return <>
    <button className="fixed bottom-2 left-2 z-40 rounded bg-white px-2 py-1 text-xs text-slate-700 shadow" onClick={() => setOpen(true)}>Analytics privacy</button>
    {open && <aside aria-label="Analytics privacy settings" className="fixed bottom-10 left-3 right-3 z-50 max-w-md rounded-xl border bg-white p-5 text-slate-900 shadow-lg">
      <AnalyticsPrivacySettings />
      <button className="mt-3 rounded border px-4 py-2" onClick={() => setOpen(false)}>Close</button>
    </aside>}
  </>;
}
