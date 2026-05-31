// Reverse-geocodes a lat/lng into county/constituency/ward via Google Maps Platform.
// Also accepts { address } for forward geocoding (used by seller onboarding).

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const GATEWAY = "https://connector-gateway.lovable.dev/google_maps";

function pickComponent(
  components: any[] | undefined,
  type: string,
): string | undefined {
  if (!components) return undefined;
  const c = components.find((x: any) => Array.isArray(x.types) && x.types.includes(type));
  return c?.long_name;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const GMAPS_KEY = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!LOVABLE_API_KEY || !GMAPS_KEY) {
    return new Response(
      JSON.stringify({ error: "Google Maps connector not configured" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  try {
    const body = await req.json();
    let url: string;
    if (body.latitude != null && body.longitude != null) {
      url = `${GATEWAY}/maps/api/geocode/json?latlng=${body.latitude},${body.longitude}`;
    } else if (body.address) {
      url = `${GATEWAY}/maps/api/geocode/json?address=${encodeURIComponent(body.address)}`;
    } else {
      return new Response(
        JSON.stringify({ error: "Provide latitude+longitude or address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": GMAPS_KEY,
      },
    });
    const data = await res.json();
    const first = data?.results?.[0];
    const components = first?.address_components;

    // Kenya admin levels: county = administrative_area_level_1,
    // constituency ≈ administrative_area_level_2, ward ≈ sublocality / locality.
    const county =
      pickComponent(components, "administrative_area_level_1")?.replace(/ County$/i, "") ?? undefined;
    const constituency =
      pickComponent(components, "administrative_area_level_2") ??
      pickComponent(components, "locality") ?? undefined;
    const ward =
      pickComponent(components, "sublocality_level_1") ??
      pickComponent(components, "sublocality") ??
      pickComponent(components, "neighborhood") ?? undefined;

    return new Response(
      JSON.stringify({
        formatted: first?.formatted_address ?? null,
        county,
        constituency,
        ward,
        latitude: first?.geometry?.location?.lat ?? body.latitude,
        longitude: first?.geometry?.location?.lng ?? body.longitude,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: String(e?.message ?? e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
