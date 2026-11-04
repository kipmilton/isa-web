import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export default function VendorStoreReviews({ vendorId }: { vendorId?: string }) {
  const [reviews, setReviews] = useState<any[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let generation = 0;
    setReviews([]);
    setError(false);
    const load = async () => {
      if (!vendorId) return;
      const request = ++generation;
      try {
        const result = await (supabase as any).from('public_vendor_store_reviews')
          .select('id,rating,comment,created_at').eq('vendor_id', vendorId)
          .order('created_at', { ascending: false }).limit(5);
        if (!active || request !== generation) return;
        setError(!!result.error);
        if (!result.error) setReviews(result.data || []);
      } catch { if (active && request === generation) setError(true); }
    };
    void load();
    window.addEventListener('myplug:reviews-updated', load);
    window.addEventListener('focus', load);
    return () => { active = false; window.removeEventListener('myplug:reviews-updated', load); window.removeEventListener('focus', load); };
  }, [vendorId]);
  if (!vendorId) return null;
  return <section className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700" aria-label="Store experience reviews">
    <h3 className="text-sm font-semibold">Store experience reviews</h3>
    {error ? <p role="alert" className="text-sm text-muted-foreground">Could not load store reviews.</p>
      : reviews.length === 0 ? <p className="text-sm text-muted-foreground">No store experience reviews yet.</p>
      : reviews.map(review => <article key={review.id} className="space-y-1 border-t pt-3">
        <p className="text-sm font-semibold text-orange-600" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
        {review.comment && <p className="whitespace-pre-wrap break-words text-sm">{review.comment}</p>}
        <p className="text-xs text-muted-foreground">Verified order · {new Date(review.created_at).toLocaleDateString()}</p>
      </article>)}
  </section>;
}
