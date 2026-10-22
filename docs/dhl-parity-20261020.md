# DHL delivery parity - 20 October 2026

The website's destination choices now also exist in the app: Nairobi/environs, rest of Kenya, and international. Existing app payment, back-dismiss, success, gift defaults and VAT-inclusive product prices remain intact. The shared destination form follows the checkout styling and supports mobile/dark layouts.

## Corrected routing and prices

The website previously changed only its displayed carrier for explicit DHL destinations while the server still quoted Little Cab. Its international path sent placeholder coordinates (0,0) into the local quote API. The new endpoint accepts an explicit shipping zone and structured destination. Domestic DHL is saved server-side as DHL, using the existing MyPlug tariff of KSh 2,000 per vendor parcel, independent of Little Cab availability. This is a MyPlug tariff, not a live DHL API quote. Selecting two stores produces two parcels and KSh 4,000. Local fee-based routing retains its prior policy.

The server validates domestic county/town/postal-code selections against the website's existing location catalog and resolves its coordinates/address itself. Client price, courier and coordinate overrides cannot change the domestic tariff or routing. International local-quote requests and placeholder/outside-Kenya coordinates are rejected. Saved quotes are immutable to customers, and the authenticated quote linker verifies all parcel quotes and saves the authoritative destination onto the order. Its additional guard prevents legacy placeholder quotes from reaching checkout. Historical prices are not rewritten.

## International quote requests

The owner selected request-a-quote before payment. The form collects destination country/city/street/postal code, recipient and phone. It creates an International shipping quote ticket in the existing Admin Tickets inbox through an authenticated RPC. The server resolves product names/vendors itself, validates inputs, rate limits submissions and makes retries idempotent. Product variants are aggregated for the request. No payable order or payment is created. Admins can reply using existing support; the customer reads the reply in Help & Support. This is an inquiry workflow, not an international rate/booking API or an approved-quote payment workflow.

## Vendor and customer status

The vendor progress RPC includes only the parcel's courier provider and its previous safe fields; it does not expose customer contact details. DHL parcels show collection pending/courier booked/with courier rather than a Little Cab assignment spinner. The existing manual booking/waybill process remains in Admin Deliveries. No automatic DHL shipment creation, label generation or DHL tracking polling is configured.

My Shipping keeps unbooked vendor parcels visible alongside booked parcels, using saved quote providers to label pending DHL deliveries. It displays DHL courier labels, admin-recorded waybills and safe HTTPS tracking links. Little Cab code controls are not rendered for DHL cards. Arrival dates remain unconfirmed until supplied through the existing operational workflow.

## Backend release

Applied migration: 20261020120000_dhl_destination_quotes.sql.
Deployed Edge Function: little-cab-estimate, with private shared shipping destination/catalog helpers.
Project: cwaeldxeuqxzcohnflun. No new provider secrets were needed for this manual tariff/booking workflow.

## Validation

58 quote, shipping, support, booking-recovery and rider-handover regression tests passed; two additional app/website quote-link tests passed (60 unique tests). The final DHL suite has 11 tests, all passing. Website and final app production builds passed. App TypeScript passed after adding the missing InternationalCountry declaration to the supplied catalog. Shared UI, catalogs, tracking service and backend source hashes match across repositories. Final app assets are copied to Android and iOS separately from publishing a native release.

Database rehearsal, apply and post-apply verification passed: anonymous quote-request denial, destination persistence, immutable routing, placeholder-checkout denial, no order created for an inquiry, idempotent ticket creation, admin visibility, customer reply visibility, and other-user isolation. All fixture quotes, order changes, tickets and queued transactional work were rolled back. No real DHL/Little Cab booking or payment was made by these tests.

Website publication and an updated app release are still required. No commit, push or frontend publication was performed. Actual browser/device rendering and an operational DHL collection remain to be verified after release.
