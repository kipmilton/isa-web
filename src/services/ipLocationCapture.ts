import { supabase } from '@/integrations/supabase/client';

const pending = new Set<string>();

export async function captureIpLocation(userId: string, source: string): Promise<void> {
  // Development traffic should not pollute location analytics.
  if (['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) || pending.has(userId)) return;
  const key = `mp_ip_capture_${userId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    pending.add(userId);
    let { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session || session.user.id !== userId) return;
    if ((session.expires_at || 0) * 1000 < Date.now() + 60000) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) return;
      session = refreshed.data.session;
    }
    if (!session || session.user.id !== userId) return;
    const result = await supabase.functions.invoke('capture-ip-location', {
      body: { source },
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!result.error && result.data?.ok) sessionStorage.setItem(key, '1');
  } catch { /* Optional analytics must never interrupt authentication. */ }
  finally { pending.delete(userId); }
}
