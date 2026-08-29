// Delivery provider abstraction.
// All checkout/cart/product delivery calculations should go through the active provider
// so we can swap Static → Little Cab (or any future courier) with one env flip.

import { supabase } from "@/integrations/supabase/client";

export interface DeliveryLocation {
  county?: string;
  constituency?: string;
  ward?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface DeliveryQuoteRequest {
  pickup: DeliveryLocation;
  dropoff: DeliveryLocation;
  vendorId?: string;
  weightKg?: number;
  itemsCount?: number;
}

export interface DeliveryQuote {
  fee: number;
  currency: string;
  etaMinutes: number;
  etaMessage: string;
  provider: string;
  // Opaque token providers (e.g. Little Cab) can use to book the ride later.
  bookingToken?: string;
}

export interface IDeliveryProvider {
  readonly name: string;
  quote(req: DeliveryQuoteRequest): Promise<DeliveryQuote>;
}

/**
 * StaticDeliveryProvider — returns a flat fee for every quote.
 * Fee is sourced exclusively from the `delivery-quote` edge function
 * which reads DELIVERY_FLAT_FEE_KSH from Supabase Function secrets.
 */
class StaticDeliveryProvider implements IDeliveryProvider {
  readonly name = "static";
  private cached?: { fee: number; etaMinutes: number; ts: number };

  async quote(_req: DeliveryQuoteRequest): Promise<DeliveryQuote> {
    const now = Date.now();
    if (!this.cached || now - this.cached.ts > 60_000) {
      try {
        const { data, error } = await supabase.functions.invoke("delivery-quote", {
          body: { provider: "static" },
        });
        if (error) throw error;
        this.cached = {
          fee: Number(data?.fee ?? 1),
          etaMinutes: Number(data?.etaMinutes ?? 1440),
          ts: now,
        };
      } catch {
        // Safe fallback so checkout never blocks if the function is cold.
        this.cached = { fee: 1, etaMinutes: 1440, ts: now };
      }
    }
    const eta = this.cached.etaMinutes;
    return {
      fee: this.cached.fee,
      currency: "KES",
      etaMinutes: eta,
      etaMessage:
        eta <= 60
          ? `Delivery within ${eta} minutes`
          : `Delivery within ${Math.round(eta / 60)} hours`,
      provider: this.name,
    };
  }
}

/**
 * LittleCabDeliveryProvider — STUB.
 * Will call our `little-cab-quote` edge function once API credentials are wired.
 * Same interface as StaticDeliveryProvider so the rest of the app needs zero changes.
 */
class LittleCabDeliveryProvider implements IDeliveryProvider {
  readonly name = "little_cab";

  async quote(req: DeliveryQuoteRequest): Promise<DeliveryQuote> {
    try {
      const { data, error } = await supabase.functions.invoke("delivery-quote", {
        body: { provider: "little_cab", ...req },
      });
      if (error) throw error;
      return {
        fee: Number(data?.fee ?? 1),
        currency: data?.currency ?? "KES",
        etaMinutes: Number(data?.etaMinutes ?? 60),
        etaMessage: data?.etaMessage ?? "Delivery shortly",
        provider: this.name,
        bookingToken: data?.bookingToken,
      };
    } catch {
      // Fall back to static so a courier outage never breaks checkout.
      return new StaticDeliveryProvider().quote(req);
    }
  }
}

let activeProvider: IDeliveryProvider = new LittleCabDeliveryProvider();

export function setDeliveryProvider(provider: "static" | "little_cab") {
  activeProvider =
    provider === "little_cab"
      ? new LittleCabDeliveryProvider()
      : new StaticDeliveryProvider();
}

export function getDeliveryProvider(): IDeliveryProvider {
  return activeProvider;
}
