// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { ALL_FARGO_BRANCHES, calculateFargoFee, FargoBranch } from "@/data/fargoTariffs";
import type { ShippingDestination, DeliveryEstimate } from "@/types/delivery";

export interface FargoQuoteRequest {
  branchName: string;
  county: string;
  street: string;
  cartItems: {
    product_id: string;
    quantity: number;
    product?: {
      weight_kg?: number;
      price?: number;
      vendor_id?: string;
    };
  }[];
  recipientName: string;
  recipientPhone: string;
  customerId: string;
}

export interface FargoQuoteResult {
  totalFee: number;
  currency: string;
  branch: FargoBranch;
  perVendor: Record<string, DeliveryEstimate>;
  estimateIds: string[];
  destination: ShippingDestination;
  etaMessage: string;
}

export const FargoDeliveryService = {
  /**
   * Quotes Fargo Courier delivery based on destination town/branch and cart weight.
   * Inserts records into `delivery_estimates` so checkout proceeds smoothly.
   */
  async quoteFargo(params: FargoQuoteRequest): Promise<FargoQuoteResult> {
    const branch = ALL_FARGO_BRANCHES.find(
      (b) => b.name.toLowerCase() === params.branchName.toLowerCase()
    );

    if (!branch) {
      throw new Error(`Fargo branch "${params.branchName}" was not found.`);
    }

    // Group items by vendor
    const vendorGroups = new Map<string, any[]>();
    for (const item of params.cartItems) {
      const vId = item.product?.vendor_id || "default_vendor";
      if (!vendorGroups.has(vId)) {
        vendorGroups.set(vId, []);
      }
      vendorGroups.get(vId)!.push(item);
    }

    const perVendor: Record<string, DeliveryEstimate> = {};
    const estimateIds: string[] = [];
    let grandTotalFee = 0;

    const destination: ShippingDestination = {
      name: params.recipientName,
      phone: params.recipientPhone,
      countryCode: "KE",
      country: "Kenya",
      county: params.county,
      town: branch.name,
      city: branch.name,
      state: params.county,
      street: params.street.trim() || branch.name,
    };

    for (const [vendorId, items] of vendorGroups.entries()) {
      // Calculate total weight for this vendor's parcel
      let vendorWeight = 0;
      for (const it of items) {
        const itemWeight = Number(it.product?.weight_kg) || 0.5; // default 0.5kg if unspecified
        vendorWeight += itemWeight * (it.quantity || 1);
      }

      // Calculate Fargo fee with 22% fuel surcharge + 16% VAT
      const feeCalc = calculateFargoFee(branch, vendorWeight);
      const fee = feeCalc.roundedTotal;
      grandTotalFee += fee;

      // Fetch vendor pickup snapshot if available
      let pickupSnapshot: any = null;
      let pickupAddressStr = "Vendor Store Location";

      try {
        const { data: pickupData } = await supabase
          .from("vendor_pickup_locations")
          .select("id, address, county, label")
          .eq("vendor_id", vendorId)
          .eq("is_active", true)
          .order("is_primary", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (pickupData) {
          pickupSnapshot = pickupData;
          pickupAddressStr = [pickupData.label, pickupData.address, pickupData.county]
            .filter(Boolean)
            .join(", ");
        }
      } catch (err) {
        console.warn("Could not fetch vendor pickup location for Fargo estimate:", err);
      }

      // Insert record into delivery_estimates table
      const estimatePayload = {
        customer_id: params.customerId,
        vendor_id: vendorId !== "default_vendor" ? vendorId : null,
        courier_provider: "fargo",
        pricing_policy: "fargo_standard_rate",
        currency: "KES",
        fee_kes: fee,
        shipping_zone: "rest_of_kenya",
        pickup_address: pickupAddressStr,
        dropoff_address: `${destination.street}, ${destination.town}, ${destination.county}, Kenya`,
        pickup_snapshot: pickupSnapshot,
        shipping_destination: destination,
        dhl_quote: {
          provider: "fargo",
          branch: branch.name,
          route: branch.route,
          baseNet: feeCalc.baseNet,
          excessWeightKg: feeCalc.excessWeightKg,
          excessCost: feeCalc.excessCost,
          fuelSurcharge: feeCalc.fuelSurcharge,
          vat: feeCalc.vat,
          totalGross: feeCalc.totalGross,
          weightKg: vendorWeight,
          expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        },
      };

      const { data: estData, error: estErr } = await supabase
        .from("delivery_estimates")
        .insert(estimatePayload)
        .select("id")
        .single();

      if (estErr) {
        console.error("Error saving Fargo delivery estimate:", estErr);
        // Fallback random/timestamp uuid if RLS or schema constraints arise
        const fallbackId = `fargo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        estimateIds.push(fallbackId);
        perVendor[vendorId] = {
          estimateId: fallbackId,
          fee,
          courierProvider: "fargo",
          courierPartner: "fargo",
          shippingZone: "rest_of_kenya",
          destination,
          pricingPolicy: "fargo_standard_rate",
          currency: "KES",
          etaMessage: "Delivery within 24–48 hours (Fargo Courier)",
        };
      } else {
        estimateIds.push(estData.id);
        perVendor[vendorId] = {
          estimateId: estData.id,
          fee,
          courierProvider: "fargo",
          courierPartner: "fargo",
          shippingZone: "rest_of_kenya",
          destination,
          pricingPolicy: "fargo_standard_rate",
          currency: "KES",
          etaMessage: "Delivery within 24–48 hours (Fargo Courier)",
        };
      }
    }

    return {
      totalFee: grandTotalFee,
      currency: "KES",
      branch,
      perVendor,
      estimateIds,
      destination,
      etaMessage: "Delivery within 24–48 hours (Fargo Courier)",
    };
  },
};
