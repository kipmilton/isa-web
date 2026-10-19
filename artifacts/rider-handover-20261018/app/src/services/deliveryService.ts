import { supabase } from '@/integrations/supabase/client';
import {
  Delivery,
  DeliveryEstimate,
  DeliveryStatusHistoryEntry,
  PickedLocation,
  VendorPickupLocation,
} from '@/types/delivery';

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

  /** Calls the existing `little-cab-estimate` edge function. Never computes fees locally. */
  async getEstimate(params: {
    vendorId: string;
    pickup: { lat: number; lng: number; address?: string };
    dropoff: PickedLocation;
    cartRef?: string;
    orderId?: string;
  }): Promise<DeliveryEstimate | null> {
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

    if (error || !data) {
      let details = data as { error?: string; code?: string } | null;
      const response = (error as { context?: Response } | null)?.context;
      if (response && typeof response.clone === 'function') {
        try { details = await response.clone().json(); } catch { /* Preserve the generic fallback for non-JSON errors. */ }
      }
      console.error('[delivery] estimate failed', { status: response?.status, code: details?.code });
      throw new Error(details?.error || 'Unable to get delivery quote. Please try again.');
    }
    if ((data as any)?.error) throw new Error((data as any).error);

    const fee = typeof data.fee === 'number' || (typeof data.fee === 'string' && data.fee.trim())
      ? Number(data.fee) : NaN;
    if (!data.estimateId || !Number.isFinite(fee) || fee < 0 || data.currency !== 'KES') {
      throw new Error('The courier did not return a valid delivery price. Please request a new quote or contact support.');
    }
    return {
      estimateId: (data as any).estimateId,
      fee,
      courierProvider: data.courierProvider,
      pricingPolicy: data.pricingPolicy,
      currency: data.currency,
      etaMessage: (data as any).etaMessage,
    };
  },

  /**
   * Estimates delivery for a whole cart: one Little Cab trip per vendor.
   * Returns the total fee plus each vendor's estimate id (stored server-side).
   */
  async estimateCart(params: {
    vendorIds: string[];
    dropoff: PickedLocation;
    cartRef?: string;
  }): Promise<{ total: number; currency: string; perVendor: Record<string, DeliveryEstimate> }> {
    const perVendor: Record<string, DeliveryEstimate> = {};
    let total = 0;
    let currency = 'KES';

    const uniqueVendors = Array.from(new Set(params.vendorIds.filter(Boolean)));
    if (!uniqueVendors.length) throw new Error('The cart has no valid vendor pickup locations');
    const vendorList = uniqueVendors;

    for (const vendorId of vendorList) {
      const pickup = vendorId === 'default-vendor' ? null : await DeliveryService.getVendorPickupLocation(vendorId);
      if (pickup?.latitude == null || pickup?.longitude == null) throw new Error('A vendor must configure their pickup location before delivery can be quoted');
      const pickupLat = Number(pickup.latitude);
      const pickupLng = Number(pickup.longitude);

      let estimate = await DeliveryService.getEstimate({
        vendorId: vendorId === 'default-vendor' ? '' : vendorId,
        pickup: {
          lat: pickupLat,
          lng: pickupLng,
          address: pickup?.address || 'Nairobi',
        },
        dropoff: params.dropoff,
        cartRef: params.cartRef,
      });

      if (!estimate?.estimateId) throw new Error('Courier quote unavailable');

      perVendor[vendorId] = estimate;
      total += estimate.fee;
      currency = estimate.currency;
    }

    return { total, currency, perVendor };
  },

  /** Link stored estimates to an order once the order exists. */
  async attachEstimatesToOrder(estimateIds: string[], orderId: string): Promise<void> {
    if (!estimateIds.length) return;
    const { error } = await supabase
      .from('delivery_estimates')
      .update({ order_id: orderId })
      .in('id', estimateIds);
    if (error) throw error;
  },

  /** Acceptance is committed with a durable booking job on the server. */
  async acceptVendorOrder(orderId: string, action: 'accept' | 'reject' = 'accept'): Promise<{ ok: boolean; bookingState: string }> {
    const { data, error } = await supabase.functions.invoke('little-cab-book', {
      body: { orderId, action },
    });
    if (error) {
      let message = error.message;
      try {
        const details = await (error as any).context?.clone().json();
        if (typeof details?.error === 'string') message = details.error;
      } catch { /* Preserve network/auth errors. */ }
      throw new Error(message);
    }
    if ((data as any)?.error) throw new Error((data as any).error);
    if (action === 'accept' && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('myplug:vendor-order-accepted', { detail: { orderId } }));
    return data as { ok: boolean; bookingState: string };
  },

  async getDeliveriesForOrder(orderId: string): Promise<Delivery[]> {
    const { data, error } = await supabase
      .from('deliveries')
      .select('id,order_id,vendor_id,customer_id,status,little_cab_trip_id,driver_name,driver_phone,vehicle_reg,tracking_url,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,fee_kes,created_at,updated_at,completed_at,courier_provider,courier_reference')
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
    return (data || []) as unknown as DeliveryStatusHistoryEntry[];
  },

  /**
   * Realtime subscription for a customer's deliveries (no polling).
   * Returns an unsubscribe function — always call it on unmount.
   */
  subscribeToCustomerDeliveries(customerId: string, onChange: () => void) {
    const channel = supabase
      .channel(`deliveries-customer-${customerId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'deliveries', filter: `customer_id=eq.${customerId}` },
        () => onChange()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vendor_fulfillments', filter: `customer_id=eq.${customerId}` },
        () => onChange()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};

function calculateHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
