// Shared delivery/location contracts for MyPlug.
// Connects with the Supabase backend and LittleCab / DHL courier systems.

export type LocationSource = 'GPS' | 'GOOGLE' | 'MANUAL' | 'SAVED' | 'NOMINATIM';

/** Canonical shape returned by any location picker */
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

export type CourierPartner = 'little_cab' | 'dhl' | 'fargo';
export type DeliveryZone = 'nairobi' | 'rest_of_kenya' | 'international';
export interface ShippingDestination {
 name?: string; phone?: string; stateOrProvince?: string;
 countryCode: string; country?: string; county?: string; town?: string;
 street: string; city?: string; state?: string; postalCode?: string;
}


export interface DeliveryEstimate {
  courierProvider?: CourierPartner;
  pricingPolicy?: string;
  estimateId: string;
  fee: number;
  currency: string;
  etaMessage?: string;
  shippingZone?: DeliveryZone;
  destination?: ShippingDestination;
  courierPartner?: CourierPartner;
  courierName?: string;
  isCountrywide?: boolean;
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
  courier_partner?: string | null;
  tracking_number?: string | null;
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
  notes?: string | null;
  created_at: string;
}

export interface DeliveryLocation {
  latitude: number;
  longitude: number;
  address: string;
  city?: string;
  county?: string;
  constituency?: string;
  ward?: string;
}

export interface DeliveryPersonnel {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  county: string;
  constituency: string;
  id_card_url: string;
  drivers_license_url: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  is_available: boolean;
  is_online: boolean;
  current_location_lat?: number;
  current_location_lng?: number;
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface DeliveryOrder {
  id: string;
  order_id: string;
  delivery_personnel_id?: string;
  status: string;
  pickup_location_lat: number;
  pickup_location_lng: number;
  pickup_location_address: string;
  delivery_location_lat: number;
  delivery_location_lng: number;
  delivery_location_address: string;
  distance_km: number;
  delivery_fee: number;
  estimated_delivery_time?: string;
  actual_delivery_time?: string;
  current_location_lat?: number;
  current_location_lng?: number;
  tracking_updates: any;
  created_at: string;
  updated_at: string;
  order?: any;
  delivery_personnel?: any;
}