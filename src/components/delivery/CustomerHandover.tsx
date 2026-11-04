import { useEffect, useState } from 'react';
import { Star, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

export default function CustomerHandover({ orderId, deliveryId }: { orderId: string; deliveryId?: string }) {
  const [parcels, setParcels] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [checked, setChecked] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [saved, setSaved] = useState(false);
  const load = async () => {
    const result = await (supabase as any).rpc('customer_delivery_handover', { p_order_id: orderId });
    if (result.error) setLoadError('Could not load rider code.');
    else { setLoadError(''); setParcels((result.data || []).filter((row: any) => (!deliveryId || row.delivery_id === deliveryId) && row.can_confirm && (!row.confirmed || !row.rating))); }
  };
  useEffect(() => { void load(); const timer = setInterval(load, 15000); return () => clearInterval(timer); }, [orderId, deliveryId]);
  const action = async (type: 'confirm' | 'refresh' | 'review') => {
    if (!selected || busy) return;
    setBusy(true); setError('');
    try {
      const result = await supabase.functions.invoke('customer-rider-code', { body: { deliveryId: selected.delivery_id, action: type, confirmed: checked, rating, review } });
      if (result.error) {
        let message = result.error.message;
        try { const details = await (result.error as any).context?.clone().json(); message = details?.error || message; } catch { /* Keep the original error. */ }
        throw new Error(message);
      }
      if (result.data?.error) throw new Error(result.data.error);
      if (type === 'review') {
        if (result.data?.saved !== true) throw new Error('Review was not saved. Please try again.');
        setSaved(true);
        setParcels(prev => prev.filter(p => p.delivery_id !== selected.delivery_id));
        window.dispatchEvent(new Event('myplug:reviews-updated'));
      }
      else {
        setCode(result.data.code);
        setSelected((value: any) => ({ ...value, confirmed: true }));
        setParcels(prev => prev.filter(p => p.delivery_id !== selected.delivery_id));
        await load();
        if (type === 'confirm') {
          window.dispatchEvent(new Event('myplug:return-updated'));
          window.dispatchEvent(new Event('myplug:delivery-updated'));
        }
      }
    } catch (err: any) { setError(err.message || 'Please try again.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (selected?.confirmed && !code) void action('refresh'); }, [selected?.delivery_id]);
  if (!parcels.length && !selected && !loadError) return null;
  return <div className="space-y-2">
    {loadError && <p role="alert" className="text-xs text-muted-foreground">{loadError} <button type="button" className="text-orange-600 underline" onClick={() => void load()}>Retry</button></p>}
    {parcels.map((parcel, index) => <div key={parcel.delivery_id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-900 dark:bg-orange-950/30">
      <span className="text-sm font-semibold">{parcel.confirmed ? 'How was your store experience?' : 'Received your order?'}{parcels.length > 1 ? ` · Parcel ${index + 1}` : ''}</span>
      <button type="button" className="rounded-full bg-[#FF6A00] px-4 py-2 text-sm font-bold text-white" onClick={() => { setSelected(parcel); setChecked(false); setCode(''); setError(''); setRating(parcel.rating || 0); setReview(parcel.review || ''); setSaved(false); }}>{parcel.confirmed ? 'Rate experience' : 'Get rider code'}</button>
    </div>)}
    <Dialog open={!!selected} onOpenChange={open => { if (!open && !busy) { if (selected?.confirmed) window.dispatchEvent(new Event('myplug:delivery-updated')); setSelected(null); } }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-slate-200 bg-white p-5 sm:p-6 dark:border-[#3A2F20] dark:bg-[#151109]">
        <DialogTitle className="text-xl font-bold">{code ? 'Your rider code' : selected?.confirmed ? 'Rider code' : 'Received your order?'}</DialogTitle>
        <DialogDescription>{code ? 'Give this code to your rider.' : selected?.confirmed ? 'Get the latest handover code.' : 'Check your items before confirming.'}</DialogDescription>
        {!code && !selected?.confirmed && <>
          <label className="flex items-start gap-3 rounded-2xl border p-4 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-orange-500" checked={checked} onChange={event => setChecked(event.target.checked)} /><span>I confirm my order is correct and in good condition.</span></label>
          <button type="button" disabled={!checked || busy} onClick={() => void action('confirm')} className="w-full rounded-full bg-[#FF6A00] py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Confirming…' : 'Confirm'}</button>
        </>}
        {(code || selected?.confirmed) && <>
          {code && <p aria-live="polite" className="rounded-2xl bg-orange-50 py-6 text-center font-mono text-5xl font-bold tracking-[0.25em] text-orange-600 dark:bg-orange-950/30">{code}</p>}
          <button type="button" disabled={busy} onClick={() => void action('refresh')} className="flex w-full items-center justify-center gap-2 rounded-full border py-3 text-sm font-semibold disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />Get latest</button>
          <p className="text-center text-xs text-muted-foreground">Code not working? <a className="font-semibold text-orange-600" href="tel:0782009417">Call us: 0782009417</a></p>
          <div className="space-y-3 border-t pt-4"><p className="text-sm font-semibold">How was your experience with this store?</p><p className="text-xs text-muted-foreground">Your feedback will appear in the store's experience reviews.</p><div className="flex gap-2" role="group" aria-label="Delivery rating">{[1,2,3,4,5].map(star => <button key={star} type="button" aria-label={`${star} star${star > 1 ? 's' : ''}`} aria-pressed={rating === star} onClick={() => { setRating(star); setSaved(false); }}><Star className={`h-8 w-8 ${rating >= star ? 'fill-orange-400 text-orange-400' : 'text-slate-300'}`} /></button>)}</div>
            <textarea aria-label="Optional delivery review" maxLength={1000} rows={2} placeholder="Leave a review (optional)" value={review} onChange={event => { setReview(event.target.value); setSaved(false); }} className="w-full rounded-xl border bg-slate-50 p-3 text-sm dark:bg-[#251E14]" />
            <button type="button" disabled={!rating || busy || saved} onClick={() => void action('review')} className="w-full rounded-full bg-[#0F6E56] py-3 text-sm font-semibold text-white disabled:opacity-50">{saved ? 'Thank you!' : 'Send review'}</button>
          </div>
        </>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </DialogContent>
    </Dialog>
  </div>;
}
