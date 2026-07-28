// POST /little-cab-cancel  body: { deliveryId, reason }
// Vendor or admin only. Cancels the Little Cab trip if still cancellable.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { callLittleCab, adminDb } from "../_shared/littleCab/client.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: claims } = await sb.auth.getClaims(authHeader.replace("Bearer ", ""));
    const userId = claims?.claims?.sub;
    if (!userId) return json({ error: "Unauthorized" }, 401);

    const { deliveryId, reason } = await req.json();
    if (!deliveryId) return json({ error: "deliveryId required" }, 400);

    const { data: delivery } = await adminDb.from("deliveries").select("*").eq("id", deliveryId).single();
    if (!delivery) return json({ error: "Delivery not found" }, 404);

    // authorize: vendor of delivery OR admin
    const { data: isAdmin } = await adminDb.rpc("is_admin_actor", { p_user_id: userId });
    if (delivery.vendor_id !== userId && !isAdmin) return json({ error: "Forbidden" }, 403);

    if (!delivery.little_cab_trip_id) return json({ error: "Delivery has no trip id" }, 400);

    const resp = await callLittleCab({
      method: "POST",
      path: `/service/ride/${delivery.little_cab_trip_id}/cancel`,
      body: { reason: reason ?? "Cancelled by MyPlug" },
    });

    await adminDb.from("deliveries").update({
      status: "delivery_cancelled",
      cancellation_reason: reason ?? null,
      latest_response: resp,
      completed_at: new Date().toISOString(),
    }).eq("id", deliveryId);

    await adminDb.from("delivery_status_history").insert({
      delivery_id: deliveryId,
      from_status: delivery.status,
      to_status: "delivery_cancelled",
      source: "manual",
      notes: reason ?? null,
    });

    return json({ ok: true });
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
