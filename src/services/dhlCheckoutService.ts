import { supabase } from '@/integrations/supabase/client';
import type { ShippingDestination } from '@/types/delivery';

export function formatDhlErrorMessage(rawError: any): string {
  const str = typeof rawError === 'string' ? rawError : rawError?.message || rawError?.error || '';
  if (!str) return 'Delivery rates are temporarily unavailable. Please try again.';

  if (str === 'Try again' || (str.length < 70 && !str.includes('420') && !str.includes('DHL_') && !str.includes('{"'))) {
    return str;
  }

  if (str.includes('420505') || str.toLowerCase().includes('destination location is invalid') || str.toLowerCase().includes('destination location')) {
    return 'The selected town or postal code is not currently recognized by DHL Express. Please choose the nearest main town or verify your postal code.';
  }
  if (str.includes('420504') || str.toLowerCase().includes('origin location is invalid')) {
    return 'The vendor pickup location needs verification for DHL collection. Please contact support or try again.';
  }
  if (str.toLowerCase().includes('unauthorized') || str.includes('401')) {
    return 'Please sign in to proceed with delivery checkout.';
  }
  if (str.toLowerCase().includes('postal') || str.toLowerCase().includes('zip')) {
    return 'Please check the postal code for your selected delivery destination.';
  }
  if (str.toLowerCase().includes('cart') || str.toLowerCase().includes('unavailable')) {
    return 'One or more items in your cart are currently unavailable. Please review your cart.';
  }
  if (str.includes('DHL_400') || str.includes('Bad request')) {
    return 'Could not calculate delivery for this address. Please verify your county, town, and postal code.';
  }
  if (str.startsWith('DHL_') || str.includes('{"')) {
    return 'Could not calculate delivery for this destination. Please verify your address and try again.';
  }
  return str;
}

export async function getDhlCheckoutQuote(destination: ShippingDestination, items: { product_id: string; quantity: number }[]) {
  const { data, error } = await supabase.functions.invoke('dhl-quote', { body: { destination, items } });
  if (error) {
    let details: any;
    try { details = await error.context?.clone()?.json(); } catch { /* Use the retry message for non-JSON failures. */ }
    const raw = details?.error || 'Delivery rates are temporarily unavailable. Please try again.';
    throw Error(formatDhlErrorMessage(raw));
  }
  if (!data || data.payable !== true) throw Error('Delivery rates are temporarily unavailable. Please try again.');
  if (!Array.isArray(data.parcels) || !data.parcels.length) throw Error('Delivery rates are temporarily unavailable. Please try again.');
  let total = 0;
  const ids: string[] = [];
  let estimatedDelivery: string | null = null;
  for (const parcel of data.parcels) {
    const rate = [...(parcel.rates || [])].sort((a, b) => a.fee - b.fee)[0];
    if (!parcel.estimateId || !rate || rate.sandbox !== false || rate.currency !== 'KES' || !Number.isFinite(rate.fee) || rate.fee < 0) throw Error('DHL quote unavailable');
    total += rate.fee;
    ids.push(parcel.estimateId);
    if (rate.estimatedDelivery && !estimatedDelivery) estimatedDelivery = rate.estimatedDelivery;
  }
  return { total, ids, estimatedDelivery };
}
