import { analyticsRpc, flushAnalytics, getAnalyticsInstallation, getAnalyticsPlatform, hasAnalyticsConsent, rememberRecommendationCandidates } from './analyticsService';

export type RecommendedProduct = { id: string; name: string; price: number; currency?: string; main_image?: string; images?: string[]; main_category?: string };
export type RecommendationItem = { product: RecommendedProduct; source: 'personalized' | 'trending' | 'new_arrival' | 'discovery' };
export type RecommendationResult = { session_id: string | null; generated_at: string; personalized: boolean; items: RecommendationItem[] };
export async function registerAssistantRecommendations(ids: string[]) {
  if (!hasAnalyticsConsent() || !ids.length) return;
  const installation = getAnalyticsInstallation();
  const { data, error } = await analyticsRpc('register_myplug_assistant_recommendations', {
    p_product_ids: [...new Set(ids)].slice(0, 24), p_platform: getAnalyticsPlatform(),
    p_installation: installation.id, p_secret: installation.secret, p_consented: true,
  });
  if (!error && typeof data === 'string' && hasAnalyticsConsent() && installation.id === getAnalyticsInstallation().id) rememberRecommendationCandidates(ids, data, 'assistant');
}
export async function getRecommendations(limit = 12, category?: string): Promise<RecommendationResult> {
  // Make newly recorded behavior available to the shared scorer before refreshing.
  await flushAnalytics();
  const consent = hasAnalyticsConsent(), installation = consent ? getAnalyticsInstallation() : null;
  const { data, error } = await analyticsRpc('get_myplug_recommendations', {
    p_platform: getAnalyticsPlatform(), p_installation: installation?.id || null, p_secret: installation?.secret || null,
    p_consented: consent, p_limit: limit, p_category: category || null,
  });
  if (error) throw new Error(error.message);
  if (!data || !Array.isArray((data as RecommendationResult).items)) throw new Error('Invalid recommendation response');
  return data as RecommendationResult;
}
