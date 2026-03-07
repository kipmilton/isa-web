// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface DeliveryCostConfig {
  base_cost: number;
  county_cost: number;
  constituency_cost: number;
  ward_cost: number;
  ward_applicable_counties: string[];
  fast_delivery_counties: string[];
  fast_delivery_hours: number;
  standard_delivery_hours: number;
}

export interface LocationInfo {
  county: string;
  constituency?: string;
  ward?: string;
}

export interface DeliveryCostCalculation {
  baseCost: number;
  countyCost: number;
  constituencyCost: number;
  wardCost: number;
  totalCost: number;
  isCountyDifferent: boolean;
  isConstituencyDifferent: boolean;
  isWardDifferent: boolean;
  isWardApplicable: boolean;
  deliveryTimeHours: number;
  deliveryTimeMessage: string;
  breakdown: {
    base: number;
    county: number;
    constituency: number;
    ward: number;
  };
}

// Default config if database fetch fails
const DEFAULT_CONFIG: DeliveryCostConfig = {
  base_cost: 200,
  county_cost: 100,
  constituency_cost: 50,
  ward_cost: 25,
  ward_applicable_counties: ['Nairobi', 'Kiambu', 'Machakos', 'Kajiado'],
  fast_delivery_counties: ['Nairobi', 'Kiambu', 'Machakos', 'Kajiado'],
  fast_delivery_hours: 24,
  standard_delivery_hours: 72
};

export class DeliveryCostService {
  private static configCache: DeliveryCostConfig | null = null;
  private static configCacheTime: number = 0;
  private static CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  /**
   * Fetch delivery cost configuration from database
   */
  static async getConfig(): Promise<DeliveryCostConfig> {
    // Return cached config if valid
    if (this.configCache && Date.now() - this.configCacheTime < this.CACHE_DURATION) {
      return this.configCache;
    }

    try {
      const { data, error } = await supabase
        .from('delivery_costs_config')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) {
        console.warn('Failed to fetch delivery config, using defaults:', error);
        return DEFAULT_CONFIG;
      }

      this.configCache = {
        base_cost: Number(data.base_cost) || DEFAULT_CONFIG.base_cost,
        county_cost: Number(data.county_cost) || DEFAULT_CONFIG.county_cost,
        constituency_cost: Number(data.constituency_cost) || DEFAULT_CONFIG.constituency_cost,
        ward_cost: Number(data.ward_cost) || DEFAULT_CONFIG.ward_cost,
        ward_applicable_counties: data.ward_applicable_counties || DEFAULT_CONFIG.ward_applicable_counties,
        fast_delivery_counties: data.fast_delivery_counties || DEFAULT_CONFIG.fast_delivery_counties,
        fast_delivery_hours: data.fast_delivery_hours || DEFAULT_CONFIG.fast_delivery_hours,
        standard_delivery_hours: data.standard_delivery_hours || DEFAULT_CONFIG.standard_delivery_hours
      };
      this.configCacheTime = Date.now();

      return this.configCache;
    } catch (error) {
      console.error('Error fetching delivery config:', error);
      return DEFAULT_CONFIG;
    }
  }

  /**
   * Calculate delivery cost between two locations using fixed rates
   * Formula: Total = Base + County(if different) + Constituency(if different) + Ward(if different & applicable)
   */
  static async calculateDeliveryCost(
    fromLocation: LocationInfo,
    toLocation: LocationInfo
  ): Promise<DeliveryCostCalculation> {
    const config = await this.getConfig();

    // Normalize location strings for comparison
    const normalize = (str?: string) => (str || '').toLowerCase().trim();

    // Check if locations are different
    const isCountyDifferent = normalize(fromLocation.county) !== normalize(toLocation.county);
    const isConstituencyDifferent = normalize(fromLocation.constituency) !== normalize(toLocation.constituency);
    
    // Ward cost only applies in the 4 specific counties
    const isWardApplicable = config.ward_applicable_counties.some(
      county => normalize(county) === normalize(toLocation.county)
    );
    
    const isWardDifferent = isWardApplicable && 
      fromLocation.ward && toLocation.ward &&
      normalize(fromLocation.ward) !== normalize(toLocation.ward);

    // Calculate costs using fixed rates
    const baseCost = config.base_cost;
    const countyCost = isCountyDifferent ? config.county_cost : 0;
    const constituencyCost = isConstituencyDifferent ? config.constituency_cost : 0;
    const wardCost = isWardDifferent ? config.ward_cost : 0;
    
    const totalCost = baseCost + countyCost + constituencyCost + wardCost;

    // Determine delivery time based on customer's county
    const isFastDelivery = config.fast_delivery_counties.some(
      county => normalize(county) === normalize(toLocation.county)
    );
    const deliveryTimeHours = isFastDelivery ? config.fast_delivery_hours : config.standard_delivery_hours;
    const deliveryTimeMessage = isFastDelivery 
      ? `Delivery within ${config.fast_delivery_hours} hours`
      : `Delivery within ${config.standard_delivery_hours} hours depending on your location`;

    return {
      baseCost,
      countyCost,
      constituencyCost,
      wardCost,
      totalCost,
      isCountyDifferent,
      isConstituencyDifferent,
      isWardDifferent: !!isWardDifferent,
      isWardApplicable,
      deliveryTimeHours,
      deliveryTimeMessage,
      breakdown: {
        base: baseCost,
        county: countyCost,
        constituency: constituencyCost,
        ward: wardCost
      }
    };
  }

  /**
   * Calculate delivery cost for a product to a customer location
   */
  static async calculateProductDeliveryCost(
    productId: string,
    customerLocation: LocationInfo
  ): Promise<DeliveryCostCalculation | null> {
    try {
      // Get product pickup location and vendor profile
      const { data: product } = await supabase
        .from('products')
        .select(`
          pickup_county, 
          pickup_constituency, 
          pickup_ward,
          vendor_id,
          profiles:vendor_id (county, constituency, ward)
        `)
        .eq('id', productId)
        .single();

      if (!product) {
        return null;
      }

      const vendorProfile = product.profiles as { county?: string; constituency?: string; ward?: string } | null;

      // Use product pickup location if available, otherwise vendor profile location
      const pickupLocation: LocationInfo = {
        county: product.pickup_county || vendorProfile?.county || '',
        constituency: product.pickup_constituency || vendorProfile?.constituency || undefined,
        ward: product.pickup_ward || vendorProfile?.ward || undefined
      };

      return await this.calculateDeliveryCost(pickupLocation, customerLocation);
    } catch (error) {
      console.error('Error calculating product delivery cost:', error);
      return null;
    }
  }

  /**
   * Calculate delivery costs for multiple products, grouping by vendor
   * Only charges delivery fee once per vendor
   */
  static async calculateVendorGroupedDeliveryCosts(
    cartItems: Array<{ product: { id: string; vendor_id?: string; name: string; price?: number } }>,
    customerLocation: LocationInfo
  ): Promise<{
    vendorGroups: Array<{
      vendorId: string;
      vendorName?: string;
      vendorLocation?: LocationInfo;
      products: Array<{ product: { id: string; name: string; price?: number } }>;
      deliveryCost: DeliveryCostCalculation;
    }>;
    totalDeliveryCost: number;
    deliveryTimeHours: number;
    deliveryTimeMessage: string;
  }> {
    try {
      const config = await this.getConfig();

      // Group cart items by vendor
      const vendorGroups = new Map<string, Array<{ product: { id: string; name: string; price?: number; vendor_id?: string } }>>();
      
      for (const item of cartItems) {
        const vendorId = item.product.vendor_id || 'unknown';
        if (!vendorGroups.has(vendorId)) {
          vendorGroups.set(vendorId, []);
        }
        vendorGroups.get(vendorId)!.push(item);
      }

      // Calculate delivery cost for each vendor group
      const vendorDeliveryCosts = await Promise.all(
        Array.from(vendorGroups.entries()).map(async ([vendorId, products]) => {
          // Use the first product from the vendor to calculate delivery cost
          const firstProduct = products[0];
          const deliveryCost = await this.calculateProductDeliveryCost(
            firstProduct.product.id,
            customerLocation
          );

          // Get vendor info
          let vendorName: string | undefined;
          let vendorLocation: LocationInfo | undefined;
          
          if (vendorId !== 'unknown') {
            try {
              const { data: vendor } = await supabase
                .from('profiles')
                .select('first_name, last_name, brand_name, county, constituency, ward')
                .eq('id', vendorId)
                .single();
              
              if (vendor) {
                vendorName = vendor.brand_name || 
                  `${vendor.first_name || ''} ${vendor.last_name || ''}`.trim() || 
                  'Vendor';
                vendorLocation = {
                  county: vendor.county || '',
                  constituency: vendor.constituency || undefined,
                  ward: vendor.ward || undefined
                };
              }
            } catch (error) {
              console.error('Error fetching vendor info:', error);
            }
          }

          return {
            vendorId,
            vendorName: vendorName || 'Unknown Vendor',
            vendorLocation,
            products,
            deliveryCost: deliveryCost || {
              baseCost: config.base_cost,
              countyCost: 0,
              constituencyCost: 0,
              wardCost: 0,
              totalCost: config.base_cost,
              isCountyDifferent: false,
              isConstituencyDifferent: false,
              isWardDifferent: false,
              isWardApplicable: false,
              deliveryTimeHours: config.standard_delivery_hours,
              deliveryTimeMessage: `Delivery within ${config.standard_delivery_hours} hours depending on your location`,
              breakdown: { base: config.base_cost, county: 0, constituency: 0, ward: 0 }
            }
          };
        })
      );

      const totalDeliveryCost = vendorDeliveryCosts.reduce(
        (sum, group) => sum + group.deliveryCost.totalCost, 
        0
      );

      // Determine overall delivery time based on customer location
      const isFastDelivery = config.fast_delivery_counties.some(
        county => county.toLowerCase() === customerLocation.county?.toLowerCase()
      );
      const deliveryTimeHours = isFastDelivery ? config.fast_delivery_hours : config.standard_delivery_hours;
      const deliveryTimeMessage = isFastDelivery 
        ? `Delivery within ${config.fast_delivery_hours} hours`
        : `Delivery within ${config.standard_delivery_hours} hours depending on your location`;

      return {
        vendorGroups: vendorDeliveryCosts,
        totalDeliveryCost,
        deliveryTimeHours,
        deliveryTimeMessage
      };
    } catch (error) {
      console.error('Error calculating vendor grouped delivery costs:', error);
      // Return fallback structure
      return {
        vendorGroups: [],
        totalDeliveryCost: 0,
        deliveryTimeHours: 72,
        deliveryTimeMessage: 'Delivery within 72 hours depending on your location'
      };
    }
  }

  /**
   * Get all counties for location selection
   */
  static async getCounties(): Promise<Array<{id: string, name: string, is_hotspot: boolean, has_ward_data?: boolean}>> {
    try {
      const { data, error } = await supabase
        .from('counties')
        .select('id, name, is_hotspot, has_ward_data')
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching counties:', error);
      return [];
    }
  }

  /**
   * Get constituencies for a specific county
   */
  static async getConstituencies(countyId: string): Promise<Array<{id: string, name: string}>> {
    try {
      const { data, error } = await supabase
        .from('constituencies')
        .select('id, name')
        .eq('county_id', countyId)
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching constituencies:', error);
      return [];
    }
  }

  /**
   * Get wards for a specific constituency
   */
  static async getWards(constituencyId: string): Promise<Array<{id: string, name: string}>> {
    try {
      const { data, error } = await supabase
        .from('wards')
        .select('id, name')
        .eq('constituency_id', constituencyId)
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching wards:', error);
      return [];
    }
  }

  /**
   * Check if ward selection is required for a county
   */
  static async isWardRequired(county: string): Promise<boolean> {
    const config = await this.getConfig();
    return config.ward_applicable_counties.some(
      c => c.toLowerCase() === county?.toLowerCase()
    );
  }

  /**
   * Format delivery cost for display
   */
  static formatDeliveryCost(cost: DeliveryCostCalculation | { totalCost: number }): string {
    return `KSh ${cost.totalCost.toLocaleString()}`;
  }

  /**
   * Get delivery cost breakdown for display
   */
  static getDeliveryCostBreakdown(cost: DeliveryCostCalculation): string {
    const parts = [];
    
    if (cost.breakdown.base > 0) {
      parts.push(`Base: KSh ${cost.breakdown.base}`);
    }
    if (cost.breakdown.county > 0) {
      parts.push(`County: KSh ${cost.breakdown.county}`);
    }
    if (cost.breakdown.constituency > 0) {
      parts.push(`Constituency: KSh ${cost.breakdown.constituency}`);
    }
    if (cost.breakdown.ward > 0) {
      parts.push(`Ward: KSh ${cost.breakdown.ward}`);
    }

    return parts.join(' + ');
  }

  /**
   * Get detailed breakdown for checkout display
   */
  static getDetailedBreakdown(
    cost: DeliveryCostCalculation,
    vendorLocation?: LocationInfo,
    customerLocation?: LocationInfo
  ): Array<{ label: string; amount: number; description?: string }> {
    const items: Array<{ label: string; amount: number; description?: string }> = [];

    items.push({
      label: 'Base Cost',
      amount: cost.baseCost,
      description: 'Standard delivery fee'
    });

    if (cost.isCountyDifferent && vendorLocation && customerLocation) {
      items.push({
        label: 'County',
        amount: cost.countyCost,
        description: `${vendorLocation.county} → ${customerLocation.county}`
      });
    }

    if (cost.isConstituencyDifferent && vendorLocation && customerLocation) {
      items.push({
        label: 'Constituency',
        amount: cost.constituencyCost,
        description: `${vendorLocation.constituency || 'N/A'} → ${customerLocation.constituency || 'N/A'}`
      });
    }

    if (cost.isWardApplicable && cost.isWardDifferent && vendorLocation && customerLocation) {
      items.push({
        label: 'Ward',
        amount: cost.wardCost,
        description: `${vendorLocation.ward || 'N/A'} → ${customerLocation.ward || 'N/A'}`
      });
    }

    return items;
  }

  /**
   * Get customer's saved addresses
   */
  static async getCustomerAddresses(userId: string): Promise<Array<{
    id: string;
    label: string;
    county: string;
    constituency: string;
    ward?: string;
    additionalInfo?: string;
    whatsappNumber?: string;
    isDefault: boolean;
  }>> {
    try {
      const { data, error } = await supabase
        .from('customer_addresses')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching customer addresses:', error);
        return [];
      }

      return (data || []).map(addr => ({
        id: addr.id,
        label: addr.address_label,
        county: addr.county,
        constituency: addr.constituency,
        ward: addr.ward,
        additionalInfo: addr.additional_info,
        whatsappNumber: addr.whatsapp_number,
        isDefault: addr.is_default
      }));
    } catch (error) {
      console.error('Error in getCustomerAddresses:', error);
      return [];
    }
  }

  /**
   * Save a new customer address
   */
  static async saveCustomerAddress(
    userId: string,
    address: {
      label: string;
      county: string;
      constituency: string;
      ward?: string;
      additionalInfo?: string;
      whatsappNumber?: string;
      isDefault?: boolean;
    }
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    try {
      const { data, error } = await supabase
        .from('customer_addresses')
        .insert({
          user_id: userId,
          address_label: address.label,
          county: address.county,
          constituency: address.constituency,
          ward: address.ward || null,
          additional_info: address.additionalInfo || null,
          whatsapp_number: address.whatsappNumber || null,
          is_default: address.isDefault || false
        })
        .select('id')
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, id: data.id };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Update customer address
   */
  static async updateCustomerAddress(
    addressId: string,
    updates: {
      label?: string;
      county?: string;
      constituency?: string;
      ward?: string;
      additionalInfo?: string;
      whatsappNumber?: string;
      isDefault?: boolean;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const updateData: any = {};
      if (updates.label !== undefined) updateData.address_label = updates.label;
      if (updates.county !== undefined) updateData.county = updates.county;
      if (updates.constituency !== undefined) updateData.constituency = updates.constituency;
      if (updates.ward !== undefined) updateData.ward = updates.ward;
      if (updates.additionalInfo !== undefined) updateData.additional_info = updates.additionalInfo;
      if (updates.whatsappNumber !== undefined) updateData.whatsapp_number = updates.whatsappNumber;
      if (updates.isDefault !== undefined) updateData.is_default = updates.isDefault;
      updateData.updated_at = new Date().toISOString();

      const { error } = await supabase
        .from('customer_addresses')
        .update(updateData)
        .eq('id', addressId);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete customer address
   */
  static async deleteCustomerAddress(addressId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from('customer_addresses')
        .delete()
        .eq('id', addressId);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}
