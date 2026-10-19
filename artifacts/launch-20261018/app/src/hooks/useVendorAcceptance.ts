import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isDeliveryHours } from '@/lib/deliveryHours';

export function useVendorAcceptance() {
  const [availability, setAvailability] = useState({ canAccept: false, reason: 'Checking order acceptance availability…' });
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const { data, error } = await (supabase as any).rpc('vendor_acceptance_availability');
      if (active) setAvailability(error || !data ? { canAccept: false, reason: 'Order acceptance is unavailable. Please refresh and try again.' } : data);
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    window.addEventListener('focus', refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  return !isDeliveryHours() && availability.canAccept
    ? { canAccept: false, reason: 'Orders can be accepted from 8am to 10pm (Nairobi time).' }
    : availability;
}
