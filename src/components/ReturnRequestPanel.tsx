import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ReturnOption { item_id: string; product_id: string; product_name: string; quantity: number; eligible: boolean; reason?: string; existing_return_id?: string; status?: string; notes?: string }
export default function ReturnRequestPanel({ orderId, onSuccess, supportButton }: { orderId: string; onSuccess?: () => void; supportButton: ReactNode }) {
  const [collections, setCollections] = useState<any[]>([]);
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
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const { data, error } = await (supabase as any).rpc('return_collection_list');
      if (active && !error) setCollections((data || []).filter((row: any) => row.order_id === orderId));
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    return () => { active = false; clearInterval(timer); };
  }, [orderId]);
  const selectedItem = items.find(item => item.item_id === itemId);
  const collection = collections.find(row => row.return_id === selectedItem?.existing_return_id);
  const selected = selectedItem ? {...selectedItem, status: collection?.status || selectedItem.status} : undefined;
  const downloadLabel = async () => {
    setBusy(true); setError('');
    try {
      const {data,error} = await supabase.functions.invoke('dhl-label', {body:{returnId: selected?.existing_return_id}});
      if(error || !data?.content) throw new Error('Unable to download the return label. Please contact support.');
      const bytes = Uint8Array.from(atob(data.content), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      const link = document.createElement('a'); link.href = url; link.download = data.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch(e:any) {setError(e.message || 'Unable to download label');}
    finally {setBusy(false);}
  };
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
    {saved && <p role="status" className="rounded-2xl bg-green-50 p-4 text-green-800 dark:bg-green-950/30 dark:text-green-300">Return requested. Admin will review it before booking collection. Your refund will reach your wallet after the vendor confirms receipt.</p>}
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
        {selected.status === 'pending' && <p>Awaiting admin approval. Collection has not been booked.</p>}
        {selected.status === 'approved' && <p>Admin approved your return. Collection: {collection?.collection_state || 'being arranged'}. {collection?.courier_provider === 'dhl' ? 'Use your DHL return waybill for collection.' : collection?.courier_provider === 'fargo' ? 'Drop off your package at the nearest Fargo Courier branch with your waybill number, or await Fargo collection.' : 'Give the pickup code to the rider when handing over your item.'} Refunds are credited after the vendor confirms receipt.</p>}
        {collection?.tracking_reference && <p>{collection?.courier_provider === 'fargo' ? 'Fargo Courier return tracking: ' : 'DHL return tracking: '}<a className="underline font-semibold text-orange-600" href={collection?.tracking_url || (collection?.courier_provider === 'fargo' ? 'https://www.fargocourier.co.ke/tracking?waybill=' + encodeURIComponent(collection.tracking_reference) : 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=' + encodeURIComponent(collection.tracking_reference))} target="_blank" rel="noopener noreferrer">{collection.tracking_reference}</a></p>}
        {collection?.tracking_reference && <Button variant="outline" disabled={busy} onClick={() => void downloadLabel()}>Download DHL return label</Button>}
        {collection?.start_code && ['approved','completed'].includes(selected.status || '') && !collection?.received_at && (
          <div className="space-y-1.5">
            <p>Return pickup code: <strong className="font-mono text-base tracking-wider">{collection.start_code}</strong></p>
            <p className="text-xs text-muted-foreground">Give this code to the rider. The drop-off location only displays on the rider's screen after starting the trip with this code.</p>
          </div>
        )}
        {collection?.last_error && <p>Collection needs support assistance. Please contact support for the next steps.</p>}
        {selected.status === 'completed' && <p>Return completed. {collection?.collection_state === 'not_required' ? 'No courier collection was requested.' : !collection?.received_at ? `Physical collection: ${collection?.collection_state || 'being arranged'}.` : 'Vendor receipt confirmed.'} {collection?.refund_amount ? `KSh ${Number(collection.refund_amount).toLocaleString()} credited to your wallet.` : ''}</p>}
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
