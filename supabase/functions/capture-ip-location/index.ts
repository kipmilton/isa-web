// Capture-IP-location: silently store an approximate IP-based geo signal for a user.
// IP and resolved city/region are NEVER returned to the caller and NEVER stored
// on the user profile. Only admins can read public.user_location_signals.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function extractIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip")
    || req.headers.get("x-real-ip")
    || null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller
    const auth = req.headers.get("Authorization") || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userResp, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userResp?.user) {
      return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userResp.user.id;

    let body: any = {};
    try { body = await req.json(); } catch { /* ignore */ }
    const source = typeof body?.source === "string" ? body.source.slice(0, 32) : "signup";

    const ip = extractIp(req);

    // Best-effort lookup; swallow errors silently.
    let city: string | null = null;
    let region: string | null = null;
    let country: string | null = null;

    if (ip) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3500);
        const r = await fetch(`https://ipapi.co/${ip}/json/`, { signal: ctrl.signal });
        clearTimeout(t);
        if (r.ok) {
          const j = await r.json();
          city = j?.city ?? null;
          region = j?.region ?? null;
          country = j?.country_name ?? j?.country ?? null;
        }
      } catch (_) {
        // ignore
      }
    }

    const admin = createClient(supabaseUrl, serviceKey);
    await admin.from("user_location_signals").insert({
      user_id: userId,
      detected_ip: ip,
      detected_city: city,
      detected_region: region,
      detected_country: country,
      source,
    });

    // Never echo back IP/city/region to the client.
    return new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    // Don't leak details
    return new Response(JSON.stringify({ ok: false }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
