// Scheduled backup poller. Only touches ACTIVE deliveries so we never
// re-poll completed trips. Intended to run every 5 minutes via cron.

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
import { callLittleCab, adminDb } from "../_shared/littleCab/client.ts";

const ACTIVE_STATUSES = [
  "awaiting_dispatch",
  "driver_assigned",
  "driver_arrived",
  "in_transit",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { data: active } = await adminDb
      .from("deliveries")
      .select("id, little_cab_trip_id, status")
      .in("status", ACTIVE_STATUSES)
      .not("little_cab_trip_id", "is", null)
      .limit(100);

    let synced = 0;
    for (const d of active ?? []) {
      try {
        const resp = await callLittleCab({
          method: "GET",
          path: `/service/ride/${d.little_cab_trip_id}/status`,
        });
        await adminDb.from("delivery_events").insert({
          delivery_id: d.id,
          trip_id: d.little_cab_trip_id,
          event_type: resp?.tripStatus ?? "status_sync",
          source: "sync",
          payload: resp,
        });
        synced++;
      } catch {
        // logged inside callLittleCab
      }
    }

    return new Response(JSON.stringify({ ok: true, synced, checked: active?.length ?? 0 }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
