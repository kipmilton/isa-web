# Vendor order clarity and DHL API access - 20 October 2026

## Vendor app

New order cards have a prominent Accept order button without opening details. Repeated summary cards and courier explanations are removed. The detail screen places acceptance above pickup/download information. Pickup address is collapsed; recipient name, product variants, quantities, gift and packaging instructions remain accessible. Existing pickup-code success dialogs remain available. Repeated delivery progress wording is reduced, and closed-hours/paused reasons remain short. Already accepted or verification-pending parcels do not show another acceptance action.

Direct acceptance still uses the authenticated backend, paid-order checks, 08:00-22:00 Nairobi hours and temporary-pause availability. No authorization or booking safety checks were bypassed.

## DHL correction

The owner confirmed that MyDHL API access is still pending. The attached text is documentation, not account credentials. An active DHL Express account and issued API credentials are prerequisites for account rates and shipment services.

The hardcoded domestic KSh 2,000 fee has been removed from new quote paths. The KSh 2,000 Little Cab cutover remains only a routing threshold, not a DHL charge. Higher Little Cab estimates require a separate DHL quote and cannot turn into a fixed DHL price. Domestic and international DHL forms now request a shipping quote in Admin Tickets; no payable order is created. Existing paid order prices are unchanged.

Migration 20261020160000_dhl_account_quotes_only.sql rejects insertion of new flat-rate DHL quotes, blocks reuse of old flat quotes for new checkout linking, and adds authenticated request_delivery_shipping_quote for Kenya and international destinations. The payment function checks quote policy for both web and app initialization. Already verified/paid settlements are preserved.

Deployed functions: little-cab-estimate, little-cab-worker, myplug-pay. App and website source have the matching quote-request behavior. The backend is deployed; website publication and an updated native app release are separate and have not been performed.

## API preparation and remaining dependency

The official guide supports account rating, shipments/labels, pickup and tracking. The current public 3.3.4 schema download returned unavailable, so the rate-client request fields were checked against DHL's accessible official 2.9.0 reference schema, saved under artifacts/vendor-simple-dhl-live-20261020. Compatibility must be confirmed with DHL's current test credentials/specification before enabling checkout.

supabase/functions/_shared/shipping/myDhl.ts prepares server-only authenticated GET /rates, including actual gross weight/dimensions, addresses, shipping date, explicit billing-currency KES prices, a fixed DHL hostname, timeout and no redirects. It defaults to the test environment, preserves actual returned prices, and rejects missing account/package data or unsupported currency. Tests use mocked responses; no DHL account-rate request was made. This helper is NOT wired into live checkout or automatic shipment creation yet. Merely configuring credentials will not enable shipment booking.

Ask DHL for an Express account (if not already held), MyDHL API test credentials and shipper account number, then production activation. Confirm domestic Kenya service availability and the current REST schema. Configure server secrets DHL_API_USERNAME, DHL_API_PASSWORD, DHL_ACCOUNT_NUMBER and DHL_ENVIRONMENT; never use VITE_ variables for them. Before live activation, validate real packed parcel weights/dimensions, available products, customs information for international goods, rates/currency, shipment labels/pickup and tracking. Customer phone/name stay private to the delivery provider and admins.

The earlier phrase manual booking meant an admin arranging a DHL shipment outside MyPlug and recording its waybill. Automatic DHL shipment creation is still blocked by missing API access and the unverified shipment workflow; the guide alone does not activate it.

## Validation

61 targeted tests passed: direct card acceptance, closed-hours/verification/accepted-state guards, error feedback, account-rate transport, missing credentials/package/currency rejection, removal of flat prices, payment guards, shipping/quote requests, and existing Little Cab code/recovery flows. Both production builds and app TypeScript passed. Final assets copied to Android and iOS.

Database rehearsal, apply and verification cover forbidden new flat quotes, approved quote linking, immutable routing, placeholder checkout rejection, domestic/international inquiry creation, idempotence, admin visibility, customer reply access, other-user isolation and unchanged historical paid amounts. All fixture orders, quotes, tickets and transactional wakeups were rolled back. No real ride, shipment or payment was requested by tests.
