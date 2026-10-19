import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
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
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Returns are reviewed per item within 24 hours of recorded delivery. Filing a request does not automatically approve a refund or book a collection.</p>
    {error && <div role="alert" className="rounded border border-red-200 p-3 text-sm text-red-700">{error}<div className="mt-2">{supportButton}</div></div>}
    {saved && <p role="status" className="rounded bg-green-50 p-3 text-green-800">Return filed. Your vendor and MyPlug can review it, and email updates have been queued for you and the vendor.</p>}
    {!items.length && !error && <div>No returnable order items were found. Kindly contact support.<div>{supportButton}</div></div>}
    {!!items.length && <>
      <label className="block text-sm font-medium" htmlFor="return-item">Choose the item</label>
      <select id="return-item" className="w-full rounded border bg-background p-2" value={itemId} onChange={e => { setItemId(e.target.value); setSaved(false); setError(''); }}>
        {items.map(item => <option key={item.item_id} value={item.item_id}>{item.product_name} × {item.quantity}</option>)}
      </select>
      {selected?.existing_return_id ? <div className="rounded border p-3 space-y-2">
        <p>Return status: <strong>{selected.status}</strong></p>
        <p className="text-xs break-all">Reference: {selected.existing_return_id}</p>
        {selected.notes && <p>{selected.notes}</p>}
        {selected.status === 'approved' && <p>Support will confirm collection and the refund, replacement or exchange arrangements. Do not send the item before receiving instructions.</p>}
        {selected.status === 'rejected' && <p>This item does not qualify for a return under this decision. Kindly contact support if you need help.</p>}
        {supportButton}
      </div> : !selected?.eligible ? <div className="rounded border border-orange-200 bg-orange-50 p-4 space-y-3">
        <p>{selected?.reason || 'This item does not qualify for a return. Kindly contact support.'}</p>{supportButton}
      </div> : <>
        <label className="block text-sm font-medium" htmlFor="return-reason">Reason</label>
        <select id="return-reason" className="w-full rounded border bg-background p-2" value={reason} onChange={e => setReason(e.target.value)}>
          <option value="">Select a reason</option>
          {['Wrong item received','Received a damaged item','Item missing from package','Quality not as described','Defective product','Size does not fit'].map(value => <option key={value}>{value}</option>)}
        </select>
        <label className="block text-sm font-medium" htmlFor="return-type">Requested resolution</label>
        <select id="return-type" className="w-full rounded border bg-background p-2" value={returnType} onChange={e => setReturnType(e.target.value)}>
          <option value="refund">Refund</option><option value="replacement">Replacement</option><option value="exchange">Exchange</option>
        </select>
        <label className="block text-sm font-medium" htmlFor="return-details">Additional details</label>
        <textarea id="return-details" className="w-full rounded border bg-background p-2" rows={4} value={message} maxLength={4000} onChange={e => setMessage(e.target.value)} />
        <Button disabled={busy || !reason} onClick={() => void submit()}>{busy ? 'Submitting…' : 'File return request'}</Button>
      </>}
    </>}
  </div>;
}
