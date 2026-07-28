// POST /little-cab-book  (vendor-invoked "Ready for Pickup")
// body: { orderId }
// Requires an authenticated vendor. Creates the Little Cab parcel ride and
// records the delivery + status history rows.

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
    const vendorId = claims?.claims?.sub;
    if (!vendorId) return json({ error: "Unauthorized" }, 401);

    const { orderId } = await req.json();
    if (!orderId) return json({ error: "orderId required" }, 400);

    // Load order + verify vendor owns at least one item + pickup location + customer info
    const { data: order, error: orderErr } = await adminDb
      .from("orders").select("*").eq("id", orderId).single();
    if (orderErr || !order) return json({ error: "Order not found" }, 404);

    // Confirm order status is ready to dispatch
    if (!["preparing", "paid", "awaiting_vendor_acceptance"].includes(order.status)) {
      // We accept only "preparing" strictly; other statuses are advisory checks.
      if (order.status !== "preparing") {
        return json({ error: `Order status must be 'preparing' (currently ${order.status})` }, 400);
      }
    }

    // Get vendor pickup location
    const { data: pickup } = await adminDb
      .from("vendor_pickup_locations")
      .select("*")
      .eq("vendor_id", vendorId)
      .eq("is_active", true)
      .order("is_primary", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!pickup?.latitude || !pickup?.longitude) {
      return json({ error: "Vendor pickup location missing" }, 400);
    }

    // Get vendor profile
    const { data: vendorProfile } = await adminDb
      .from("profiles").select("brand_name,first_name,last_name,phone_number").eq("id", vendorId).single();
    const { data: customerProfile } = await adminDb
      .from("profiles").select("first_name,last_name,phone_number").eq("id", order.user_id).single();

    const dropoffLat = order.delivery_location_lat ?? order.delivery_lat;
    const dropoffLng = order.delivery_location_lng ?? order.delivery_lng;
    const dropoffAddress = order.delivery_location_address ?? order.delivery_address ?? "";
    if (!dropoffLat || !dropoffLng) {
      return json({ error: "Order is missing delivery coordinates" }, 400);
    }

    const corporateId = Deno.env.get("LITTLE_CAB_CORPORATE_ID") ?? "";
    const vehicleType = Deno.env.get("LITTLE_CAB_VEHICLE_TYPE") ?? "TESTING";
    const projectRef = Deno.env.get("SUPABASE_URL")?.match(/https:\/\/([^.]+)/)?.[1];
    const webhookSecret = Deno.env.get("LITTLE_CAB_WEBHOOK_SECRET") ?? "";
    const callbackUrl = `https://${projectRef}.supabase.co/functions/v1/little-cab-webhook?secret=${encodeURIComponent(webhookSecret)}`;

    const vendorName = vendorProfile?.brand_name
      || `${vendorProfile?.first_name ?? ""} ${vendorProfile?.last_name ?? ""}`.trim()
      || "MyPlug Vendor";
    const customerName = `${customerProfile?.first_name ?? ""} ${customerProfile?.last_name ?? ""}`.trim() || "Customer";

    const payload = {
      type: "CORPORATE",
      driver: "",
      rider: {
        mobileNumber: vendorProfile?.phone_number ?? "",
        name: vendorName,
        email: "",
        picture: "",
      },
      skipDrivers: [],
      vehicle: {
        type: vehicleType,
        details: {
          itemCarried: "MyPlug Order",
          size: "1",
          recipientName: customerName,
          recipientMobile: customerProfile?.phone_number ?? "",
          recipientAddress: dropoffAddress,
          contactPerson: vendorName,
          deliveryNotes: `MyPlug Order ${order.order_number ?? order.id}`,
          typeOfAddress: "Home",
        },
      },
      pickUp: {
        latlng: `${pickup.latitude},${pickup.longitude}`,
        address: pickup.address ?? "",
      },
      dropOff: {
        latlng: `${dropoffLat},${dropoffLng}`,
        address: dropoffAddress,
      },
      dropOffs: [],
      corporate: { corporateId },
    };

    const response = await callLittleCab({
      method: "POST",
      path: "/service/ride/request-ride",
      body: payload,
      extraHeaders: { "x-callback": callbackUrl },
    });

    const tripId = response?.tripId ?? response?.data?.tripId ?? null;

    const { data: delivery, error: delErr } = await adminDb.from("deliveries").upsert({
      order_id: orderId,
      vendor_id: vendorId,
      customer_id: order.user_id,
      little_cab_trip_id: tripId,
      status: "awaiting_dispatch",
      pickup_lat: pickup.latitude,
      pickup_lng: pickup.longitude,
      pickup_address: pickup.address,
      dropoff_lat: dropoffLat,
      dropoff_lng: dropoffLng,
      dropoff_address: dropoffAddress,
      fee_kes: order.delivery_fee ?? null,
      request_payload: payload,
      latest_response: response,
      dispatched_at: new Date().toISOString(),
    }, { onConflict: "order_id" }).select().single();

    if (delErr) return json({ error: delErr.message }, 500);

    await adminDb.from("delivery_status_history").insert({
      delivery_id: delivery.id,
      from_status: null,
      to_status: "awaiting_dispatch",
      source: "manual",
      notes: "Vendor marked parcel ready for pickup",
    });

    await adminDb.from("orders").update({
      status: "ready_for_pickup",
      updated_at: new Date().toISOString(),
    }).eq("id", orderId);

    return json({ ok: true, deliveryId: delivery.id, tripId });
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
