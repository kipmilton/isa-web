import { supabase } from '@/integrations/supabase/client';

export interface CustomerShipment {
  id: string;
  order_id: string;
  order_number: string;
  carrier: string;
  status: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_reg?: string;
  tracking_url?: string;
  completed_at?: string;
  updated_at?: string;
  items: Array<{ product_name: string; quantity: number; unit_price: number }>;
}
export function safeTrackingLink(value?: string | null): string | undefined {
  try { const url = new URL(value || ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined; } catch { return undefined; }
}
export function buildCustomerShipments(orders: any[], deliveries: any[]): CustomerShipment[] {
  return orders.flatMap<CustomerShipment>(order => {
    const parcels = deliveries.filter(delivery => delivery.order_id === order.id);
    if (!parcels.length) return [{ id: `order-${order.id}`, order_id: order.id, order_number: order.order_number,
      carrier: 'MyPlug delivery', status: order.status === 'completed' ? 'delivered' : order.status,
      updated_at: order.updated_at || order.created_at, items: order.items || [] }];
    return parcels.map(parcel => ({ id: parcel.id, order_id: order.id, order_number: order.order_number,
      carrier: parcel.courier_provider === 'dhl' ? 'DHL' : 'Little Cab', status: parcel.status,
      driver_name: parcel.driver_name, driver_phone: parcel.driver_phone, vehicle_reg: parcel.vehicle_reg,
      tracking_url: safeTrackingLink(parcel.tracking_url), completed_at: parcel.completed_at, updated_at: parcel.updated_at,
      items: (order.items || []).filter((item: any) => item.vendor_id === parcel.vendor_id) }));
  });
}
export async function loadCustomerShipments(userId: string): Promise<CustomerShipment[]> {
  const results = await Promise.all([
    supabase.from('orders').select('id,order_number,status,created_at,updated_at,items:order_items(product_name,quantity,unit_price,vendor_id)')
      .eq('user_id', userId).in('payment_status', ['paid', 'completed']).order('created_at', { ascending: false }),
    (supabase as any).from('deliveries').select('id,order_id,vendor_id,status,courier_provider,driver_name,driver_phone,vehicle_reg,tracking_url,completed_at,updated_at')
      .eq('customer_id', userId).order('created_at', { ascending: false }),
  ]);
  for (const result of results) if (result.error) throw result.error;
  return buildCustomerShipments(results[0].data || [], results[1].data || []);
}
