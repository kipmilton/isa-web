import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase } from '@/integrations/supabase/client';
import { completeOAuthReturn, isNativeAuthReturn, rememberOAuthError } from '@/lib/oauthReturn';
import { OFFICIAL_WEB_URL } from '@/lib/appConfig';

export default function NativeAuthReturnHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let remove: (() => void) | undefined;
    const handle = async ({ url }: { url: string }) => {
      if (disposed) return;
      if (isNativeAuthReturn(url)) {
        try {
          await completeOAuthReturn(supabase.auth, url);
          try { await Browser.close(); } catch { /* Already closed or unsupported. */ }
          if (!disposed) navigate('/auth-callback', { replace: true });
        } catch (error) {
          try { await Browser.close(); } catch { /* Already closed. */ }
          if (!disposed) {
            rememberOAuthError(error instanceof Error ? error.message : 'Could not finish sign-in. Please try again.');
            navigate('/auth-callback', { replace: true });
          }
        }
        return;
      }
      try {
        const incoming = new URL(url);
        if (incoming.origin === new URL(OFFICIAL_WEB_URL).origin && !disposed) navigate(incoming.pathname + incoming.search);
      } catch { /* Not an app link. */ }
    };
    void (async () => {
      const listener = await App.addListener('appUrlOpen', handle);
      if (disposed) { await listener.remove(); return; }
      remove = () => { void listener.remove(); };
      // Covers OAuth returning while the operating system starts a closed app.
      const launch = await App.getLaunchUrl();
      if (launch?.url) await handle(launch);
    })();
    return () => { disposed = true; remove?.(); };
  }, [navigate]);
  return null;
}
