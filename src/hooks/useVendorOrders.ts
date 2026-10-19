import { useEffect, useId } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export function useVendorOrders(vendorId?: string) {
  const queryClient = useQueryClient();
  const channelId = useId();
  const result = useQuery({
    queryKey: ['vendor-orders', vendorId], enabled: !!vendorId, staleTime: 5000,
    refetchInterval: 15000, refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('vendor_orders_safe');
      if (error) throw error;
      return (data || []) as any[];
    },
  });
  useEffect(() => {
    if (!vendorId) return;
    const invalidate = () => { void queryClient.invalidateQueries({ queryKey: ['vendor-orders', vendorId] }); };
    const channel = supabase.channel(`vendor-order-updates-${vendorId}-${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendor_fulfillments', filter: `vendor_id=eq.${vendorId}` }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items', filter: `vendor_id=eq.${vendorId}` }, invalidate)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [vendorId, queryClient, channelId]);
  return { ...result, orders: result.data || [] };
}
