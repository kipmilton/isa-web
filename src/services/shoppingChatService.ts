// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

interface ProductQuery {
  query_type: 'product_search';
  filters: {
    main_category?: string;
    sub_category?: string;
    sub_sub_category?: string;
    min_price?: number;
    max_price?: number;
    additional_filters?: Record<string, any>;
  };
  limit: number;
  sort_by: 'price_asc' | 'price_desc' | 'newest' | 'popular';
}

interface UserContext {
  firstName: string;
  adjustedAge: number;
  gender?: string;
  preferredLanguage: string;
  stylePreferences?: string[];
  cartSummary: string;
  likedSummary: string;
}

export class ShoppingChatService {
  static async getUserContext(userId: string): Promise<UserContext> {
    const { data: profile } = await supabase
      .from('profiles')
      .select('first_name, age, gender, preferences')
      .eq('id', userId)
      .single();

    const cartItems: any[] = [];
    const wishlistItems: any[] = [];

    const firstName = profile?.first_name?.split(' ')[0] || 'Customer';
    const baseAge = profile?.age || 25;
    const randomOffset = Math.floor(Math.random() * 11) - 5;
    const adjustedAge = Math.max(18, baseAge + randomOffset);

    const preferences = profile?.preferences as any;
    const stylePreferences = preferences?.style_preferences || [];

    return {
      firstName,
      adjustedAge,
      gender: profile?.gender,
      preferredLanguage: 'English',
      stylePreferences,
      cartSummary: cartItems?.length ? `${cartItems.length} items in cart` : 'Empty cart',
      likedSummary: wishlistItems?.length ? `${wishlistItems.length} liked items` : 'No liked items yet'
    };
  }

  static async queryProducts(productQuery: ProductQuery) {
    let query = supabase
      .from('products')
      .select('*')
      .eq('status', 'approved')
      .eq('is_active', true)
      .eq('banned', false);

    if (productQuery.filters.main_category) {
      const cat = productQuery.filters.main_category;
      const catLower = cat.toLowerCase();
      if (catLower.includes('beauty') || catLower.includes('personal care') || catLower.includes('health')) {
        query = query.in('main_category', [
          'Beauty & Personal Care', 
          'Health & Beauty', 
          'Beauty', 
          'Health and Beauty', 
          'Beauty & Health'
        ]);
      } else {
        query = query.eq('main_category', cat);
      }
    }
    if (productQuery.filters.sub_category) {
      query = query.eq('subcategory', productQuery.filters.sub_category);
    }
    if (productQuery.filters.sub_sub_category) {
      query = query.eq('sub_subcategory', productQuery.filters.sub_sub_category);
    }
    if (productQuery.filters.min_price) {
      query = query.gte('price', productQuery.filters.min_price);
    }
    if (productQuery.filters.max_price) {
      query = query.lte('price', productQuery.filters.max_price);
    }

    if (productQuery.filters.additional_filters?.brand) {
      query = query.eq('brand', productQuery.filters.additional_filters.brand);
    }

    switch (productQuery.sort_by) {
      case 'price_asc':
        query = query.order('price', { ascending: true });
        break;
      case 'price_desc':
        query = query.order('price', { ascending: false });
        break;
      case 'newest':
        query = query.order('created_at', { ascending: false });
        break;
      case 'popular':
        query = query.order('review_count', { ascending: false });
        break;
    }

    query = query.limit(productQuery.limit);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  static extractProductQuery(aiResponse: string): ProductQuery | null {
    const startMarker = 'PRODUCT_QUERY_START';
    const endMarker = 'PRODUCT_QUERY_END';
    
    const startIndex = aiResponse.indexOf(startMarker);
    const endIndex = aiResponse.indexOf(endMarker);
    
    if (startIndex === -1 || endIndex === -1) {
      return null;
    }
    
    const jsonStr = aiResponse.substring(startIndex + startMarker.length, endIndex).trim();
    
    try {
      const query = JSON.parse(jsonStr);
      return query as ProductQuery;
    } catch (error) {
      console.error('Failed to parse product query:', error);
      return null;
    }
  }
}
