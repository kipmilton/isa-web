import { X, Truck } from 'lucide-react';
import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function MyShippingModal({ isOpen, onClose, user }: { isOpen: boolean; onClose: () => void; user: any }) {
  if (!isOpen) return null;
  return <div role="dialog" aria-modal="true" aria-label="My Shipping" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm">
    <div className="fixed inset-x-0 top-12 sm:top-16 bottom-0 mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-t-[2rem] border border-slate-200 bg-white shadow-2xl dark:border-[#3A2F20] dark:bg-[#151109]">
      <header className="flex items-center justify-between border-b p-5"><div className="flex items-center gap-3"><Truck className="h-5 w-5 text-orange-500" /><div><h2 className="font-bold">My Shipping</h2><p className="text-xs text-muted-foreground">Track shipments & rider deliveries</p></div></div><button type="button" onClick={onClose} aria-label="Close Shipping" className="rounded-full bg-slate-100 p-2 dark:bg-[#251E14]"><X className="h-5 w-5" /></button></header>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6"><CustomerShipments userId={user?.id} /></div>
    </div>
  </div>;
}
