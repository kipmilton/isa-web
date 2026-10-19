import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Package, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ReturnOption { item_id: string; product_id: string; product_name: string; quantity: number; eligible: boolean; reason?: string; existing_return_id?: string; status?: string; notes?: string }
export default function ReturnRequestPanel({ orderId, onSuccess, supportButton }: { orderId: string; onSuccess?: () => void; supportButton: ReactNode }) {
  const [items, setItems] = useState<ReturnOption[]>([]);
  const [itemId, setItemId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [returnType, setReturnType] = useState('refund');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const load = async () => {
    setLoading(true); setError('');
    try {
    const { data, error } = await (supabase as any).rpc('return_item_options', { p_order_id: orderId });
    if (error) setError(error.message);
    else { const rows = Array.isArray(data) ? data : []; setItems(rows); setItemId(current => rows.some((r: ReturnOption) => r.item_id === current) ? current : rows[0]?.item_id || ''); }
    } catch { setError('Unable to check eligibility. Kindly contact support or try again.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [orderId]);
  const selected = items.find(item => item.item_id === itemId);
  const submit = async () => {
    if (!selected?.eligible || !reason.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const { error } = await (supabase as any).rpc('file_item_return', {
        p_order_id: orderId, p_item_id: itemId, p_reason: reason.trim(), p_message: message.trim(), p_return_type: returnType,
      });
      if (error) throw error;
      setSaved(true); window.dispatchEvent(new Event('myplug:return-updated')); await load(); onSuccess?.();
    } catch (e: any) { setError(e.message || 'Unable to file the return. Kindly contact support.'); }
    finally { setBusy(false); }
  };
  if (loading) return <p role="status">Checking return eligibility…</p>;
  return <div className="space-y-5 text-sm">
    <div className="flex items-center gap-3"><div className="rounded-2xl bg-orange-50 p-3 text-orange-500 dark:bg-orange-950/40"><RotateCcw className="h-5 w-5" /></div><div><h3 className="font-bold">Let’s make it right</h3><p className="text-xs text-muted-foreground">Choose your item and tell us what happened.</p></div></div>
    <p className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-muted-foreground dark:bg-[#251E14]">Request a return within 24 hours of delivery. We’ll review your request and confirm the next steps before any refund or collection.</p>
    {error && <div role="alert" className="rounded border border-red-200 p-3 text-sm text-red-700">{error}<div className="mt-2">{supportButton}</div></div>}
    {saved && <p role="status" className="rounded-2xl bg-green-50 p-4 text-green-800 dark:bg-green-950/30 dark:text-green-300">Return filed. Your vendor and MyPlug can review it, and email updates have been queued for you and the vendor.</p>}
    {!items.length && !error && <div>No returnable order items were found. Kindly contact support.<div>{supportButton}</div></div>}
    {!!items.length && <>
      <label className="block text-sm font-medium" htmlFor="return-item">Choose the item</label>
      <select id="return-item" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 dark:border-[#3A2F20] dark:bg-[#251E14]" value={itemId} onChange={e => { setItemId(e.target.value); setSaved(false); setError(''); }}>
        {items.map(item => <option key={item.item_id} value={item.item_id}>{item.product_name} × {item.quantity}</option>)}
      </select>
      {selected?.existing_return_id ? <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3 dark:border-teal-900 dark:bg-teal-950/20">
        <p>Return status: <strong>{selected.status}</strong></p>
        <p className="text-xs break-all">Reference: {selected.existing_return_id}</p>
        {selected.notes && <p>{selected.notes}</p>}
        {selected.status === 'approved' && <p>Support will confirm collection and the refund, replacement or exchange arrangements. Do not send the item before receiving instructions.</p>}
        {selected.status === 'rejected' && <p>This item does not qualify for a return under this decision. Kindly contact support if you need help.</p>}
        {supportButton}
      </div> : !selected?.eligible ? <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 space-y-3 dark:border-orange-900 dark:bg-orange-950/30">
        <p>{selected?.reason || 'This item does not qualify for a return. Kindly contact support.'}</p>{supportButton}
      </div> : <>
        <label className="block text-sm font-medium" htmlFor="return-reason">Reason</label>
        <select id="return-reason" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 dark:border-[#3A2F20] dark:bg-[#251E14]" value={reason} onChange={e => setReason(e.target.value)}>
          <option value="">Select a reason</option>
          {['Wrong item received','Received a damaged item','Item missing from package','Quality not as described','Defective product','Size does not fit'].map(value => <option key={value}>{value}</option>)}
        </select>
        <label className="block text-sm font-medium" htmlFor="return-type">Requested resolution</label>
        <select id="return-type" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 dark:border-[#3A2F20] dark:bg-[#251E14]" value={returnType} onChange={e => setReturnType(e.target.value)}>
          <option value="refund">Refund</option><option value="replacement">Replacement</option><option value="exchange">Exchange</option>
        </select>
        <label className="block text-sm font-medium" htmlFor="return-details">Additional details</label>
        <textarea id="return-details" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 dark:border-[#3A2F20] dark:bg-[#251E14]" rows={4} value={message} maxLength={4000} onChange={e => setMessage(e.target.value)} />
        <Button className="w-full rounded-full bg-[#FF6A00] py-6 font-semibold text-white hover:bg-[#E05D00] disabled:opacity-50" disabled={busy || !reason} onClick={() => void submit()}>{busy ? 'Submitting…' : 'File return request'}</Button>
      </>}
    </>}
  </div>;
}
