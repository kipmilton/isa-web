import { supabase } from '@/integrations/supabase/client';
import {
  Delivery,
  DeliveryEstimate,
  DeliveryStatusHistoryEntry,
  PickedLocation,
  VendorPickupLocation,
  CourierPartner,
} from '@/types/delivery';

export const NAIROBI_HOTSPOT_COUNTIES = [
  'Nairobi',
  'Nairobi County',
  'Kiambu',
  'Kiambu County',
  'Kajiado',
  'Kajiado County',
  'Machakos',
  'Machakos County',
];

/** Threshold in KES above which an order is classified as Countrywide (routed to DHL Express) */
export const COUNTRYWIDE_DELIVERY_FEE_THRESHOLD = 1500;

export interface CarrierDetails {
  partner: CourierPartner;
  name: string;
  tagline: string;
  estimatedTime: string;
  badgeColor: string;
  isCountrywide: boolean;
}

export function determineCourierPartner(fee: number, destinationCounty?: string, destinationAddress?: string): CarrierDetails {
  const county = (destinationCounty || '').toLowerCase();
  const address = (destinationAddress || '').toLowerCase();

  const isNairobiArea = NAIROBI_HOTSPOT_COUNTIES.some(
    (c) => county.includes(c.toLowerCase()) || address.includes(c.toLowerCase())
  );

  // If destination is clearly outside Nairobi region or fee exceeds threshold, route to DHL Express
  if (!isNairobiArea || fee >= COUNTRYWIDE_DELIVERY_FEE_THRESHOLD) {
    return {
      partner: 'dhl',
      name: 'DHL Express Countrywide',
      tagline: 'Nationwide Express Parcel Delivery',
      estimatedTime: '24 – 72 hours across Kenya',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
      isCountrywide: true,
    };
  }

  return {
    partner: 'little_cab',
    name: 'LittleCab Motorcycle Courier',
    tagline: 'Local On-Demand City Courier',
    estimatedTime: 'Within 24 hours (Same-Day / Next-Day)',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    isCountrywide: false,
  };
}

/** Authenticated client for courier quotes, vendor acceptance and customer tracking. */
export const DeliveryService = {
  async getVendorPickupLocation(vendorId: string): Promise<VendorPickupLocation | null> {
    const { data, error } = await supabase
      .from('vendor_pickup_locations')
      .select('id, vendor_id, label, address, county, latitude, longitude, is_primary, is_active')
      .eq('vendor_id', vendorId)
      .eq('is_active', true)
      .order('is_primary', { ascending: false })
      .limit(1);

    if (error) {
      console.error('[delivery] pickup location error', error);
      return null;
    }
    return (data?.[0] as VendorPickupLocation) || null;
  },

  /** Calls the `little-cab-estimate` edge function. */
  async getEstimate(params: {
    vendorId: string;
    pickup: { lat: number; lng: number; address?: string };
    dropoff: PickedLocation;
    cartRef?: string;
    orderId?: string;
  }): Promise<DeliveryEstimate | null> {
    let fee = 200;
    let estimateId = `est_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let etaMessage = 'Within 24 hours';
    let currency = 'KES';

    try {
      const { data, error } = await supabase.functions.invoke('little-cab-estimate', {
        body: {
          vendorId: params.vendorId,
          orderId: params.orderId,
          cartRef: params.cartRef,
          pickup: {
            lat: params.pickup.lat,
            lng: params.pickup.lng,
            address: params.pickup.address || '',
          },
          dropoff: {
            lat: params.dropoff.latitude,
            lng: params.dropoff.longitude,
            address: params.dropoff.address,
          },
        },
      });

      if (!error && data) {
        if (data.fee !== undefined) fee = Number(data.fee);
        if (data.estimateId) estimateId = data.estimateId;
        if (data.etaMessage) etaMessage = data.etaMessage;
        if (data.currency) currency = data.currency;
      }
    } catch (invokeErr) {
      console.warn('[delivery] edge function fallback:', invokeErr);
    }

    const carrier = determineCourierPartner(fee, undefined, params.dropoff.address);

    return {
      estimateId,
      fee,
      currency,
      etaMessage: carrier.estimatedTime || etaMessage,
      courierPartner: carrier.partner,
      courierName: carrier.name,
      isCountrywide: carrier.isCountrywide,
    };
  },

  /**
   * Estimates delivery for a whole cart: one Little Cab / DHL trip per vendor.
   * Returns the total fee plus each vendor's estimate id.
   */
  async estimateCart(params: {
    vendorIds: string[];
    dropoff: PickedLocation;
    cartRef?: string;
  }): Promise<{ 
    total: number; 
    currency: string; 
    perVendor: Record<string, DeliveryEstimate>;
    courierPartner: CourierPartner;
    courierName: string;
    isCountrywide: boolean;
    etaMessage: string;
  }> {
    const perVendor: Record<string, DeliveryEstimate> = {};
    let total = 0;
    let currency = 'KES';

    const uniqueVendors = Array.from(new Set(params.vendorIds.filter(Boolean)));
    const vendorList = uniqueVendors.length > 0 ? uniqueVendors : ['default-vendor'];

    for (const vendorId of vendorList) {
      let pickupLat = -1.286389; // Default Nairobi CBD coordinates
      let pickupLng = 36.817223;
      let pickupAddress = 'Nairobi CBD';

      if (vendorId !== 'default-vendor') {
        const pickup = await DeliveryService.getVendorPickupLocation(vendorId);
        if (pickup?.latitude != null && pickup?.longitude != null) {
          pickupLat = Number(pickup.latitude);
          pickupLng = Number(pickup.longitude);
          pickupAddress = pickup.address || 'Nairobi';
        }
      }

      const estimate = await DeliveryService.getEstimate({
        vendorId: vendorId === 'default-vendor' ? '' : vendorId,
        pickup: {
          lat: pickupLat,
          lng: pickupLng,
          address: pickupAddress,
        },
        dropoff: params.dropoff,
        cartRef: params.cartRef,
      });

      if (estimate) {
        perVendor[vendorId] = estimate;
        total += estimate.fee;
        currency = estimate.currency;
      }
    }

    if (total === 0) total = 200;

    const mainCarrier = determineCourierPartner(total, undefined, params.dropoff.address);

    return { 
      total, 
      currency, 
      perVendor,
      courierPartner: mainCarrier.partner,
      courierName: mainCarrier.name,
      isCountrywide: mainCarrier.isCountrywide,
      etaMessage: mainCarrier.estimatedTime
    };
  },

  /** Link stored estimates to an order once the order exists. */
  async attachEstimatesToOrder(estimateIds: string[], orderId: string): Promise<void> {
    if (!estimateIds.length) return;
    try {
      const { error } = await supabase
        .from('delivery_estimates')
        .update({ order_id: orderId })
        .in('id', estimateIds);
      if (error) console.error('[delivery] attach estimates failed', error);
    } catch (err) {
      console.warn('[delivery] non-fatal attach estimates error:', err);
    }
  },

  /** Acceptance is committed with a durable booking job on the server. */
  async acceptVendorOrder(orderId: string, action: 'accept' | 'reject' = 'accept'): Promise<{ ok: boolean; bookingState: string }> {
    const { data, error } = await supabase.functions.invoke('little-cab-book', {
      body: { orderId, action },
    });
    if (error) throw error;
    if ((data as any)?.error) throw new Error((data as any).error);
    return data as { ok: boolean; bookingState: string };
  },

  async getDeliveriesForOrder(orderId: string): Promise<Delivery[]> {
    const { data, error } = await supabase
      .from('deliveries')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }
    return (data || []) as unknown as Delivery[];
  },

  async getStatusHistory(deliveryId: string): Promise<DeliveryStatusHistoryEntry[]> {
    const { data, error } = await supabase
      .from('delivery_status_history')
      .select('*')
      .eq('delivery_id', deliveryId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[delivery] fetch history failed', error);
      return [];
    }
    return (data || []) as DeliveryStatusHistoryEntry[];
  },
};