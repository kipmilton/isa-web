# Little Cab Delivery Integration — Implementation Plan

Full rollout of Little Cab as MyPlug's delivery partner, with vendor pickup gating, customer address book, checkout estimates, vendor-controlled dispatch, webhook tracking, and hardened backend. Because the spec is large, I'll ship it in **4 phases** so each phase can be reviewed and tested before the next lands. All Little Cab HTTP traffic stays server-side.

---

## Phase 1 — Foundations (DB + Little Cab core)

### Database migrations
- Extend `vendor_pickup_locations`: `google_place_id`, `gps_accuracy_m`, `location_source` (`GPS` | `GOOGLE` | `MANUAL`), `last_updated_at`.
- New `customer_addresses` columns (or use existing): `google_place_id`, `gps_accuracy_m`, `location_source`. Keep existing `is_default` + `ensure_single_default_address` trigger.
- New tables:
  - `delivery_estimates` — order/cart snapshot, pickup/dropoff coords + addresses, fee, currency, raw response, created_at (append-only, no overwrites).
  - `deliveries` — `order_id`, `little_cab_trip_id`, status, driver info, pickup/dropoff, fee, request payload, latest response, timestamps.
  - `delivery_events` — every webhook + manual sync event with raw payload.
  - `delivery_status_history` — normalized status transitions per delivery.
  - `little_cab_api_logs` — endpoint, request, response, http_status, latency, retry_count.
- All new tables: `GRANT` block + RLS. Customers see their own delivery/estimates; vendors see deliveries for their orders; admins full access; service_role for edge functions.
- Add `products` gating helper: RPC `vendor_has_pickup_location(uuid) returns boolean` used by UI (not enforced in DB — kept in UI + edge function that creates products for clear error message).

### Secrets
Request via `add_secret`: `LITTLE_CAB_HOST`, `LITTLE_CAB_USERNAME`, `LITTLE_CAB_PASSWORD`, `LITTLE_CAB_CORPORATE_ID`, `LITTLE_CAB_VEHICLE_TYPE`, `LITTLE_CAB_WEBHOOK_SECRET`.

### Edge functions (shared module)
- `supabase/functions/_shared/littleCab/` — auth (token cache with expiry refresh), HTTP client with 3-retry exponential backoff, request/response logger writing to `little_cab_api_logs`.
- `little-cab-estimate` — inputs pickup + dropoff, calls Little Cab fare estimate, stores in `delivery_estimates`, returns fee.
- `little-cab-book` — vendor-only invocation; validates order ownership + status = `preparing`, calls `/service/ride/request-ride` with `x-callback` pointing to `little-cab-webhook`, stores `little_cab_trip_id`, transitions order → `ready_for_pickup`.
- `little-cab-cancel` — admin/vendor cancels an active trip.
- `little-cab-webhook` — public endpoint validating shared secret in URL/query, matches `tripId`, appends `delivery_events`, updates `deliveries.status` + `delivery_status_history`, updates order status, relies on Supabase Realtime for client updates.
- `little-cab-sync` (cron) — every 5 min, poll status for active-only deliveries.

---

## Phase 2 — Vendor pickup location gating

- New route/section **"Pickup Location"** in Vendor Dashboard sidebar.
- `VendorPickupLocation.tsx` page:
  - Empty state: two big cards — "Use My Current Location" and "Choose Another Location".
  - GPS flow: `navigator.geolocation`, warn if `accuracy > 50m`, reverse-geocode via Google connector, editable marker, save.
  - Search flow: reusable `GoogleLocationPicker` component (Places Autocomplete + draggable Google Map marker).
  - Displays current pickup with address, coords, source badge, accuracy, last updated. Edit / Replace actions reuse the same picker.
- Gate product upload UI in `VendorProductManagement.tsx` and `VendorProductImport.tsx`: if no active pickup location, show a locked banner with CTA linking to Pickup Location page; hide/disable add-product buttons.
- Products no longer carry lat/lng — delete usage in product forms, rely on `vendor_pickup_locations` join. (Existing columns stay but unused; no data migration needed.)

---

## Phase 3 — Customer addresses + checkout + payment gating

- **Address book UI** under Profile → Addresses using `customer_addresses` and the same `GoogleLocationPicker`. Add / edit / delete / set default. Label field with presets (Home / Work / Favourite / Custom).
- **Checkout delivery location step** in `CheckoutModal.tsx`:
  1. Default saved address (auto-selected).
  2. Other saved addresses list.
  3. "Use My Current Location" (GPS + optional save).
  4. "Choose Another Address" (picker).
- On selection, call `little-cab-estimate` (debounced) with the vendor's pickup coords + chosen delivery coords. Show Products Total / Delivery Fee / Grand Total. Store estimate id on the cart/order.
- Payment flow unchanged (PesaPal / PayPal), but the delivery fee sent is the stored estimate. On payment success: order goes to `paid` → `awaiting_vendor_acceptance`. **No Little Cab call yet.**

---

## Phase 4 — Vendor order lifecycle + tracking UI

- Vendor Orders screen: show new statuses with actions:
  - `awaiting_vendor_acceptance` → **Accept** / **Reject**.
  - `preparing` → **Ready for Pickup** (only this triggers `little-cab-book`).
  - `dispatched` → read-only Little Cab status pill + driver info.
- Order detail shows customer name, phone, delivery + pickup addresses, products, notes, fee, total. (Existing address-privacy memory still holds for chat; order screen is the vendor's one authorized view for dispatch.)
- Customer order tracking page subscribes to `deliveries` via Supabase Realtime and renders the status timeline (`Awaiting Dispatch` → `Driver Assigned` → … → `Delivered`).

---

## Non-negotiables applied throughout
- Little Cab credentials/webhook secret only in edge-function env; never in frontend.
- Webhook validates shared secret before mutating anything.
- All Little Cab calls logged to `little_cab_api_logs`; retries capped at 3 with exponential backoff; admins notified on final failure (notification event).
- Single reusable `GoogleLocationPicker` returns `{address, latitude, longitude, placeId, accuracy, source}`.
- No polling for completed deliveries.

---

## Technical details

**New tables (grants + RLS included in migration):**
```text
delivery_estimates(id, order_id?, cart_ref?, vendor_id, customer_id?,
  pickup_lat, pickup_lng, pickup_address,
  dropoff_lat, dropoff_lng, dropoff_address,
  fee_kes, currency, raw_response jsonb, created_at)

deliveries(id, order_id UNIQUE, vendor_id, customer_id,
  little_cab_trip_id UNIQUE, status, driver_name, driver_phone, driver_picture,
  pickup_lat/lng/address, dropoff_lat/lng/address,
  fee_kes, request_payload jsonb, latest_response jsonb,
  created_at, updated_at, completed_at)

delivery_events(id, delivery_id, trip_id, event_type, payload jsonb, received_at)

delivery_status_history(id, delivery_id, from_status, to_status,
  source ENUM('webhook','sync','manual'), notes, created_at)

little_cab_api_logs(id, endpoint, method, request jsonb, response jsonb,
  http_status, latency_ms, retry_count, created_at)
```

**Order status additions:** `awaiting_vendor_acceptance`, `vendor_rejected`, `preparing`, `ready_for_pickup`, `dispatched`, `driver_assigned`, `in_transit`, `delivered`, `delivery_failed`, `delivery_cancelled`.

**Little Cab endpoints wired** (from your Postman collection): `GET /app/token` (Basic auth), `POST /service/ride/estimate`, `POST /service/ride/request-ride` (with `x-callback` header), `POST /service/ride/<TRIPID>/cancel`, `GET /service/ride/<TRIPID>/status`.

**Vehicle type / corporate ID** come from `LITTLE_CAB_VEHICLE_TYPE` / `LITTLE_CAB_CORPORATE_ID` secrets so operations can adjust without deploys.

**Reusable picker:** `src/components/location/GoogleLocationPicker.tsx` using the already-connected Google Maps browser key.

---

## What I'll skip / defer unless you flag it
- No migration of existing legacy `delivery_orders` / `delivery_personnel` rows — they stay archived per your last delivery-refactor decision.
- No changes to PesaPal/PayPal internals; only the delivery-fee source changes.
- No SMS notifications; Little Cab calls the vendor phone directly.

Reply **"proceed"** and I'll start with **Phase 1** (migration + secrets request + edge-function scaffolding).