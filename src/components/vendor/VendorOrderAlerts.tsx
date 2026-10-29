import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useVendorOrders } from '@/hooks/useVendorOrders';
import { awaitingVendor } from '@/lib/vendorOrderMetrics';

const money = (n: any) => `KSh ${Number(n || 0).toLocaleString('en-KE')}`;

export function VendorRecentOrders({ vendorId, onOpenOrders }: { vendorId: string; onOpenOrders?: () => void }) {
  const { orders, isPending, error } = useVendorOrders(vendorId);
  if (isPending || error) return null;

  const pending = orders.filter(awaitingVendor);
  if (!pending.length) return null;

  const count = pending.length;
  const label = count === 1 ? 'You have a new order, check now?' : `You have ${count} new orders, check now?`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenOrders}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpenOrders?.(); }}
      className="my-3 flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border border-orange-300 bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md hover:shadow-lg transition-all cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white shrink-0">
          <Bell className="h-5 w-5 animate-bounce" />
        </span>
        <div className="min-w-0">
          <p className="text-sm sm:text-base font-bold leading-tight truncate">
            {label}
          </p>
          <p className="text-xs text-orange-100 font-medium truncate mt-0.5">
            Order {pending[0]?.order_number} {count > 1 ? `and ${count - 1} more` : ''} · Awaiting your confirmation
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-orange-600 font-bold text-xs shrink-0 shadow-sm hover:bg-orange-50 transition-colors">
        Check Now
        <span aria-hidden="true">→</span>
      </div>
    </div>
  );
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
