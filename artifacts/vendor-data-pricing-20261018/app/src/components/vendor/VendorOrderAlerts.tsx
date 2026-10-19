import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useVendorOrders } from '@/hooks/useVendorOrders';
import { awaitingVendor } from '@/lib/vendorOrderMetrics';
const money = (n: any) => `KSh ${Number(n || 0).toLocaleString('en-KE')}`;
export function VendorRecentOrders({ vendorId, onOpenOrders }: { vendorId: string; onOpenOrders?: () => void }) {
  const { orders, isPending, error } = useVendorOrders(vendorId);
  return <section className="my-4 rounded-xl border bg-white p-4 text-slate-900 dark:bg-slate-900 dark:text-white">
    <h2 className="font-semibold">Latest orders</h2>
    {error ? <p role="alert">Orders could not be refreshed. Please try again.</p> : isPending ? <p>Loading orders…</p> : !orders.length ? <p>No paid orders yet.</p> : orders.slice(0, 5).map(o => <button key={o.id} onClick={onOpenOrders} className="block w-full border-b py-3 text-left last:border-0">
      <span className="font-semibold">{o.order_number}</span> · {money(o.total_amount)}
      <span className="block text-sm">{(o.items || []).map((i: any) => `${i.quantity} × ${i.product_name}`).join(', ')}</span>
      <span className="text-xs">{o.status.replaceAll('_', ' ')} · {new Date(o.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Nairobi' })}</span>
    </button>)}
  </section>;
}
export default function VendorOrderAlerts({ vendorId, onOpenOrders, productNotifications = [], onReadProducts }: { vendorId: string; onOpenOrders: () => void; productNotifications?: any[]; onReadProducts?: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const { orders, error } = useVendorOrders(vendorId);
  const pending = orders.filter(awaitingVendor);
  const count = pending.length + productNotifications.filter(n => !n.read).length;
  return <div className="relative">
    <button className="relative rounded-full p-2" aria-label={`Notifications: ${pending.length} orders awaiting acceptance`} onClick={() => { if (!open) void Promise.resolve(onReadProducts?.()).catch(() => {}); setOpen(!open); }}>
      <Bell className="h-6 w-6" />{count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{count}</span>}
    </button>
    {open && <div className="absolute right-0 z-50 mt-2 max-h-96 w-72 overflow-y-auto rounded-xl border bg-white p-4 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-white">
      <h2 className="font-semibold">Notifications</h2>{error && <p role="alert">Order alerts could not be refreshed.</p>}
      {pending.map(o => <button key={o.id} className="block w-full border-b py-3 text-left" onClick={() => { setOpen(false); onOpenOrders(); }}>
        <strong>New order {o.order_number}</strong><span className="block text-sm">{money(o.total_amount)} · Awaiting your acceptance</span>
      </button>)}
      {productNotifications.slice(0, 10).map(n => <p key={n.id} className="border-b py-3 text-sm">{n.message}</p>)}
      {!count && !productNotifications.length && <p className="py-3 text-sm">No new notifications.</p>}
    </div>}
  </div>;
}
