// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface CommissionInfo {
  rate: number;
  plan: 'freemium' | 'premium';
  category_path: string;
  estimated_earnings: number;
  vendor_earnings: number; // Amount vendor will receive after commission
  myplug_commission: number; // Amount MyPlug will take as commission
}

/**
 * Official 2026 Commission Rates Table
 * For any category or subcategory not listed below, the default is 10.0%.
 */
export const COMMISSION_RATES_2026: Record<string, { defaultRate: number; subcategories?: Record<string, number> }> = {
  "Electronics": {
    defaultRate: 10.0,
    subcategories: {
      "Mobile Phones & Tablets": 10.0,
      "Computers, TV & Laptops": 8.0,
      "Computers & Laptops": 8.0,
      "Laptops": 8.0,
      "Desktop Computers": 8.0,
      "Cameras, Audio & Music": 12.0,
      "Audio & Video": 12.0,
      "Gaming": 12.0,
      "Gaming Consoles": 12.0,
      "Gaming Accessories": 12.0,
      "Electronics Accessories": 10.0,
      "Phone Accessories": 10.0,
      "Computer Accessories": 10.0
    }
  },
  "Fashion": {
    defaultRate: 15.0,
    subcategories: {
      "Clothing (Apparel)": 15.0,
      "Men's Clothing": 15.0,
      "Women's Clothing": 15.0,
      "Accessories": 15.0,
      "Jewelry": 15.0,
      "Swimwear": 15.0,
      "Shoes": 15.0
    }
  },
  "Swimwear": {
    defaultRate: 15.0,
    subcategories: {
      "Women's Swimwear": 15.0,
      "Men's Swimwear": 15.0,
      "Kids' Swimwear": 15.0,
      "Accessories": 15.0
    }
  },
  "Home & Living": {
    defaultRate: 15.0,
    subcategories: {
      "Furniture & Décor": 18.0,
      "Furniture": 18.0,
      "Decor": 18.0,
      "Kitchen & Home": 15.0,
      "Kitchen": 15.0,
      "Bedding & Textiles": 15.0,
      "Storage & Organization": 16.0,
      "Home Appliances": 10.0,
      "Small Appliances": 10.0,
      "Solar, Tools & Home Improvement": 12.0,
      "Garden": 12.0
    }
  },
  "Home & Garden": {
    defaultRate: 15.0,
    subcategories: {
      "Furniture": 18.0,
      "Decor": 18.0,
      "Kitchen": 15.0,
      "Garden": 12.0,
      "Home Appliances": 10.0,
      "Storage & Organization": 16.0
    }
  },
  "Sports & Outdoors": {
    defaultRate: 18.0,
    subcategories: {
      "Bulky Sporting Goods": 16.0,
      "Gym Equipment": 16.0,
      "Sporting Goods": 18.0,
      "Fitness": 18.0,
      "Team Sports": 18.0,
      "Outdoor Activities": 18.0,
      "Water Sports": 18.0
    }
  },
  "Books & Media": {
    defaultRate: 10.0,
    subcategories: {
      "Books & Media": 10.0,
      "Books": 10.0,
      "Music": 10.0,
      "Movies & TV": 10.0
    }
  },
  "Toys & Games": {
    defaultRate: 18.0,
    subcategories: {
      "Toys & Games": 18.0,
      "Educational Toys": 18.0,
      "Action Figures": 18.0,
      "Dolls": 18.0,
      "Building Sets": 18.0,
      "Arts & Crafts": 18.0,
      "Outdoor Toys": 18.0
    }
  },
  "Health & Wellness": {
    defaultRate: 18.0,
    subcategories: {
      "Health & Beauty": 18.0,
      "Vitamins & Supplements": 18.0,
      "Medical Devices": 18.0,
      "Fitness Equipment": 18.0,
      "Personal Care": 18.0
    }
  },
  "Baby & Kids": {
    defaultRate: 15.0,
    subcategories: {
      "Kids & Baby": 15.0,
      "Diapers": 15.0,
      "Diapers & Wipes": 15.0,
      "Baby Clothing": 15.0,
      "Kids Clothing": 15.0,
      "Baby Care": 15.0,
      "Baby Gear": 15.0,
      "Toys": 15.0
    }
  },
  "Pet Supplies": {
    defaultRate: 15.0,
    subcategories: {
      "Pet Supplies": 15.0,
      "Dogs": 15.0,
      "Cats": 15.0,
      "Other Pets": 15.0,
      "Pet Accessories": 15.0
    }
  },
  "Beauty & Personal Care": {
    defaultRate: 18.0,
    subcategories: {
      "Makeup & Nail Tools": 15.0,
      "Hair & Beauty Appliances": 15.0,
      "Makeup": 18.0,
      "Hair Extensions": 18.0,
      "Hair Care": 18.0,
      "Fragrances": 18.0,
      "Skincare": 18.0,
      "Personal Care": 18.0
    }
  },
  "Tools & Home Improvement": {
    defaultRate: 12.0,
    subcategories: {
      "Tools": 12.0,
      "Solar": 12.0,
      "Home Improvement": 12.0
    }
  },
  "Travel & Luggage": {
    defaultRate: 15.0,
    subcategories: {
      "Luggage & Travel Bags": 15.0,
      "Bags": 15.0
    }
  },
  "Flowers": {
    defaultRate: 15.0
  },
  "Arts & Crafts": {
    defaultRate: 18.0
  },
  "Gifting": {
    defaultRate: 15.0
  },
  "Wrapping": {
    defaultRate: 10.0
  },
  "Automotive": {
    defaultRate: 10.0
  },
  "Groceries": {
    defaultRate: 10.0
  },
  "Office & Industrial": {
    defaultRate: 10.0
  },
  "Alcoholic Beverages": {
    defaultRate: 10.0
  }
};

export class CommissionService {
  public static readonly DEFAULT_COMMISSION_RATE = 10.0;

  /**
   * Fast synchronous lookup of commission rate by category and subcategory.
   * Returns exact rate from the 2026 table, or 10.0% if unlisted.
   */
  static getCategoryCommissionRate(mainCategory?: string, subcategory?: string): number {
    if (!mainCategory || mainCategory.trim() === '') {
      return this.DEFAULT_COMMISSION_RATE;
    }

    const cleanMain = mainCategory.trim();
    const cleanSub = subcategory?.trim();

    // Direct match on main category
    const categoryConfig = COMMISSION_RATES_2026[cleanMain] || 
      // Case-insensitive / partial match
      Object.entries(COMMISSION_RATES_2026).find(([key]) => key.toLowerCase() === cleanMain.toLowerCase())?.[1];

    if (categoryConfig) {
      if (cleanSub && categoryConfig.subcategories) {
        // Direct subcategory match
        if (categoryConfig.subcategories[cleanSub] !== undefined) {
          return categoryConfig.subcategories[cleanSub];
        }
        // Case-insensitive subcategory match
        const subMatch = Object.entries(categoryConfig.subcategories).find(
          ([key]) => key.toLowerCase() === cleanSub.toLowerCase()
        );
        if (subMatch) {
          return subMatch[1];
        }
      }
      return categoryConfig.defaultRate;
    }

    // Default rate for any unlisted category
    return this.DEFAULT_COMMISSION_RATE;
  }

  // Get vendor's current subscription plan
  static async getVendorSubscriptionPlan(vendorId: string): Promise<'freemium' | 'premium_weekly' | 'premium_monthly' | 'premium_yearly' | 'pro'> {
    try {
      const { data, error } = await supabase
        .from('vendor_subscriptions')
        .select('plan_type')
        .eq('vendor_id', vendorId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) {
        return 'freemium';
      }

      return data.plan_type as 'freemium' | 'premium_weekly' | 'premium_monthly' | 'premium_yearly' | 'pro';
    } catch (error) {
      console.error('Error getting vendor subscription plan:', error);
      return 'freemium';
    }
  }

  // Get commission rate for a specific category and vendor
  static async getCommissionRate(vendorId: string, categoryPath: string): Promise<number> {
    const parts = categoryPath.split('/');
    const mainCategory = parts[0];
    const subcategory = parts[1];

    const baseRate = this.getCategoryCommissionRate(mainCategory, subcategory);

    try {
      const plan = await this.getVendorSubscriptionPlan(vendorId);
      const isPremium = plan === 'pro' || plan === 'premium_weekly' || plan === 'premium_monthly' || plan === 'premium_yearly';

      // If premium, apply discount (or fetch custom database override if configured)
      if (isPremium) {
        return Math.max(3.0, baseRate - 5.0);
      }

      return baseRate;
    } catch {
      return baseRate;
    }
  }

  // Get commission information for a product
  static async getCommissionInfo(vendorId: string, categoryPath: string, price: number): Promise<CommissionInfo> {
    try {
      const plan = await this.getVendorSubscriptionPlan(vendorId);
      const rate = await this.getCommissionRate(vendorId, categoryPath);
      const myplug_commission = (price * rate) / 100;
      const vendor_earnings = price - myplug_commission;

      return {
        rate,
        plan: plan === 'pro' || plan === 'premium_weekly' || plan === 'premium_monthly' || plan === 'premium_yearly' ? 'premium' : 'freemium',
        category_path: categoryPath,
        estimated_earnings: myplug_commission,
        vendor_earnings,
        myplug_commission
      };
    } catch (error) {
      const parts = categoryPath.split('/');
      const rate = this.getCategoryCommissionRate(parts[0], parts[1]);
      const myplug_commission = (price * rate) / 100;
      const vendor_earnings = price - myplug_commission;
      
      return {
        rate,
        plan: 'freemium',
        category_path: categoryPath,
        estimated_earnings: myplug_commission,
        vendor_earnings,
        myplug_commission
      };
    }
  }

  // Build category path from category selections
  static buildCategoryPath(mainCategory: string, subcategory?: string, subSubcategory?: string): string {
    const parts = [mainCategory];
    if (subcategory) parts.push(subcategory);
    if (subSubcategory) parts.push(subSubcategory);
    return parts.join('/');
  }
}
