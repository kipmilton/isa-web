// Secure Geoapify proxy. The API key never reaches the browser.
//
// POST { action: 'autocomplete', text }        -> { results: [{ id, label, secondary, latitude, longitude, county, constituency, ward, formatted }] }
// POST { action: 'reverse', latitude, longitude } -> normalized place
// POST { action: 'search', address }              -> normalized place
// GET  ?static=1&lat=..&lon=..&zoom=..&width=..&height=..  -> static map PNG

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const KEY = Deno.env.get("GEOAPIFY_API_KEY");

function normalize(props: any) {
  if (!props) return null;
  // Kenya: Geoapify maps county -> sub-county/constituency, state -> county.
  const county = (props.state || props.county || "").replace(/ (County|Area)$/i, "") || undefined;
  const constituency = props.county || props.city || props.district || props.municipality || undefined;
  const ward = props.suburb || props.neighbourhood || props.quarter || props.district || undefined;
  return {
    formatted: props.formatted ?? null,
    address: props.formatted ?? null,
    county,
    constituency,
    ward,
    latitude: props.lat,
    longitude: props.lon,
    placeId: props.place_id,
  };
}

async function gj(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geoapify ${res.status}: ${await res.text()}`);
  return await res.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (!KEY) {
    return new Response(JSON.stringify({ error: "Geoapify not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL(req.url);

    // Static map image (used as the picker preview so the key stays server-side)
    if (req.method === "GET" && url.searchParams.get("static")) {
      const lat = url.searchParams.get("lat") ?? "-1.286389";
      const lon = url.searchParams.get("lon") ?? "36.817223";
      const zoom = url.searchParams.get("zoom") ?? "15";
      const width = url.searchParams.get("width") ?? "800";
      const height = url.searchParams.get("height") ?? "400";
      const src =
        `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=${width}&height=${height}` +
        `&center=lonlat:${lon},${lat}&zoom=${zoom}` +
        `&marker=lonlat:${lon},${lat};color:%23f97316;size:medium` +
        `&apiKey=${KEY}`;
      const img = await fetch(src);
      return new Response(img.body, {
        status: img.status,
        headers: {
          ...corsHeaders,
          "Content-Type": img.headers.get("content-type") ?? "image/png",
          "Cache-Control": "public, max-age=600",
        },
      });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action ??
      (body.latitude != null && body.longitude != null ? "reverse" : body.address ? "search" : null);

    if (action === "autocomplete") {
      const text = String(body.text ?? "").trim();
      if (text.length < 3) {
        return new Response(JSON.stringify({ results: [] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const data = await gj(
        `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(text)}` +
          `&filter=countrycode:ke&limit=8&format=json&apiKey=${KEY}`,
      );
      const results = (data?.results ?? []).map((r: any) => ({
        ...normalize(r),
        id: r.place_id,
        label: r.address_line1 || r.name || r.formatted,
        secondary: r.address_line2 || r.formatted,
      }));
      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "reverse") {
      const data = await gj(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${body.latitude}&lon=${body.longitude}` +
          `&format=json&apiKey=${KEY}`,
      );
      const place = normalize(data?.results?.[0]) ?? {
        formatted: null, address: null, latitude: body.latitude, longitude: body.longitude,
      };
      return new Response(JSON.stringify({ ...place, latitude: place.latitude ?? body.latitude, longitude: place.longitude ?? body.longitude }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "search") {
      const data = await gj(
        `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(body.address)}` +
          `&filter=countrycode:ke&limit=1&format=json&apiKey=${KEY}`,
      );
      const place = normalize(data?.results?.[0]);
      if (!place) {
        return new Response(JSON.stringify({ error: "No match for that address" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(place), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error)?.message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
