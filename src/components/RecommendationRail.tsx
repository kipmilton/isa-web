import { useCallback, useEffect, useRef, useState } from 'react';
import { analytics } from '@/services/analyticsService';
import { getRecommendations, type RecommendationResult, type RecommendedProduct } from '@/services/recommendationService';
import { supabase } from '@/integrations/supabase/client';
import TrackedProduct from './TrackedProduct';

const reasons = { personalized: 'For your interests', trending: 'Trending', new_arrival: 'New arrival', discovery: 'Discover' };
export default function RecommendationRail({ onSelect }: { onSelect: (product: RecommendedProduct) => void }) {
  const [result, setResult] = useState<RecommendationResult | null>(null), [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true); setError('');
    try { const next = await getRecommendations(10); if (current === generation.current) setResult(next); }
    catch (err) { if (current === generation.current) { setResult(null); setError(err instanceof Error ? err.message : 'Recommendations are unavailable.'); } }
    finally { if (current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    let refresh: ReturnType<typeof setTimeout> | undefined;
    const schedule = (event?: Event) => {
      const name = (event as CustomEvent<{ event_name?: string }> | undefined)?.detail?.event_name;
      // Impressions/results must not trigger a recommendation/impression feedback loop.
      if (name && !['search', 'view_item', 'add_to_wishlist', 'remove_from_wishlist', 'add_to_cart', 'remove_from_cart', 'purchase'].includes(name)) return;
      if (refresh) clearTimeout(refresh);
      refresh = setTimeout(() => void load(), 2000);
    };
    void load();
    const { data: auth } = supabase.auth.onAuthStateChange(() => {
      generation.current += 1; setResult(null); schedule();
    });
    const preferenceChanged = () => { generation.current += 1; setResult(null); schedule(); };
    window.addEventListener('myplug:activity', schedule);
    window.addEventListener('myplug:analytics-consent', preferenceChanged);
    const interval = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5 * 60 * 1000);
    return () => {
      generation.current += 1; auth.subscription.unsubscribe(); if (refresh) clearTimeout(refresh); clearInterval(interval);
      window.removeEventListener('myplug:activity', schedule); window.removeEventListener('myplug:analytics-consent', preferenceChanged);
    };
  }, [load]);
  return <section aria-label="Recommended products" className="mx-4 my-6 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Recommended for you</h2><button type="button" disabled={loading} onClick={() => void load()} className="rounded border px-3 py-1 text-sm">{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    {error && <p role="status" className="text-sm">Recommendations are temporarily unavailable.</p>}
    {!error && !loading && !result?.items.length && <p className="text-sm">No eligible products are available right now.</p>}
    <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">{result?.items.map(({ product, source }, index) =>
      <TrackedProduct key={`${result.session_id || result.generated_at}:${product.id}`} id={product.id} recommendationId={result.session_id} source={source} position={index + 1}>
        <button type="button" className="w-40 overflow-hidden rounded-lg border p-2 text-left" onClick={() => {
          analytics.trackRecommendationClick(product.id, result.session_id || undefined, source); onSelect(product);
        }}>
          {product.main_image && <img src={product.main_image} alt={product.name} loading="lazy" className="h-32 w-full rounded object-cover" />}
          <span className="mt-2 block text-xs text-orange-700 dark:text-orange-300">{reasons[source]}</span>
          <span className="block truncate text-sm font-medium">{product.name}</span>
          <span className="block text-sm">{product.currency || 'KES'} {Number(product.price).toLocaleString()}</span>
        </button>
      </TrackedProduct>)}</div>
  </section>;
}
