import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Phone } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

export default function VendorRiderStatus({ orderId }: { orderId?: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => {
    try { const saved = JSON.parse(sessionStorage.getItem('myplug:awaiting-rider-popup') || 'null'); return saved && Date.now() - saved.at < 3600000 && (!orderId || saved.orderId === orderId) ? saved.orderId : null; } catch { return null; }
  });
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const notified = useRef(new Set<string>());
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const result = await (supabase as any).rpc('vendor_delivery_progress', { p_order_id: orderId || null });
      if (alive) { if (result.error) setError('Could not refresh rider details.'); else { setRows(result.data || []); setError(''); } }
    };
    const accepted = (event: Event) => { const id = (event as CustomEvent).detail?.orderId; if (id && (!orderId || id === orderId)) { try { sessionStorage.setItem('myplug:awaiting-rider-popup', JSON.stringify({ orderId: id, at: Date.now() })); } catch { /* The current popup still works without session storage. */ } setActiveId(id); setOpen(false); void refresh(); } };
    void refresh(); const timer = setInterval(refresh, 5000);
    window.addEventListener('myplug:vendor-order-accepted', accepted);
    window.addEventListener('focus', refresh);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('myplug:vendor-order-accepted', accepted); window.removeEventListener('focus', refresh); };
  }, [orderId]);
  const active = rows.find(row => row.order_id === activeId);
  const ready = active?.courier_provider !== 'dhl' && !!active?.delivery_id && !!active?.start_code;
  useEffect(() => { if (ready && active && !notified.current.has(active.delivery_id)) { notified.current.add(active.delivery_id); try { sessionStorage.removeItem('myplug:awaiting-rider-popup'); } catch {} setOpen(true); } }, [ready, active?.delivery_id]);
  const details = (row: any) => <div className="space-y-3"><p className="font-semibold">{row.driver_name || 'Rider details pending'}{row.vehicle_reg ? ` · ${row.vehicle_reg}` : ''}</p>{row.driver_phone && <a className="inline-flex items-center gap-2 text-sm text-teal-700" href={`tel:${row.driver_phone.replace(/[^+\d]/g, '')}`}><Phone className="h-4 w-4" />{row.driver_phone}</a>}<p className="rounded-2xl bg-orange-50 py-5 text-center font-mono text-4xl font-bold tracking-[0.25em] text-orange-600 dark:bg-orange-950/30">{row.start_code}</p><p className="text-xs text-muted-foreground">Give this code to the rider at pickup.</p></div>;
  return <div className="space-y-2">
    {rows.map(row => row.courier_provider==='dhl' ? <div key={row.order_id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-sm"><span>{row.order_number} ? DHL delivery</span><span className="rounded-xl bg-amber-50 px-3 py-2 font-semibold text-amber-900">{['picked_up','in_transit'].includes(row.status)?'With courier':row.delivery_id?'Courier booked':'Collection pending'}</span><p className="w-full text-xs text-muted-foreground">{row.delivery_id?'Follow your parcel updates in Orders.':'Order accepted. MyPlug will arrange courier collection.'}</p></div> : <div key={row.order_id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-sm"><span>{row.order_number} ? {row.delivery_id && row.start_code ? 'Rider assigned' : ['blocked','needs_review'].includes(row.booking_state) ? 'MyPlug is arranging delivery' : 'Assigning you a rider'}</span><button type="button" disabled={!row.delivery_id || !row.start_code} className="inline-flex items-center gap-2 rounded-xl border border-orange-200 px-3 py-2 font-semibold text-orange-600 disabled:cursor-default disabled:opacity-80" onClick={() => { setActiveId(row.order_id); setOpen(true); }}>{row.delivery_id && row.start_code ? 'Rider details' : <><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />{row.booking_state === 'needs_review' ? 'Confirming booking' : row.booking_state === 'blocked' ? 'Awaiting assistance' : 'Assigning you a rider'}</>}</button></div>)}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="rounded-3xl bg-white p-6 dark:bg-[#151109]"><DialogTitle className="flex items-center gap-2">{ready ? <><CheckCircle2 className="text-emerald-500" />Rider assigned</> : <><Loader2 className="h-5 w-5 animate-spin" />{['blocked','needs_review'].includes(active?.booking_state) ? 'Order accepted' : 'Assigning you a rider'}</>}</DialogTitle><DialogDescription>{ready ? active.order_number : ['blocked','needs_review'].includes(active?.booking_state) ? 'MyPlug will arrange delivery. You can keep packaging.' : 'You can keep packaging while we arrange pickup.'}</DialogDescription>{ready && details(active)}{error && <p role="alert" className="text-sm text-red-700">{error}</p>}</DialogContent></Dialog>
  </div>;
}
