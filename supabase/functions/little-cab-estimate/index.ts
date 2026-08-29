// POST /little-cab-estimate
// body: { pickup:{lat,lng,address}, dropoff:{lat,lng,address}, vendorId?, orderId?, cartRef? }
// Returns the delivery fee and stores an immutable estimate row.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { callLittleCab, adminDb } from "../_shared/littleCab/client.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    let userId: string | null = null;
    if (authHeader.startsWith("Bearer ")) {
      const sb = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } },
      );
      const { data } = await sb.auth.getClaims(authHeader.replace("Bearer ", ""));
      userId = data?.claims?.sub ?? null;
    }

    const body = await req.json();
    const pickup = body?.pickup;
    const dropoff = body?.dropoff;
    if (!pickup?.lat || !pickup?.lng || !dropoff?.lat || !dropoff?.lng) {
      return json({ error: "pickup and dropoff coordinates required" }, 400);
    }

    const vehicleType = Deno.env.get("LITTLE_CAB_VEHICLE_TYPE") ?? "BODA";
    const corporateId = Deno.env.get("LITTLE_CAB_CORPORATE_ID") ?? "";

    // Little Cab fare estimate endpoint. If your account uses a different path
    // adjust it here — we log every call for easy debugging.
    let fee = 0;
    let raw: any = null;
    try {
      raw = await callLittleCab({
        method: "POST",
        path: "/service/ride/estimate",
        body: {
          pickUp: { latlng: `${pickup.lat},${pickup.lng}`, address: pickup.address ?? "" },
          dropOff: { latlng: `${dropoff.lat},${dropoff.lng}`, address: dropoff.address ?? "" },
          vehicle: { type: vehicleType },
          corporate: { corporateId },
        },
      });
      fee = Number(raw?.fare ?? raw?.estimate ?? raw?.amount ?? raw?.total ?? 0);
    } catch (e) {
      // Fallback: never block checkout on a courier outage.
      raw = { error: String((e as Error).message ?? e) };
      fee = 200; // safe fallback KES
    }

    const { data: est } = await adminDb.from("delivery_estimates").insert({
      order_id: body?.orderId ?? null,
      cart_ref: body?.cartRef ?? null,
      vendor_id: body?.vendorId ?? null,
      customer_id: userId,
      pickup_lat: pickup.lat,
      pickup_lng: pickup.lng,
      pickup_address: pickup.address ?? null,
      dropoff_lat: dropoff.lat,
      dropoff_lng: dropoff.lng,
      dropoff_address: dropoff.address ?? null,
      fee_kes: fee,
      currency: "KES",
      raw_response: raw,
    }).select().single();

    return json({
      estimateId: est?.id,
      fee,
      currency: "KES",
      etaMessage: "Little Cab delivery",
    });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
