import CustomerHandover from '@/components/delivery/CustomerHandover';
import { useEffect, useId, useState } from 'react';
import { Truck, Package, RefreshCw, Phone, ExternalLink, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { loadCustomerShipments, type CustomerShipment } from '@/services/customerShipmentService';

const stages = [['awaiting_dispatch', 'Booking rider'], ['driver_assigned', 'Rider assigned'], ['driver_arrived', 'At pickup'], ['in_transit', 'On the way'], ['delivered', 'Delivered']];
export default function CustomerShipments({ userId }: { userId?: string }) {
  const [shipments, setShipments] = useState<CustomerShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const channelId = useId();
  useEffect(() => {
    let active = true, running = false;
    setShipments([]); setLoading(true); setError('');
    const refresh = async () => {
      if (!userId) { setLoading(false); return; }
      if (running) return;
      running = true;
      try { const records = await loadCustomerShipments(userId); if (active) { setShipments(records); setError(''); } }
      catch { if (active) setError('Unable to refresh delivery updates. Please try again.'); }
      finally { running = false; if (active) setLoading(false); }
    };
    void refresh();
    if (!userId) return () => { active = false; };
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('myplug:delivery-updated', refresh);
    const channel = supabase.channel(`customer-shipments-${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: `customer_id=eq.${userId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${userId}` }, refresh).subscribe();
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('myplug:delivery-updated', refresh); void supabase.removeChannel(channel); };
  }, [userId, retry, channelId]);
  const money = (amount: number) => `Ksh ${Number(amount).toLocaleString('en-KE')}`;
  return <div className="space-y-4">
    {error && <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}<button className="ml-2 underline" onClick={() => setRetry(value => value + 1)}>Retry</button></div>}
    {loading ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading deliveries…</p> : !shipments.length && !error ? <div className="rounded-3xl border p-8 text-center"><Truck className="mx-auto mb-3 h-8 w-8 text-orange-500" /><p className="font-semibold">No deliveries yet</p><p className="mt-1 text-sm text-muted-foreground">Your paid orders and delivery updates will appear here.</p></div> : null}
    {shipments.map(shipment => {
      const parcelStages=shipment.carrier==='DHL'?stages.map(([key,label])=>[key,key==='awaiting_dispatch'?'Booking courier':key==='driver_assigned'?'Courier booked':label]):stages;
      const progressStatus=shipment.status==='picked_up'?'in_transit':shipment.status==='driver_en_route'?'driver_assigned':shipment.status;
      const index = parcelStages.findIndex(([key]) => key === progressStatus);
      const failed = ['cancelled', 'delivery_cancelled', 'delivery_failed', 'refunded'].includes(shipment.status);
      return <article key={shipment.id} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#3A2F20] dark:bg-[#1A140B]">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><Package className="h-5 w-5 text-orange-500" /><div><h3 className="text-sm font-bold">{shipment.carrier}</h3><p className="text-xs text-muted-foreground">Order #{shipment.order_number}</p></div></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${failed ? 'bg-red-50 text-red-700' : 'bg-orange-50 text-orange-700'}`}>{(parcelStages[index]?.[1] || shipment.status || 'Awaiting rider booking').replace(/_/g, ' ')}</span></div>
        {!failed && <ol className="flex justify-between gap-1 text-center text-[10px] sm:text-xs">{parcelStages.map(([key, label], position) => <li key={key} className={`flex flex-1 flex-col items-center gap-2 ${index >= position ? 'text-emerald-600' : 'text-muted-foreground'}`}><span className={`h-2.5 w-2.5 rounded-full ${index >= position ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`} />{label}</li>)}</ol>}
        {shipment.driver_name && <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-[#251E14]"><p className="font-semibold">Rider: {shipment.driver_name}</p>{shipment.vehicle_reg && <p className="text-xs text-muted-foreground">{shipment.vehicle_reg}</p>}{shipment.driver_phone && <a className="mt-2 inline-flex items-center gap-2 text-teal-700 dark:text-teal-400" href={`tel:${shipment.driver_phone.replace(/[^+\d]/g, '')}`}><Phone className="h-3.5 w-3.5" />{shipment.driver_phone}</a>}</div>}
        <p className="flex items-center gap-2 text-xs text-muted-foreground">{shipment.completed_at ? <><CheckCircle2 className="h-4 w-4 text-emerald-500" />Delivered {new Date(shipment.completed_at).toLocaleString()}</> : shipment.status === 'delivered' ? 'Delivery completed' : 'No confirmed delivery estimate yet.'}</p>
        {shipment.tracking_url && <a href={shipment.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white">Track delivery <ExternalLink className="h-3.5 w-3.5" /></a>}
        {shipment.carrier==='DHL' && shipment.tracking_number && <p className="text-sm font-semibold">Waybill: {shipment.tracking_number}</p>}
        {shipment.carrier!=='DHL' && !shipment.id.startsWith('order-') && <CustomerHandover orderId={shipment.order_id} deliveryId={shipment.id} />}
        <div className="space-y-1 border-t pt-3 text-xs">{shipment.items.map((item, index) => <div key={index} className="flex justify-between gap-3"><span>{item.product_name} × {item.quantity}</span><span>{money(item.unit_price * item.quantity)}</span></div>)}</div>
        {shipment.updated_at && <p className="flex items-center gap-1 text-[10px] text-muted-foreground"><RefreshCw className="h-3 w-3" />Last update {new Date(shipment.updated_at).toLocaleString()}</p>}
      </article>;
    })}
  </div>;
}
