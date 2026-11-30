import { supabase } from '@/integrations/supabase/client';

const PENDING_PROMO_KEY = 'myplug_pending_promo';

export interface LaunchCampaignStatus {
  active: boolean;
  code: string;
  discount_percent: number;
  expires_at: string | null;
}

export interface PromoValidationResult {
  valid: boolean;
  code?: string;
  discount_percent?: number;
  discount_amount?: number;
  max_discount_kes?: number | null;
  message: string;
}

export const PromoCodeService = {
  rememberPromoCode(code: string) {
    try {
      const normalized = code.trim().toUpperCase();
      if (normalized) sessionStorage.setItem(PENDING_PROMO_KEY, normalized);
    } catch {
      /* Storage may be unavailable. */
    }
  },

  getRememberedPromoCode(): string {
    try {
      return sessionStorage.getItem(PENDING_PROMO_KEY) || '';
    } catch {
      return '';
    }
  },

  clearRememberedPromoCode() {
    try {
      sessionStorage.removeItem(PENDING_PROMO_KEY);
    } catch {
      /* Ignore. */
    }
  },

  async getLaunchCampaignStatus(slug = 'launch'): Promise<LaunchCampaignStatus> {
    try {
      const { data, error } = await (supabase as any).rpc('get_launch_campaign_status', { p_slug: slug });
      if (error || !data) {
        return { active: true, code: 'MYPLUG5', discount_percent: 5, expires_at: null };
      }
      return {
        active: Boolean(data.active),
        code: String(data.code || 'MYPLUG5'),
        discount_percent: Number(data.discount_percent || 5),
        expires_at: data.expires_at ?? null,
      };
    } catch {
      return { active: true, code: 'MYPLUG5', discount_percent: 5, expires_at: null };
    }
  },

  async validatePromoCode(code: string, subtotal: number): Promise<PromoValidationResult> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      return { valid: false, message: 'Enter a promo code.' };
    }
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return { valid: false, message: 'Your cart is empty.' };
    }
    try {
      const { data, error } = await (supabase as any).rpc('validate_promo_code', {
        p_code: normalized,
        p_subtotal: Math.round(subtotal * 100) / 100,
      });
      if (error) {
        return { valid: false, message: error.message || 'Could not validate promo code.' };
      }
      return {
        valid: Boolean(data?.valid),
        code: data?.code,
        discount_percent: data?.discount_percent != null ? Number(data.discount_percent) : undefined,
        // Display estimate only. The server verifies the final discount against catalog prices.
        discount_amount: data?.valid
          ? Math.min(
              Math.max(0, Math.round(subtotal * Number(data.discount_percent || 0)) / 100),
              data?.max_discount_kes != null ? Number(data.max_discount_kes) : Number.POSITIVE_INFINITY,
              Math.max(0, subtotal - 1),
            )
          : undefined,
        max_discount_kes: data?.max_discount_kes != null ? Number(data.max_discount_kes) : null,
        message: String(data?.message || (data?.valid ? 'Promo code applied!' : 'Invalid promo code.')),
      };
    } catch (err: any) {
      return { valid: false, message: err?.message || 'Could not validate promo code.' };
    }
  },
};
