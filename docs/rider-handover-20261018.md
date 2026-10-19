# Rider codes and customer handover — 18 October 2026

Website and app now have the same vendor rider popup and customer handover flow. Frontend source and builds are prepared; website publication and app release remain separate.

## Vendor and admin behavior

After successful acceptance, the vendor sees “Assigning you a rider.” Acceptance remains committed when booking is blocked or requires review. The popup shows the actual pickup code once a delivery and code exist, independently of whether the provider supplied all contact details. It displays rider name, phone and registration when available. Pending acceptance popup state survives order-list refreshes; codes are not cached in browser storage.

Admin Deliveries includes rider name/phone/registration, pickup code and optional end-code fields. A valid manual Little Cab assignment requires a pickup code and rider contact details. The existing reference/reconciliation/audit checks remain. Automatic retry requires accepted, paid, verified, unbooked eligible parcels and a note; it respects the temporary pause and Nairobi acceptance hours. An uncertain previous attempt requires reconciliation. A replacement clears old codes, receipt confirmation, feedback and obsolete rider email jobs.

## Customer behavior

My Orders and My Shipping expose “Received your order?” / “Get rider code” for ready parcels. The customer checks that the order is correct and in good condition and presses Confirm. A server action verifies ownership, paid state and parcel progress, marks the parcel delivered, and reveals its end code. The whole order becomes delivered only when all vendor parcels are delivered. Confirmation is idempotent and does not restart an existing delivery/return window.

“Get latest” reads Little Cab status through the authenticated server endpoint, with a 10-second per-parcel throttle. Background code sync continues for up to 24 hours after customer confirmation until provider completion, without reopening delivered status. The UI offers `0782009417`, an optional 1–5-star delivery-experience rating and an optional review. Feedback is stored per parcel and visible in Admin Deliveries. Existing product reviews remain separate.

## Codes and callback compatibility

Observed provider fields are `metrics.otp.startTrip` and `metrics.otp.endTrip`, both four-digit strings. Codes are stored in the private `delivery_handover` table. Vendor RPCs reveal only the owned parcel's pickup code. Customer RPCs disclose eligibility, confirmation and feedback but no codes. The end code is returned only by the authenticated confirmation/refresh Edge Function after ownership and receipt checks.

Authenticated clients cannot SELECT raw delivery request/response columns; vendor access continues through safe RPCs. The delivery payload trigger strips OTPs before rows reach Realtime. Raw webhook events remain admin-only. Existing customer tracking queries were updated to use explicit permitted columns.

The live integration had legacy webhook/sync deployments. The updated webhook accepts the observed compact department events and full snapshots without `departmentID`, validates a supplied corporate ID and the existing shared secret, and includes OTP rotation in its deduplication key. The actual stored full corporate IDs match the booking. Driver phone/name/car aliases are normalized without treating a string driver account identifier as a person's name. Stored event timestamps are preserved across that normalization, preventing stale replay from replacing a fresh code.

## Email behavior

Vendor rider emails include the pickup code and rider details. Customer on-the-way emails are queued at pickup/in-transit, include rider details, and explain that the rider will call on arrival. Customer emails never contain pickup or end codes.

The durable rider email outbox has immediate transactional wakeup and the existing scheduled notification worker as recovery. Jobs are deduplicated per delivery and audience. Missing contact details become actionable admin errors; no incomplete contact email is sent. SMTP failure cannot undo acceptance or booking. Finished-trip emails are skipped. Interrupted sends are held for review, and admin can retry after checking logs. “Submitted to mail server” is distinct from recipient delivery; the previously reported Microsoft/Truehost block remains an external deliverability issue.

Historical code recovery does not enqueue historical rider emails. The live outbox remained empty during release verification. All database fixtures and queued network work were rolled back; no rider was requested, and no historical customer/vendor email was sent.

## Deployed backend

Project: `cwaeldxeuqxzcohnflun`.

- `20261018190000_delivery_handover_codes.sql`
- `20261018193000_courier_event_contact_compatibility.sql`
- `20261018200000_partial_rider_contact_notifications.sql`
- `20261018203000_replacement_handover_isolation.sql`
- Edge Functions: `customer-rider-code`, `little-cab-worker`, `little-cab-webhook`, `little-cab-sync`, `website-order-worker`, `website-send-email`.

Previous function source and migration rehearsals/verifications are under `artifacts/rider-handover-20261018`.

## Validation

Production builds passed for website and app; app TypeScript passed. Android and iOS assets were copied from the final app build. Forty-eight targeted tests cover existing dispatch/auth/hours/shipping behavior and new endpoint ownership, checkbox gating, fresh-code reads, reviews, email audiences, contact omissions and callback shapes. Rollback rehearsals and post-deployment checks verify vendor/customer isolation, manual rider updates, multi-parcel completion, rotating codes after confirmation, stale replay, deduplicated jobs, active notification scheduling and replacement cleanup. Live unauthenticated probes rejected access to the customer code, webhook, sync and notification worker endpoints.

The temporary vendor acceptance pause is still enabled. No real-device rider handover or inbox delivery test was performed; those require the next authorized live delivery and released frontends.
