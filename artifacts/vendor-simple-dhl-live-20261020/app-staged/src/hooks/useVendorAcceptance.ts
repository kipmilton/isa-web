import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isDeliveryHours } from '@/lib/deliveryHours';

export function useVendorAcceptance() {
  const [availability, setAvailability] = useState({ canAccept: false, reason: 'Checking...' });
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const { data, error } = await (supabase as any).rpc('vendor_acceptance_availability');
      if (active) setAvailability(error || !data ? { canAccept: false, reason: 'Unable to check. Refresh to retry.' } : {...data,reason:data.paused?'Order acceptance paused.':data.reason?.includes('8am')?'Accept orders 8am to 10pm.':data.reason});
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    window.addEventListener('focus', refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  return !isDeliveryHours() && availability.canAccept
    ? { canAccept: false, reason: 'Accept orders 8am to 10pm.' }
    : availability;
}
