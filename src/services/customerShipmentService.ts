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
  tracking_number?: string;
  completed_at?: string;
  updated_at?: string;
  items: Array<{ product_name: string; quantity: number; unit_price: number }>;
}
export function safeTrackingLink(value?: string | null): string | undefined {
  try { const url = new URL(value || ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined; } catch { return undefined; }
}
export function buildCustomerShipments(orders:any[],deliveries:any[],estimates:any[]=[]):CustomerShipment[] {
 return orders.flatMap(order=>{
  const parcels=deliveries.filter(d=>d.order_id===order.id);
  const vendors=Array.from(new Set((order.items || []).map((i:any)=>i.vendor_id).filter(Boolean)));
  const missing=vendors.filter(vendor=>!parcels.some(p=>p.vendor_id===vendor));
  const pending=missing.map(vendor=>{
   const quote=estimates.find(e=>e.order_id===order.id && e.vendor_id===vendor);
   return {id:`order-${order.id}-${vendor}`,order_id:order.id,order_number:order.order_number,
    carrier:quote?.courier_provider==='fargo'?'Fargo Courier':quote?.courier_provider==='dhl'?'DHL':quote?.courier_provider==='little_cab'?'Rider':order.delivery_zone==='rest_of_kenya'?'Fargo Courier':'MyPlug delivery',
    status:order.status==='completed'?'delivered':order.status,updated_at:order.updated_at || order.created_at,
    items:(order.items || []).filter((i:any)=>i.vendor_id===vendor)};
  });
  if(!parcels.length && !pending.length)pending.push({id:`order-${order.id}`,order_id:order.id,order_number:order.order_number,
   carrier:order.delivery_zone==='rest_of_kenya'?'Fargo Courier':'MyPlug delivery',status:order.status==='completed'?'delivered':order.status,
   updated_at:order.updated_at || order.created_at,items:order.items || []});
  return [...parcels.map(parcel=>({id:parcel.id,order_id:order.id,order_number:order.order_number,
   carrier:parcel.courier_provider==='fargo'?'Fargo Courier':parcel.courier_provider==='dhl'?'DHL':'Rider',status:parcel.status,
   driver_name:parcel.driver_name,driver_phone:parcel.driver_phone,vehicle_reg:parcel.vehicle_reg,
   tracking_url:safeTrackingLink(parcel.tracking_url),tracking_number:parcel.courier_reference,
   completed_at:parcel.completed_at,updated_at:parcel.updated_at,
   items:(order.items || []).filter((i:any)=>i.vendor_id===parcel.vendor_id)})),...pending];
 });
}
export async function loadCustomerShipments(userId: string): Promise<CustomerShipment[]> {
  const results = await Promise.all([
    supabase.from('orders').select('id,order_number,status,created_at,updated_at,delivery_zone,items:order_items(product_name,quantity,unit_price,vendor_id)')
      .eq('user_id', userId).in('payment_status', ['paid', 'completed']).order('created_at', { ascending: false }),
    (supabase as any).from('deliveries').select('id,order_id,vendor_id,status,courier_provider,courier_reference,driver_name,driver_phone,vehicle_reg,tracking_url,completed_at,updated_at')
      .eq('customer_id', userId).order('created_at', { ascending: false }),
    (supabase as any).from('delivery_estimates').select('order_id,vendor_id,courier_provider').eq('customer_id',userId).not('order_id','is',null),
  ]);
  for (const result of results) if (result.error) throw result.error;
  return buildCustomerShipments(results[0].data || [], results[1].data || [],results[2].data || []);
}
