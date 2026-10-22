# Booking recovery - 19 October 2026

OR2610170001 received HTTP 500 from request-ride, with no usable trip ID. The confirmed existing trip was later linked using the ID supplied by the owner. The backend now tracks that trip and retrieves its codes. The error alone cannot establish whether Little Cab created the ride before failing or created it through another path.

## Released backend

Migration 20261019180000_booking_response_recovery.sql and Edge Functions little-cab-worker, little-cab-webhook, little-cab-sync and little-cab-reconcile are deployed.

Every new submitted booking saves a private attempt record and exact request body before the provider POST. Its callback URL includes the attempt UUID. An authenticated provider callback can link the returned trip to that attempt even if the booking request returned an error. The callback fetches the existing ride status to obtain codes; scheduled sync retries persisted callback recovery and status reads. A race between response and callback cannot replace a different trip. Old attempt references cannot attach to newer attempts.

If an error response contains tripId/TripId, the worker performs a GET status lookup and attempts recovery. The trip ID stays out of API logs. A failure with no trip reference remains needs_review; it never automatically retries the ride POST. A successful callback received during an errored POST keeps the parcel booked.

Admin Deliveries has Fetch and link existing Little Cab trip: select Little Cab, enter its trip ID and reconciliation note, confirm reconciliation, then fetch. The admin-authenticated endpoint GETs provider status and checks the returned trip/corporate ID when supplied before linking. It applies actual progress and codes without inventing them or marking receipt confirmed. Admin links are audited. This action is for parcels with no existing delivery record; replacement bookings retain the existing separate reconciliation workflow. Queued/processing/submitted bookings cannot be linked manually.

Private attempt data and recovery functions are inaccessible to customers/vendors. Customer end-code confirmation/refresh rules remain unchanged. There is no automatic guess based on rider name, phone, route or order timing.

## Website and app UI

Vendor acceptance leaves a compact inline waiting button and does not open a loading dialog. The success dialog opens when the pickup code becomes available. Rider details remain available from the button afterward. Uncertain bookings show Confirming booking and admin assistance text. Admin wording explicitly says a ride may already exist.

Both production builds passed. The app vendor component and shared backend source match the website, and native assets were copied successfully for Android/iOS. Website publication and native app release are still required; no frontend release, commit or push was performed.

## Validation and limits

Thirty-seven booking/contract/handover tests passed, including a compact callback recovering a missing booking and fetching codes, private handling of an error response trip ID, and admin authorization/validation. Database rehearsals and post-apply checks cover idempotence, stale attempt denial, private recovery access, unauthenticated link denial and conflicting-trip protection, with all fixtures and queued wakeups rolled back. No test requested a real rider. Vendor acceptance remains enabled, with normal Nairobi hours enforced.

A separate broader auth suite has one pre-existing expectation mismatch: NativeAuthReturnHandler now routes to the callback page instead of exchanging the code itself. That source was not changed here. Eight other tests in that suite passed; the dedicated 37 booking tests pass.

The supplied Little Ride APIs.postman_collection.json documents request-ride and GET /service/ride/<TRIPID>/status, but no lookup by merchant order/attempt reference. If no trip ID is returned and no callback arrives with our correlation parameter, automatic discovery is not possible through the documented APIs. An admin must obtain the ID from Little Cab's dashboard. Little Cab should confirm that callback query parameters are preserved and supply a merchant-reference lookup/idempotency contract; the next real booking must verify actual callback recovery.

Final live audit: acceptance remains enabled; OR2610170001 is now recorded delivered and retains its end code. No rehearsal trip was committed. The deployed reconciliation endpoint returned 401 to an unauthenticated probe.
