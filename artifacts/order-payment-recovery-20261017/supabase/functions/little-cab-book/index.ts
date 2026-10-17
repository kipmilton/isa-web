const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
import { createClient } from "npm:@supabase/supabase-js@2";
import { adminDb, callLittleCab } from "../_shared/littleCab/client.ts";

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

    const { data: order, error: orderError } = await adminDb
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();
    if (orderError || !order) return json({ error: "Order not found" }, 404);

    if (!["preparing", "confirmed", "paid", "awaiting_vendor_acceptance"].includes(order.status)) {
      return json({ error: `Order status must be preparing before dispatch (currently ${order.status})` }, 400);
    }

    const { data: vendorItems, error: itemsError } = await adminDb
      .from("order_items")
      .select("id, product_name, quantity, vendor_id")
      .eq("order_id", orderId)
      .eq("vendor_id", vendorId);
    if (itemsError) return json({ error: itemsError.message }, 500);
    if (!vendorItems?.length) return json({ error: "This order has no items for the authenticated vendor" }, 403);

    const { data: existingDelivery } = await adminDb
      .from("deliveries")
      .select("id,little_cab_trip_id,status")
      .eq("order_id", orderId)
      .eq("vendor_id", vendorId)
      .maybeSingle();
    if (existingDelivery?.little_cab_trip_id) {
      return json({ ok: true, deliveryId: existingDelivery.id, tripId: existingDelivery.little_cab_trip_id, alreadyBooked: true });
    }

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

    const { data: estimate } = await adminDb
      .from("delivery_estimates")
      .select("*")
      .eq("order_id", orderId)
      .eq("vendor_id", vendorId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const dropoffLat = order.delivery_location_lat ?? estimate?.dropoff_lat;
    const dropoffLng = order.delivery_location_lng ?? estimate?.dropoff_lng;
    const dropoffAddress = order.delivery_location_address ?? estimate?.dropoff_address ?? order.shipping_address?.street ?? "";
    if (!dropoffLat || !dropoffLng) {
      return json({ error: "Order is missing delivery coordinates" }, 400);
    }

    const { data: vendorProfile } = await adminDb
      .from("profiles")
      .select("brand_name,first_name,last_name,phone_number")
      .eq("id", vendorId)
      .single();
    const { data: customerProfile } = await adminDb
      .from("profiles")
      .select("first_name,last_name,phone_number")
      .eq("id", order.user_id)
      .single();

    const corporateId = Deno.env.get("LITTLE_CAB_CORPORATE_ID") ?? "";
    const vehicleType = Deno.env.get("LITTLE_CAB_VEHICLE_TYPE") ?? "BODA";
    const projectRef = Deno.env.get("SUPABASE_URL")?.match(/https:\/\/([^.]+)/)?.[1];
    const webhookSecret = Deno.env.get("LITTLE_CAB_WEBHOOK_SECRET") ?? "";
    const callbackUrl = `https://${projectRef}.supabase.co/functions/v1/little-cab-webhook?secret=${encodeURIComponent(webhookSecret)}`;

    const vendorName =
      vendorProfile?.brand_name ||
      `${vendorProfile?.first_name ?? ""} ${vendorProfile?.last_name ?? ""}`.trim() ||
      "MyPlug Vendor";
    const customerName = `${customerProfile?.first_name ?? ""} ${customerProfile?.last_name ?? ""}`.trim() || "Customer";
    const itemSummary = vendorItems.map((item: any) => `${item.quantity}x ${item.product_name}`).join(", ");

    const payload = {
      type: "CORPORATE",
      driver: "",
      rider: {
        mobileNumber: pickup.contact_phone || vendorProfile?.phone_number || "",
        name: pickup.contact_name || vendorName,
        email: "",
        picture: "",
      },
      skipDrivers: [],
      vehicle: {
        type: vehicleType,
        details: {
          itemCarried: itemSummary || "MyPlug Order",
          size: String(Math.max(vendorItems.length, 1)),
          recipientName: customerName,
          recipientMobile: customerProfile?.phone_number ?? order.customer_phone ?? "",
          recipientAddress: dropoffAddress,
          contactPerson: pickup.contact_name || vendorName,
          deliveryNotes: `MyPlug Order ${order.order_number ?? order.id}${pickup.notes ? ` - ${pickup.notes}` : ""}`,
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

    const tripId = response?.tripId ?? response?.data?.tripId ?? response?.id ?? null;

    const { data: delivery, error: deliveryError } = await adminDb
      .from("deliveries")
      .upsert({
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
        fee_kes: estimate?.fee_kes ?? order.delivery_fee ?? order.shipping_amount ?? null,
        estimate_id: estimate?.id ?? order.delivery_estimate_id ?? null,
        request_payload: payload,
        latest_response: response,
        dispatched_at: new Date().toISOString(),
      }, { onConflict: "order_id,vendor_id" })
      .select()
      .single();

    if (deliveryError) return json({ error: deliveryError.message }, 500);

    await adminDb.from("delivery_status_history").insert({
      delivery_id: delivery.id,
      from_status: null,
      to_status: "awaiting_dispatch",
      source: "manual",
      notes: "Vendor marked parcel ready for pickup",
    });

    await adminDb
      .from("orders")
      .update({ status: "ready_for_pickup", updated_at: new Date().toISOString() })
      .eq("id", orderId);

    return json({ ok: true, deliveryId: delivery.id, tripId });
  } catch (error) {
    return json({ error: String((error as Error).message ?? error) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
