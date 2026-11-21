import { supabase } from "@/integrations/supabase/client";

export const PROMOTION_CATEGORIES = [
  "Fashion",
  "Electronics",
  "Beauty & Personal Care",
  "Swimwear",
  "Home & Living",
  "Baby & Kids",
] as const;

export interface Promotion {
  id: string;
  title: string;
  description: string;
  badge_text?: string;
  button_text?: string;
  images: string[];
  product_ids?: string[];
  category?: string | null;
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
  category?: string | null;
  vendor_id?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

export const DEFAULT_PROMOTIONS: Promotion[] = [
  {
    id: "default-promo-1",
    badge_text: "Weekend deal",
    title: "20% off swimwear this week only",
    description: "Upgrade your wardrobe with premium swimwear sets, beach shorts, and accessories for the season.",
    button_text: "Shop now",
    category: "Swimwear",
    images: [
      "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1590402494682-cd3fb53b1f70?auto=format&fit=crop&w=600&q=80",
    ],
    product_ids: [],
    is_active: true,
    sort_order: 0,
  },
  {
    id: "default-promo-2",
    badge_text: "Flash Sale",
    title: "Trending Electronics & Gadgets",
    description: "Save up to 30% on wireless earbuds, smartwatches, and premium audio essentials.",
    button_text: "Explore Deals",
    category: "Electronics",
    images: [
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=600&q=80",
    ],
    product_ids: [],
    is_active: true,
    sort_order: 1,
  },
];

export const PromotionService = {
  async getActivePromotions(): Promise<Promotion[]> {
    try {
      const { data, error } = await (supabase as any)
        .from("promotions")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Could not fetch promotions from database, using fallback:", error.message);
        return DEFAULT_PROMOTIONS;
      }

      if (!data || data.length === 0) {
        return DEFAULT_PROMOTIONS;
      }

      return data.map((item: any) => ({
        id: item.id,
        title: item.title || "Special Deal",
        description: item.description || "",
        badge_text: item.badge_text || "Featured Deal",
        button_text: item.button_text || "Shop now",
        images: Array.isArray(item.images) && item.images.length > 0 ? item.images : DEFAULT_PROMOTIONS[0].images,
        product_ids: Array.isArray(item.product_ids) ? item.product_ids : [],
        category: item.category || null,
        vendor_id: item.vendor_id || null,
        is_active: item.is_active !== false,
        sort_order: item.sort_order || 0,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }));
    } catch (err) {
      console.warn("Error fetching promotions:", err);
      return DEFAULT_PROMOTIONS;
    }
  },

  async getPromotionProducts(productIds: string[]): Promise<any[]> {
    if (!productIds || productIds.length === 0) return [];
    try {
      const { data, error } = await (supabase as any)
        .from("products")
        .select("*")
        .in("id", productIds)
        .eq("is_active", true);

      if (error) {
        console.error("Error fetching promo products:", error);
        return [];
      }
      return data || [];
    } catch (e) {
      console.error("Exception fetching promo products:", e);
      return [];
    }
  },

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
          category: promo.category || null,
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
