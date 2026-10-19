// Public webhook Little Cab calls with trip updates.
// URL: /little-cab-webhook?secret=<LITTLE_CAB_WEBHOOK_SECRET>
// We verify the shared secret before touching the DB.

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
import { adminDb } from "../_shared/littleCab/client.ts";

// Map Little Cab statuses to our internal delivery statuses.
const STATUS_MAP: Record<string, string> = {
  ACCEPTED: "driver_assigned",
  ARRIVED: "driver_arrived",
  STARTED: "in_transit",
  ENDED: "delivered",
  CANCELLED: "delivery_cancelled",
  "PARTIAL-DELIVERY": "in_transit",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const provided = url.searchParams.get("secret") ?? req.headers.get("x-webhook-secret");
    const expected = Deno.env.get("LITTLE_CAB_WEBHOOK_SECRET");
    if (!expected || provided !== expected) {
      return new Response("Forbidden", { status: 403 });
    }

    const payload = await req.json().catch(() => ({}));
    const tripId = payload?.tripId ?? payload?.TripId;
    const raw = payload?.tripStatus ?? payload?.status;
    const nextStatus = raw ? (STATUS_MAP[String(raw).toUpperCase()] ?? String(raw).toLowerCase()) : null;

    if (!tripId) return new Response("Missing tripId", { status: 400 });

    const { data: delivery } = await adminDb
      .from("deliveries").select("*").eq("little_cab_trip_id", tripId).maybeSingle();

    // Always log the raw event
    await adminDb.from("delivery_events").insert({
      delivery_id: delivery?.id ?? null,
      trip_id: tripId,
      event_type: raw ?? "unknown",
      source: "webhook",
      payload,
    });

    if (!delivery) return new Response("ok", { status: 200 });

    if (nextStatus && nextStatus !== delivery.status) {
      const driver = payload?.driver ?? payload?.Driver ?? {};
      const patch: Record<string, unknown> = {
        status: nextStatus,
        latest_response: payload,
      };
      if (driver?.name ?? driver?.Name) patch.driver_name = driver.name ?? driver.Name;
      if (driver?.phone ?? driver?.Phone) patch.driver_phone = driver.phone ?? driver.Phone;
      if (driver?.picture ?? driver?.Picture) patch.driver_picture = driver.picture ?? driver.Picture;
      if (nextStatus === "delivered" || nextStatus === "delivery_cancelled") {
        patch.completed_at = new Date().toISOString();
      }
      await adminDb.from("deliveries").update(patch).eq("id", delivery.id);
      await adminDb.from("delivery_status_history").insert({
        delivery_id: delivery.id,
        from_status: delivery.status,
        to_status: nextStatus,
        source: "webhook",
        notes: payload?.Message ?? null,
      });

      // Mirror into order status for a few key transitions
      const orderStatusMap: Record<string, string> = {
        driver_assigned: "dispatched",
        in_transit: "in_transit",
        delivered: "delivered",
        delivery_cancelled: "delivery_cancelled",
      };
      const newOrderStatus = orderStatusMap[nextStatus];
      if (newOrderStatus) {
        await adminDb.from("orders").update({
          status: newOrderStatus,
          updated_at: new Date().toISOString(),
        }).eq("id", delivery.order_id);
      }
    }

    return new Response("ok", { status: 200, headers: corsHeaders });
  } catch (e) {
    return new Response(String((e as Error).message ?? e), { status: 500 });
  }
});
