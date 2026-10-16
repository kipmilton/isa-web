import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import SupportTicketDialog from '@/components/support/SupportTicketDialog';
import { supabase } from '@/integrations/supabase/client';

export default function ReturnWindowAction({ orderId, userId, onRequest }: { orderId: string; userId: string; onRequest: () => void }) {
  const [state, setState] = useState<'checking' | 'open' | 'existing' | 'closed' | 'error'>('checking');

  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener('myplug:return-updated', refresh);
    return () => window.removeEventListener('myplug:return-updated', refresh);
  }, []);

  useEffect(() => {
    setState('checking');
    let active = true;
    (supabase as any).rpc('return_item_options', { p_order_id: orderId }).then(({ data, error }: any) => {
      if (!active) return;
      if (error) { setState('error'); return; }
      const options = Array.isArray(data) ? data : [];
      setState(options.some((item: any) => item.existing_return_id) ? 'existing' : options.some((item: any) => item.eligible) ? 'open' : 'closed');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [orderId, revision]);

  if (state === 'error') return <div role="alert" className="space-y-1 text-sm">
    <p>Unable to check the return window.</p>
    <Button size="sm" variant="outline" onClick={() => setRevision(value => value + 1)}>Try again</Button>
    <SupportTicketDialog userId={userId}><Button size="sm" variant="link">Contact support</Button></SupportTicketDialog>
  </div>;

  if (state === 'closed') return <div className="flex flex-col items-start gap-1">
    <Button size="sm" variant="outline" disabled>Return unavailable</Button>
    <SupportTicketDialog userId={userId}><Button size="sm" variant="link" className="h-auto p-0 text-orange-600">Contact support</Button></SupportTicketDialog>
  </div>;

  return <Button size="sm" variant="outline" disabled={state === 'checking'} onClick={onRequest}>
    {state === 'checking' ? 'Checking return window…' : state === 'existing' ? 'View return status' : 'Returns / support'}
  </Button>;
}
