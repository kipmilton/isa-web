import { DeliveryService } from '@/services/deliveryService';
import type { DeliveryEstimate } from '@/types/delivery';
import type { PickedLocation } from '@/components/location/GeoapifyLocationPicker';

const TTL_MS = 5 * 60 * 1000;
const quotes = new Map<string, { value: DeliveryEstimate; expires: number }>();
const pending = new Map<string, Promise<DeliveryEstimate>>();

/** Called only after the customer explicitly requests a product delivery price. */
export async function getProductDeliveryQuote(userId: string, vendorId: string, dropoff: PickedLocation): Promise<DeliveryEstimate> {
  if (!userId) throw new Error('Please sign in to get a delivery estimate.');
  if (!vendorId) throw new Error('The vendor pickup location is unavailable. Please contact support.');
  if (!Number.isFinite(dropoff.latitude) || !Number.isFinite(dropoff.longitude) ||
      Math.abs(dropoff.latitude) > 90 || Math.abs(dropoff.longitude) > 180) {
    throw new Error('Search for your address or use your current location first.');
  }
  const key = JSON.stringify([userId, vendorId, dropoff.latitude, dropoff.longitude]);
  const cached = quotes.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  if (pending.has(key)) return pending.get(key)!;

  // Pickup is resolved by the edge function from the vendor's current settings.
  // No duplicate browser query of products or pickup locations is necessary.
  const request = DeliveryService.getEstimate({ vendorId, dropoff: {
    ...dropoff, source: dropoff.source === 'GPS' ? 'GPS' : 'MANUAL',
  } }).then(quote => {
    if (!quote?.estimateId || !Number.isFinite(quote.fee) || quote.fee < 0 || quote.currency !== 'KES') {
      throw new Error('Delivery pricing is unavailable. Please try again.');
    }
    for (const [cacheKey, entry] of quotes) if (entry.expires <= Date.now()) quotes.delete(cacheKey);
    if (quotes.size >= 50) quotes.delete(quotes.keys().next().value!);
    quotes.set(key, { value: quote, expires: Date.now() + TTL_MS });
    return quote;
  }).finally(() => { pending.delete(key); });
  pending.set(key, request);
  return request;
}
