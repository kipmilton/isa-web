// @ts-nocheck
import { isElectronicsCategory } from "@/utils/productCondition";
import { supabase } from "@/integrations/supabase/client";
import { Product, ProductAttribute, ProductImage, ProductReview } from "@/types/product";
const sanitizeFilterTerm = (val: string) => (val || '').replace(/[(),"'\\]/g, '').trim();


const SHOP_CARD_COLUMNS =
  'id, name, price, original_price, main_image, images, category, main_category, subcategory, brand, status, is_active, banned, stock_quantity, vendor_id, rating, review_count, created_at, specifications';

const CACHE_TTL_MS = 60_000;
const filteredProductsCache = new Map<string, { data: any[]; ts: number }>();
const singleProductCache = new Map<string, { data: any; ts: number }>();

export class ProductService {
  private static vendorHasLogoColumn = true;

  private static vendorSelect(includeLogo = true) {
    return `
        *,
        vendor:public_vendor_profiles!products_vendor_id_fkey(
          first_name,
          last_name,
          company,
          brand_name,
          ${includeLogo ? 'logo_url,' : ''}
          county
        )
      `;
  }

  private static isMissingLogoColumnError(error: any) {
    const message = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
    return error?.code === '42703' || message.includes('logo_url');
  }

  static async getProductsByVendor(vendorId: string) {
    return await supabase
      .from('products')
      .select(`
        *,
        product_images (
          id,
          image_url,
          display_order,
          is_main_image,
          image_description
        )
      `)
      .eq('vendor_id', vendorId)
      .order('created_at', { ascending: false });
  }

  static async getProducts() {
    return await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });
  }

  static async getCategories() {
    const { data, error } = await supabase
      .from('product_categories')
      .select('name')
      .eq('is_active', true)
      .order('name');
    
    if (error) {
      return { data: [], error };
    }
    
    return { data: data?.map(cat => cat.name) || [], error: null };
  }

  static async createProduct(product: Omit<Product, 'id'>) {
    const payload: any = { ...product };
    if ((payload.category || payload.main_category) && !isElectronicsCategory(payload.category, payload.main_category)) {
      payload.condition = null;
    }
    if ('condition' in payload) {
      payload.specifications = {
        ...(typeof payload.specifications === 'object' && payload.specifications ? payload.specifications : {}),
        condition: payload.condition,
      };
    }
    let res = await supabase
      .from('products')
      .insert([{ 
        ...payload, 
        status: 'pending',
        is_active: false,
        banned: false
      }])
      .select();

    if (res.error && res.error.message && res.error.message.includes('condition')) {
      delete payload.condition;
      res = await supabase
        .from('products')
        .insert([{ 
          ...payload, 
          status: 'pending',
          is_active: false,
          banned: false
        }])
        .select();
    }
    return res;
  }

  static async updateProduct(id: string, updates: Partial<Product>, vendorId?: string) {
    const payload: any = { ...updates };
    if ((payload.category || payload.main_category) && !isElectronicsCategory(payload.category, payload.main_category)) {
      payload.condition = null;
    }
    if (payload.condition || ('condition' in payload && payload.specifications)) {
      payload.specifications = {
        ...(typeof payload.specifications === 'object' && payload.specifications ? payload.specifications : {}),
        condition: payload.condition,
      };
    }
    let query = supabase
      .from('products')
      .update(payload)
      .eq('id', id);
    
    if (vendorId) {
      query = query.eq('vendor_id', vendorId);
    }
    
    let res = await query.select();
    if (res.error && res.error.message && res.error.message.includes('condition')) {
      delete payload.condition;
      let retryQuery = supabase.from('products').update(payload).eq('id', id);
      if (vendorId) retryQuery = retryQuery.eq('vendor_id', vendorId);
      res = await retryQuery.select();
    }
    return res;
  }

  static async deleteProduct(id: string) {
    return await supabase
      .from('products')
      .delete()
      .eq('id', id);
  }

  static async getProduct(id: string) {
    const cached = singleProductCache.get(id);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return { data: cached.data, error: null };
    }

    let result = await supabase
      .from('products')
      .select(this.vendorSelect(this.vendorHasLogoColumn))
      .eq('id', id)
      .single();

    if (result.error && this.vendorHasLogoColumn && this.isMissingLogoColumnError(result.error)) {
      this.vendorHasLogoColumn = false;
      result = await supabase
        .from('products')
        .select(this.vendorSelect(false))
        .eq('id', id)
        .single();
    }

    if (!result.error && result.data) {
      singleProductCache.set(id, { data: result.data, ts: Date.now() });
    }

    return result;
  }

  static getCachedProductsFiltered(category?: string, search?: string): any[] | null {
    const key = `${category || 'All'}::${(search || '').trim().toLowerCase()}`;
    const cached = filteredProductsCache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }
    return null;
  }

  static async getProductsFiltered(category?: string, search?: string) {
    const cacheKey = `${category || 'All'}::${(search || '').trim().toLowerCase()}`;
    const cached = filteredProductsCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }

    let query = supabase
      .from('products')
      .select(SHOP_CARD_COLUMNS)
      .eq('status', 'approved')
      .eq('is_active', true)
      .eq('banned', false)
      .order('created_at', { ascending: false });

    const hasSearch = Boolean(search && search.trim() !== '');

    // Ignore category filter if search is active so search returns all matching products
    if (!hasSearch && category && category !== 'All') {
      const catLower = category.toLowerCase();
      if (catLower.includes('beauty') || catLower.includes('personal care') || catLower.includes('health')) {
        query = query.or('category.in.("Beauty & Personal Care","Health & Beauty","Beauty","Health and Beauty","Beauty & Health","Beauty & Personal care"),main_category.in.("Beauty & Personal Care","Health & Beauty","Beauty")');
      } else if (catLower.includes('home')) {
        query = query.or('category.in.("Home & Living","Home","Home and Living","home"),main_category.in.("Home & Living","Home")');
      } else if (catLower.includes('baby') || catLower.includes('kid')) {
        query = query.or('category.in.("Baby & Kids","Baby","Kids","Baby and Kids"),main_category.in.("Baby & Kids","Baby")');
      } else if (catLower.includes('electronic')) {
        query = query.or('category.ilike.%electronic%,main_category.ilike.%electronic%,category.in.("Accessories","AirPods","Mac","iPhone","Display")');
      } else if (catLower.includes('book')) {
        query = query.or('category.ilike.%book%,main_category.ilike.%book%');
      } else {
        query = query.or(`category.eq.${sanitizeFilterTerm(category)},main_category.eq.${sanitizeFilterTerm(category)}`);
      }
    }
    if (hasSearch) {
      query = query.ilike('name', `%${search.trim()}%`);
    }
    const { data, error } = await query;
    if (error) {
      console.error('Error fetching filtered products:', error);
      throw error;
    }
    const rows = data || [];
    filteredProductsCache.set(cacheKey, { data: rows, ts: Date.now() });
    return rows;
  }

  /**
   * Batched ratings summary: fetches rating counts for many products in 1-2 lightweight queries
   * instead of N*3 per-product review queries.
   */
  static async getProductRatingsSummary(
    productIds: string[]
  ): Promise<Record<string, { rating: number; review_count: number }>> {
    if (!productIds.length) return {};
    const stats: Record<string, { sum: number; count: number }> = {};
    const CHUNK_SIZE = 200;

    const chunks: string[][] = [];
    for (let i = 0; i < productIds.length; i += CHUNK_SIZE) {
      chunks.push(productIds.slice(i, i + CHUNK_SIZE));
    }

    const results = await Promise.all(
      chunks.map((ids) =>
        supabase
          .from('product_reviews')
          .select('product_id, rating')
          .in('product_id', ids)
      )
    );

    for (const { data } of results) {
      if (!Array.isArray(data)) continue;
      for (const row of data as any[]) {
        if (!row.product_id) continue;
        if (!stats[row.product_id]) stats[row.product_id] = { sum: 0, count: 0 };
        stats[row.product_id].sum += Number(row.rating || 0);
        stats[row.product_id].count += 1;
      }
    }

    const summary: Record<string, { rating: number; review_count: number }> = {};
    for (const [pid, { sum, count }] of Object.entries(stats)) {
      summary[pid] = {
        rating: count > 0 ? sum / count : 0,
        review_count: count,
      };
    }
    return summary;
  }

  // Product Attributes Methods
  static async getProductAttributes(productId: string) {
    const { data, error } = await (supabase as any)
      .from('product_attributes')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: true });
    
    if (error) {
      console.error('Error fetching product attributes:', error);
      return [];
    }
    return data || [];
  }

  static async createProductAttributes(productId: string, attributes: Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) {
    const attributesWithProductId = attributes.map(attr => ({
      ...attr,
      product_id: productId
    }));

    return await (supabase as any)
      .from('product_attributes')
      .insert(attributesWithProductId)
      .select();
  }

  static async updateProductAttributes(productId: string, attributes: Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) {
    // Delete existing attributes
    await (supabase as any)
      .from('product_attributes')
      .delete()
      .eq('product_id', productId);

    // Insert new attributes
    return await this.createProductAttributes(productId, attributes);
  }

  // Product Images Methods
  static async getProductImages(productId: string) {
    const { data, error } = await (supabase as any)
      .from('product_images')
      .select('*')
      .eq('product_id', productId)
      .order('display_order', { ascending: true });
    
    if (error) {
      console.error('Error fetching product images:', error);
      return [];
    }
    return data || [];
  }

  static async createProductImages(productId: string, images: Omit<ProductImage, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) {
    const imagesWithProductId = images.map((img, index) => ({
      ...img,
      product_id: productId,
      display_order: index
    }));

    return await (supabase as any)
      .from('product_images')
      .insert(imagesWithProductId)
      .select();
  }

  static async updateProductImages(productId: string, images: Omit<ProductImage, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) {
    // Delete existing images
    await (supabase as any)
      .from('product_images')
      .delete()
      .eq('product_id', productId);

    // Insert new images
    return await this.createProductImages(productId, images);
  }

  // Product Reviews Methods
  static async getProductReviews(productId: string) {
    const { data, error } = await supabase
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('Error fetching product reviews:', error);
      return [];
    }

    const userIds = [...new Set((data || []).map((r: any) => r.user_id || r.customer_id).filter(Boolean))];
    const reviewIds = (data || []).map((r: any) => r.id).filter(Boolean);

    let profilesMap: Record<string, any> = {};
    let repliesMap: Map<string, any> = new Map();

    const [profilesRes, repliesRes] = await Promise.all([
      userIds.length > 0
        ? (supabase as any).rpc('get_reviewer_profiles', { p_user_ids: userIds })
        : Promise.resolve({ data: [] }),
      reviewIds.length > 0
        ? (supabase as any).from('product_review_replies').select('id, review_id, vendor_id, body, is_flagged, created_at, updated_at').in('review_id', reviewIds)
        : Promise.resolve({ data: [] })
    ]);

    if (profilesRes.data) {
      profilesMap = Object.fromEntries(profilesRes.data.map((p: any) => [p.id, p]));
    }
    if (repliesRes.data) {
      repliesMap = new Map((repliesRes.data as any[]).map((reply: any) => [reply.review_id, reply]));
    }

    return (data || []).map((r: any) => ({
      ...r,
      comment: r.comment || r.review_text,
      user: profilesMap[r.user_id || r.customer_id] || null,
      vendor_reply: repliesMap.get(r.id) || null
    }));
  }

  static async createProductReview(review: Omit<ProductReview, 'id' | 'created_at' | 'updated_at'>) {
    const payload = {
      product_id: review.product_id,
      user_id: review.user_id || review.customer_id,
      rating: review.rating,
      comment: review.comment || review.review_text,
      title: review.title || `${review.rating} star review`
    };

    const result = await (supabase as any)
      .from('product_reviews')
      .upsert([{ ...payload, source_order_id: null }], { onConflict: 'product_id,user_id' })
      .select();
    if (result.error) throw result.error;
    if (!result.data?.length) throw new Error('Review was not saved');
    return result;
  }

  static async updateProductReview(id: string, updates: Partial<ProductReview>) {
    const payload: Record<string, any> = {};
    if (typeof updates.rating !== 'undefined') payload.rating = updates.rating;
    if (typeof updates.comment !== 'undefined') payload.comment = updates.comment;
    if (typeof updates.title !== 'undefined') payload.title = updates.title;

    const result = await (supabase as any)
      .from('product_reviews')
      .update({ ...payload, source_order_id: null })
      .eq('id', id)
      .select();
    if (result.error) throw result.error;
    if (!result.data?.length) throw new Error('Review was not saved');
    return result;
  }

  static async deleteProductReview(id: string, userId: string) {
    return await supabase
      .from('product_reviews')
      .delete()
      .eq('id', id)
      .or(`user_id.eq.${sanitizeFilterTerm(userId)},customer_id.eq.${sanitizeFilterTerm(userId)}`);
  }

  static async getUserReview(productId: string, userId: string) {
    const { data, error } = await supabase
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .or(`user_id.eq.${sanitizeFilterTerm(userId)},customer_id.eq.${sanitizeFilterTerm(userId)}`)
      .maybeSingle();
    
    if (error && error.code !== 'PGRST116') { // PGRST116 is "not found"
      console.error('Error fetching user review:', error);
      return null;
    }
    if (!data) return null;
    return {
      ...data,
      comment: data.comment || data.review_text
    };
  }

  static async fetchNotificationsByVendor(vendorId: string) {
    return await supabase
      .from('notifications')
      .select('*')
      .eq('vendor_id', vendorId)
      .order('created_at', { ascending: false });
  }

  static async markNotificationAsRead(notificationId: string) {
    return await supabase
      .from('notifications')
      .update({ read: true, updated_at: new Date().toISOString() })
      .eq('id', notificationId);
  }

  static async createNotification({ product_id, vendor_id, type, message }: { product_id: string, vendor_id: string, type: string, message: string }) {
    return await supabase
      .from('notifications')
      .insert([{ product_id, vendor_id, type, message, read: false }]);
  }

  static async getSimilarProducts(productId: string, subcategory?: string, category?: string) {
    let targetSubcategory = subcategory;
    let targetCategory = category;

    if (!targetSubcategory && !targetCategory) {
      const { data: currentProduct, error: productError } = await supabase
        .from('products')
        .select('subcategory, category')
        .eq('id', productId)
        .single();

      if (productError || !currentProduct) {
        console.error('Error fetching current product:', productError);
        return [];
      }
      targetSubcategory = currentProduct.subcategory;
      targetCategory = currentProduct.category;
    }

    // Fetch products with same subcategory (if available) or same category
    let query = supabase
      .from('products')
      .select(SHOP_CARD_COLUMNS)
      .neq('id', productId)
      .eq('status', 'approved')
      .eq('is_active', true)
      .eq('banned', false)
      .limit(12);

    if (targetSubcategory) {
      query = query.eq('subcategory', targetSubcategory);
    } else if (targetCategory) {
      query = query.eq('category', targetCategory);
    }

    const { data, error } = await query;
    
    if (error) {
      console.error('Error fetching similar products:', error);
      return [];
    }
    
    return data || [];
  }
}
