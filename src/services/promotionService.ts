import { supabase } from "@/integrations/supabase/client";

export interface Promotion {
  id: string;
  title: string;
  description: string;
  badge_text?: string;
  button_text?: string;
  images: string[];
  product_ids?: string[];
  vendor_id?: string | null;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface CreatePromotionData {
  title: string;
  description: string;
  badge_text?: string;
  button_text?: string;
  images: string[];
  product_ids?: string[];
  vendor_id?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

export const PromotionService = {
  async getAllPromotions(): Promise<Promotion[]> {
    try {
      const { data, error } = await (supabase as any)
        .from("promotions")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading promotions:", error);
        return [];
      }
      return data || [];
    } catch (err) {
      console.error("Exception loading promotions:", err);
      return [];
    }
  },

  async createPromotion(promo: CreatePromotionData): Promise<Promotion | null> {
    try {
      const { data, error } = await (supabase as any)
        .from("promotions")
        .insert([{
          title: promo.title,
          description: promo.description,
          badge_text: promo.badge_text || "Weekend deal",
          button_text: promo.button_text || "Shop now",
          images: promo.images || [],
          product_ids: promo.product_ids || [],
          vendor_id: promo.vendor_id || null,
          is_active: promo.is_active ?? true,
          sort_order: promo.sort_order || 0,
        }])
        .select()
        .single();

      if (error) {
        throw error;
      }
      return data;
    } catch (err) {
      console.error("Error creating promotion:", err);
      throw err;
    }
  },

  async updatePromotion(id: string, updates: Partial<CreatePromotionData>): Promise<Promotion | null> {
    try {
      const { data, error } = await (supabase as any)
        .from("promotions")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }
      return data;
    } catch (err) {
      console.error("Error updating promotion:", err);
      throw err;
    }
  },

  async deletePromotion(id: string): Promise<boolean> {
    try {
      const { error } = await (supabase as any)
        .from("promotions")
        .delete()
        .eq("id", id);

      if (error) {
        throw error;
      }
      return true;
    } catch (err) {
      console.error("Error deleting promotion:", err);
      throw err;
    }
  },

  async getVendors(): Promise<{ id: string; store_name?: string; email?: string; first_name?: string; last_name?: string }[]> {
    try {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id, store_name, email, first_name, last_name, user_type")
        .eq("user_type", "vendor");

      if (error) {
        console.error("Error fetching vendors:", error);
        return [];
      }
      return data || [];
    } catch (e) {
      console.error("Exception fetching vendors:", e);
      return [];
    }
  },

  async getProductsByVendor(vendorId?: string | null): Promise<any[]> {
    try {
      let query = (supabase as any)
        .from("products")
        .select("id, name, price, image_url, images, category, vendor_id, is_active, stock_quantity");

      if (vendorId && vendorId !== "all") {
        query = query.eq("vendor_id", vendorId);
      }

      const { data, error } = await query.order("created_at", { ascending: false }).limit(150);
      if (error) {
        console.error("Error fetching vendor products:", error);
        return [];
      }
      return data || [];
    } catch (e) {
      console.error("Exception fetching vendor products:", e);
      return [];
    }
  }
};
