// Shared delivery/location contracts for the MyPlug mobile app.
// These mirror the backend already implemented by the MyPlug website
// (same Supabase project) — do not duplicate backend logic here.

export type LocationSource = 'GPS' | 'GOOGLE' | 'MANUAL' | 'SAVED';

/** Canonical shape returned by any location picker (matches website contract). */
export interface PickedLocation {
  address: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  accuracy?: number;
  source: LocationSource;
}

export type AddressLabel = 'Home' | 'Work' | 'Favourite' | 'Custom';

export interface CustomerAddress {
  id: string;
  user_id: string;
  address_label: string;
  address: string | null;
  county: string;
  constituency: string | null;
  ward: string | null;
  additional_info: string | null;
  whatsapp_number: string | null;
  latitude: number | null;
  longitude: number | null;
  google_place_id: string | null;
  gps_accuracy_m: number | null;
  location_source: string | null;
  is_default: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export type DeliveryZone = 'nairobi' | 'rest_of_kenya' | 'international';
export interface ShippingDestination {
 countryCode: string; country?: string; county?: string; town?: string;
 street: string; city?: string; state?: string; postalCode?: string;
}


export interface DeliveryEstimate {
  courierProvider?: 'little_cab' | 'dhl';
  pricingPolicy?: string;
  estimateId: string;
  fee: number;
  currency: string;
  etaMessage?: string;
  shippingZone?: DeliveryZone;
  destination?: ShippingDestination;
}

export interface VendorPickupLocation {
  id: string;
  vendor_id: string;
  label: string | null;
  address: string | null;
  county: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
  latitude: number | null;
  longitude: number | null;
  is_primary: boolean | null;
  is_active: boolean | null;
}

export type DeliveryStatus =
  | 'awaiting_vendor_acceptance'
  | 'preparing'
  | 'ready_for_pickup'
  | 'driver_assigned'
  | 'driver_en_route'
  | 'driver_arrived'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export interface Delivery {
  tracking_url?: string | null;
  id: string;
  order_id: string;
  vendor_id: string;
  customer_id: string;
  status: string;
  little_cab_trip_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_picture: string | null;
  driver_rating: string | null;
  vehicle_reg: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  fee_kes: number | null;
  created_at: string;
  updated_at: string;
  dispatched_at: string | null;
  completed_at: string | null;
  cancellation_reason: string | null;
}

export interface DeliveryStatusHistoryEntry {
  id: string;
  delivery_id: string;
  from_status: string | null;
  to_status: string;
  source: string | null;
  notes: string | null;
  created_at: string;
}

/** Ordered, customer-facing delivery journey. */
export const DELIVERY_STAGES: { key: string; label: string }[] = [
  { key: 'awaiting_vendor_acceptance', label: 'Awaiting Vendor Acceptance' },
  { key: 'preparing', label: 'Preparing Order' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'driver_assigned', label: 'Driver Assigned' },
  { key: 'driver_en_route', label: 'Driver En Route' },
  { key: 'driver_arrived', label: 'Driver Arrived' },
  { key: 'picked_up', label: 'Parcel Picked Up' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_ALIASES: Record<string, string> = {
  pending: 'awaiting_vendor_acceptance',
  awaiting_acceptance: 'awaiting_vendor_acceptance',
  accepted: 'preparing',
  processing: 'preparing',
  confirmed: 'preparing',
  ready: 'ready_for_pickup',
  assigned: 'driver_assigned',
  en_route: 'driver_en_route',
  enroute_to_pickup: 'driver_en_route',
  arrived: 'driver_arrived',
  arrived_at_pickup: 'driver_arrived',
  pickup_complete: 'picked_up',
  collected: 'picked_up',
  ongoing: 'in_transit',
  out_for_delivery: 'in_transit',
  shipped: 'in_transit',
  completed: 'delivered',
  canceled: 'cancelled',
};

export function normalizeDeliveryStatus(status?: string | null): string {
  if (!status) return 'awaiting_vendor_acceptance';
  const key = String(status).toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_ALIASES[key] || key;
}

export function deliveryStatusLabel(status?: string | null): string {
  const key = normalizeDeliveryStatus(status);
  if (key === 'cancelled') return 'Cancelled';
  return (
    DELIVERY_STAGES.find((s) => s.key === key)?.label ||
    key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
