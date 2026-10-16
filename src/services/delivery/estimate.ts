// Client helper around the `little-cab-estimate` edge function.
import { supabase } from "@/integrations/supabase/client";

export interface EstimateInput {
  pickup: { lat: number; lng: number; address?: string };
  dropoff: { lat: number; lng: number; address?: string };
  vendorId?: string;
  orderId?: string;
  cartRef?: string;
}

export interface DeliveryEstimateResult {
  estimateId?: string;
  fee: number;
  currency: string;
  etaMessage?: string;
}

export async function fetchDeliveryEstimate(input: EstimateInput): Promise<DeliveryEstimateResult> {
  const { data, error } = await supabase.functions.invoke("little-cab-estimate", { body: input });
  if (error) {
    let message = 'Unable to get delivery quote. Please try again.';
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === 'function') {
      try { const details = await response.clone().json(); if (typeof details?.error === 'string') message = details.error; } catch { /* Keep generic fallback. */ }
    }
    throw new Error(message);
  }
  const fee = typeof data?.fee === 'number' || (typeof data?.fee === 'string' && data.fee.trim()) ? Number(data.fee) : NaN;
  if (!data?.estimateId || !Number.isFinite(fee) || fee < 0 || data.currency !== 'KES') throw new Error('Request a valid saved delivery quote before payment.');
  return {
    estimateId: data?.estimateId,
    fee,
    currency: data?.currency ?? "KES",
    etaMessage: data?.etaMessage,
  };
}

/** Resolves the primary pickup location of the vendor owning the given products. */
export async function resolveVendorPickup(productIds: string[]) {
  if (!productIds.length) return null;
  const { data: products } = await (supabase as any)
    .from("products")
    .select("id, vendor_id")
    .in("id", productIds);
  const vendorId = products?.[0]?.vendor_id;
  if (!vendorId) return null;
  const { data: pickup } = await (supabase as any)
    .from("vendor_pickup_locations")
    .select("*")
    .eq("vendor_id", vendorId)
    .eq("is_active", true)
    .order("is_primary", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!pickup?.latitude || !pickup?.longitude) return null;
  return {
    vendorId: vendorId as string,
    lat: Number(pickup.latitude),
    lng: Number(pickup.longitude),
    address: pickup.address as string,
  };
}

