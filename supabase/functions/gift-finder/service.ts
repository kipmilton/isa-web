import { eligibleGift, hydrateGiftPicks, rankGifts, reviewGiftPicks } from './recommendations.ts';
import type { GiftAI, GiftProduct, GiftProfile } from './recommendations.ts';

// Public product fields only; never send seller contacts or internal notes to AI.
const PRODUCT_FIELDS = 'id,name,price,currency,main_image,images,main_category,subcategory,sub_subcategory,brand,description,materials,specifications,tags,status,is_active,banned,stock_quantity';
const PAGE_SIZE = 80;
const MAX_CANDIDATES = 240;

export function giftCatalogQuery(supabase: any, profile: GiftProfile) {
  return supabase.from('products').select(PRODUCT_FIELDS)
    .eq('status', 'approved').eq('is_active', true).eq('banned', false)
    .gt('stock_quantity', 0).gte('price', profile.budgetMin).lte('price', profile.budgetMax)
    .or('currency.eq.KES,currency.is.null');
}

export async function findGifts(supabase: any, profile: GiftProfile, getAI: () => Promise<GiftAI>) {
  const candidates: GiftProduct[] = [];
  // Stable pagination, with an explicit work bound. No unfiltered fallback.
  for (let offset = 0; offset < MAX_CANDIDATES; offset += PAGE_SIZE) {
    const { data, error } = await giftCatalogQuery(supabase, profile)
      .order('id', { ascending: true }).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error('Gift catalog query failed');
    const rows = data || [];
    candidates.push(...rows.filter((p: GiftProduct) => eligibleGift(p, profile)));
    if (rows.length < PAGE_SIZE) break;
  }
  if (!candidates.length) return { products: [], giftReasons: [], suggestions: 'No available gifts match this budget right now.' };
  const ai = await getAI();
  const proposed = await rankGifts(profile, candidates, ai);
  const picks = await reviewGiftPicks(profile, proposed, candidates, ai);
  if (!picks.length) return { products: [], giftReasons: [], suggestions: 'No suitable matches were found for this recipient. Try adjusting the interests or budget.' };

  // Inventory and price may change during inference. Recheck every selected ID.
  const { data: fresh, error } = await giftCatalogQuery(supabase, profile).in('id', picks.map(p => p.product_id));
  if (error) throw new Error('Gift availability recheck failed');
  const products = hydrateGiftPicks(picks, fresh || [], profile);
  return {
    products,
    giftReasons: products.map(p => p.gift_reason),
    suggestions: products.length ? 'Selected for this recipient from available products within your budget.'
      : 'The selected gifts are no longer available within this budget. Please try again.',
  };
}
