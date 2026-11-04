import { supabase } from '@/integrations/supabase/client';
import {
  Delivery,
  DeliveryEstimate,
  DeliveryStatusHistoryEntry,
  PickedLocation,
  VendorPickupLocation,
  CourierPartner,
  DeliveryZone,
  ShippingDestination,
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
export const COUNTRYWIDE_DELIVERY_FEE_THRESHOLD = 2000;

export interface CarrierDetails {
  partner: CourierPartner;
  name: string;
  tagline: string;
  estimatedTime: string;
  badgeColor: string;
  isCountrywide: boolean;
}

export function determineCourierPartner(_fee: number, _county?: string, _address?: string, provider: CourierPartner = 'little_cab'): CarrierDetails {
  if (provider === 'fargo') {
    return {
      partner: 'fargo',
      name: 'Fargo Courier Countrywide',
      tagline: 'Standard nationwide delivery (24–48 hrs)',
      estimatedTime: '24–48 hours across Kenya',
      isCountrywide: true,
      badgeColor: 'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/60 dark:text-orange-200',
    };
  }
  return provider === 'dhl' ? {
    partner: 'dhl', name: 'Inter-County Doorstep Delivery', tagline: 'Countrywide parcel delivery',
    estimatedTime: 'Arrival date confirmed after booking', isCountrywide: true,
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
  } : {
    partner: 'little_cab', name: 'Direct Rider Delivery', tagline: 'Local courier delivery',
    estimatedTime: 'Deliveries within 24hrs', isCountrywide: false,
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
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
    // The server resolves the authoritative pickup; checkout may also provide a snapshot.
    pickup?: { lat: number; lng: number; address?: string };
    dropoff: PickedLocation;
    shippingZone?: DeliveryZone;
    destination?: ShippingDestination;
    cartRef?: string;
    orderId?: string;
  }): Promise<DeliveryEstimate | null> {
    const { data, error } = await supabase.functions.invoke('little-cab-estimate', {
      body: {
        vendorId: params.vendorId,
        shippingZone: params.shippingZone,
        destination: params.destination,
        orderId: params.orderId,
        cartRef: params.cartRef,
        pickup: params.pickup ? {
          lat: params.pickup.lat,
          lng: params.pickup.lng,
          address: params.pickup.address || '',
        } : undefined,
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
    if(params.shippingZone==='rest_of_kenya' && data.courierProvider!=='dhl') throw new Error('The delivery quote did not confirm DHL routing. Please try again.');
    return {
      estimateId: (data as any).estimateId,
      fee,
      courierPartner: data.courierProvider,
      courierProvider: data.courierProvider,
      shippingZone: data.shippingZone,
      destination: data.destination,
      pricingPolicy: data.pricingPolicy,
      currency: data.currency,
      etaMessage: (data as any).etaMessage,
    };
  },

  /**
   * Estimates delivery for a whole cart: one courier parcel per vendor.
   * Returns the total fee plus each vendor's estimate id (stored server-side).
   */
  async estimateCart(params: {
    vendorIds: string[];
    dropoff: PickedLocation;
    shippingZone?: DeliveryZone;
    destination?: ShippingDestination;
    cartRef?: string;
  }): Promise<{ total: number; currency: string; perVendor: Record<string, DeliveryEstimate>; courierPartner: CourierPartner; mixedCouriers: boolean }> {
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
        shippingZone: params.shippingZone,
        destination: params.destination,
        cartRef: params.cartRef,
      });

      if (!estimate?.estimateId) throw new Error('Courier quote unavailable');

      perVendor[vendorId] = estimate;
      total += estimate.fee;
      currency = estimate.currency;
    }

    const couriers = new Set(Object.values(perVendor).map(e => e.courierPartner || 'little_cab'));
    return { total, currency, perVendor, courierPartner: couriers.has('dhl') ? 'dhl' : 'little_cab', mixedCouriers: couriers.size > 1 };
  },

  async requestShippingQuote(params: {requestId:string;destination:ShippingDestination;items:{product_id:string;quantity:number}[];recipientName:string;phone:string}): Promise<string> {
    const quantities=new Map<string,number>();
    for(const item of params.items)quantities.set(item.product_id,(quantities.get(item.product_id)||0)+item.quantity);
    const items=Array.from(quantities,([product_id,quantity])=>({product_id,quantity}));
    const result=await (supabase as any).rpc('request_delivery_shipping_quote',{p_request_id:params.requestId,p_destination:params.destination,p_items:items,p_recipient_name:params.recipientName,p_phone:params.phone});
    if(result.error)throw new Error(result.error.message || 'Could not request a shipping quote. Please try again.');
    return result.data as string;
  },

  /** Link stored estimates to an order once the order exists. */
  async attachEstimatesToOrder(estimateIds: string[], orderId: string): Promise<void> {
    const { error } = await (supabase as any).rpc('link_order_delivery_estimates', {
      p_order_id: orderId, p_estimate_ids: Array.from(new Set(estimateIds)),
    });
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
        const response = (error as any).context;
        const details = await response?.clone().json();
        if (typeof details?.error === 'string') message = details.error;
      } catch { /* Preserve the original network/auth error. */ }
      throw new Error(message);
    }
    if ((data as any)?.error) throw new Error((data as any).error);
    if (action === 'accept' && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('myplug:vendor-order-accepted', { detail: { orderId } }));
    return data as { ok: boolean; bookingState: string };
  },

  async getDeliveriesForOrder(orderId: string): Promise<Delivery[]> {
    const { data, error } = await (supabase as any)
      .from('customer_deliveries_safe')
      .select('id,order_id,vendor_id,customer_id,status,little_cab_trip_id,driver_name,vehicle_reg,tracking_url,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,fee_kes,created_at,updated_at,completed_at,courier_provider,courier_reference')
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
