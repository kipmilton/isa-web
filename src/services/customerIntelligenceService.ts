import { analyticsRpc } from './analyticsService';
export type PlatformFilter = 'all' | 'web' | 'mobile' | 'android' | 'ios';
export function customerIntelligenceArgs(start: string, end: string, platform: PlatformFilter, customer: string | null, offset = 0) {
  const a = new Date(start), b = new Date(end);
  if (!Number.isFinite(+a) || !Number.isFinite(+b) || a >= b || +b - +a > 366 * 86400000) throw new Error('Choose a valid date range of at most 366 days.');
  if (!['all', 'web', 'mobile', 'android', 'ios'].includes(platform)) throw new Error('Invalid platform filter');
  return { p_start: a.toISOString(), p_end: b.toISOString(), p_platform: platform, p_customer: customer, p_offset: Math.max(0, offset) };
}
export async function getCustomerIntelligence(start: string, end: string, platform: PlatformFilter, customer: string | null, offset = 0) {
  const { data, error } = await analyticsRpc('admin_myplug_customer_intelligence', customerIntelligenceArgs(start, end, platform, customer, offset));
  if (error) throw new Error(error.message);
  return data;
}
