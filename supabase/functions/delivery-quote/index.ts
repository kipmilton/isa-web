// Returns a delivery quote for a given pickup → dropoff pair.
// Currently backed by a flat KSh fee (DELIVERY_FLAT_FEE_KSH env var).
// Future: route to Little Cab API when provider === "little_cab".

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const provider = body?.provider ?? "static";

    const flat = Number(Deno.env.get("DELIVERY_FLAT_FEE_KSH") ?? "1");
    const etaMinutes = Number(Deno.env.get("DELIVERY_FLAT_ETA_MINUTES") ?? "1440");

    // TODO: when LITTLE_CAB_API_KEY is added and provider === "little_cab",
    // call Little Cab quote endpoint with body.pickup / body.dropoff coords.

    return new Response(
      JSON.stringify({
        provider,
        fee: flat,
        currency: "KES",
        etaMinutes,
        etaMessage:
          etaMinutes <= 60
            ? `Delivery within ${etaMinutes} minutes`
            : `Delivery within ${Math.round(etaMinutes / 60)} hours`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: String(e?.message ?? e) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
