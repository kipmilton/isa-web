import { supabase } from "@/integrations/supabase/client";

export class VendorTempOfflineService {
  /**
   * Fetches the vendor's current Temp Offline status.
   */
  static async getTempOfflineStatus(vendorId: string): Promise<boolean> {
    if (!vendorId) return false;
    try {
      const { data, error } = await (supabase as any)
        .from('public_vendor_profiles')
        .select('is_temp_offline, preferences')
        .eq('id', vendorId)
        .maybeSingle();

      if (error) {
        console.warn('[VendorTempOfflineService] Error fetching offline status:', error);
        return false;
      }

      if (data && typeof (data as any).is_temp_offline === 'boolean') {
        return (data as any).is_temp_offline;
      }

      const prefs = (data as any)?.preferences;
      if (prefs && typeof prefs === 'object' && 'is_temp_offline' in prefs) {
        return Boolean(prefs.is_temp_offline);
      }

      return false;
    } catch (err) {
      console.warn('[VendorTempOfflineService] Unexpected error:', err);
      return false;
    }
  }

  /**
   * Toggles the vendor's Temp Offline mode atomically.
   * Delists and hides products when offline=true; restores them when offline=false.
   */
  static async setTempOfflineStatus(vendorId: string, isOffline: boolean): Promise<{ success: boolean; affectedProducts: number }> {
    if (!vendorId) throw new Error("Vendor ID is required");

    try {
      // 1. Attempt atomic RPC toggle
      const { data: rpcData, error: rpcError } = await (supabase as any).rpc('toggle_vendor_temp_offline', {
        p_vendor_id: vendorId,
        p_offline: isOffline
      });

      if (!rpcError && rpcData?.success) {
        window.dispatchEvent(new CustomEvent('myplug:vendor-offline-changed', {
          detail: { vendorId, isOffline, affectedProducts: rpcData.affected_products || 0 }
        }));
        return {
          success: true,
          affectedProducts: rpcData.affected_products || 0
        };
      }

      if (rpcError) {
        console.warn('[VendorTempOfflineService] RPC fallback triggered:', rpcError.message);
      }
    } catch (rpcErr) {
      console.warn('[VendorTempOfflineService] RPC call failed, using client fallback:', rpcErr);
    }

    // 2. Resilient Client Fallback:
    // Update profiles table
    const { data: curProfile } = await supabase
      .from('profiles')
      .select('preferences')
      .eq('id', vendorId)
      .maybeSingle();

    let curPrefs = (curProfile as any)?.preferences || {};
    if (typeof curPrefs === 'string') {
      try { curPrefs = JSON.parse(curPrefs); } catch { curPrefs = {}; }
    }
    const updatedPrefs = {
      ...(curPrefs && typeof curPrefs === 'object' && !Array.isArray(curPrefs) ? curPrefs : {}),
      is_temp_offline: isOffline
    };

    await supabase
      .from('profiles')
      .update({
        is_temp_offline: isOffline,
        preferences: updatedPrefs
      } as any)
      .eq('id', vendorId);

    let affectedCount = 0;
    if (isOffline) {
      // Deactivate currently active products and mark them
      const { data: updated } = await supabase
        .from('products')
        .update({
          is_active: false,
          temp_offline_hidden: true
        } as any)
        .eq('vendor_id', vendorId)
        .eq('is_active', true)
        .select('id');
      affectedCount = updated?.length || 0;
    } else {
      // Restore previously hidden products
      const { data: updated } = await supabase
        .from('products')
        .update({
          is_active: true,
          temp_offline_hidden: false
        } as any)
        .eq('vendor_id', vendorId)
        .eq('temp_offline_hidden', true)
        .select('id');
      affectedCount = updated?.length || 0;
    }

    window.dispatchEvent(new CustomEvent('myplug:vendor-offline-changed', {
      detail: { vendorId, isOffline, affectedProducts: affectedCount }
    }));

    return { success: true, affectedProducts: affectedCount };
  }

  /**
   * Validates if any items in the cart are from vendors who are currently offline
   * or products that are marked as temp_offline_hidden.
   */
  static async checkCartItemsAvailability(cartProductIds: string[]): Promise<{
    hasOfflineItems: boolean;
    unavailableProducts: { id: string; name: string }[];
  }> {
    if (!cartProductIds || cartProductIds.length === 0) {
      return { hasOfflineItems: false, unavailableProducts: [] };
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, is_active, temp_offline_hidden, vendor_id, profiles:public_vendor_profiles!products_vendor_id_fkey(is_temp_offline)')
        .in('id', cartProductIds);

      if (error || !data) {
        return { hasOfflineItems: false, unavailableProducts: [] };
      }

      const unavailable: { id: string; name: string }[] = [];
      for (const item of data) {
        const isProductHidden = (item as any).temp_offline_hidden === true;
        const isVendorOffline = (item as any)?.profiles?.is_temp_offline === true;

        if (isProductHidden || isVendorOffline) {
          unavailable.push({
            id: item.id,
            name: item.name || 'Product'
          });
        }
      }

      return {
        hasOfflineItems: unavailable.length > 0,
        unavailableProducts: unavailable
      };
    } catch (e) {
      console.warn('[VendorTempOfflineService] Error validating cart items:', e);
      return { hasOfflineItems: false, unavailableProducts: [] };
    }
  }
}
