# Order/payment recovery — 17 October 2026

## Production outcome

Deployed the corrected `myplug-pay` function to project `cwaeldxeuqxzcohnflun`.
Rehearsed and applied migration `20261017160000_align_admin_order_update_access`.
The live database had admin SELECT access but no corresponding admin UPDATE
policy. An UPDATE test under an authenticated admin identity now returns one
row; the test transaction was rolled back.

Queried Pesapal through the verification webhook for all eight affected orders.
OR2610170001, OR2610170002, OR2610170003, OR2610170004 and OR2610170007 now have
completed payment status, paid order status, trusted payment confirmations and
per-vendor fulfillment records awaiting acceptance. Authenticated vendor RPC
checks confirmed each order is visible to its own vendor.

Pesapal reports OR2610170005 and OR2610170006 pending, and OR2610170008 failed.
These orders were not confirmed as paid.

OR2610170002 was blocked because Pesapal collected KSh 1,083 against a KSh
1,082.80 order/transaction. Verification now permits only the exact next whole
shilling for KES, retaining the original order total and provider response.
Other amount discrepancies and currency mismatches remain rejected. Fresh
provider verification succeeded after deployment.

Customer/vendor notification jobs were queued for the five recovered orders.
At final verification, OR2610170001's job was sent and the other four remained
pending. Vendor visibility does not depend on email completion.

## Implementation and deployment scope

Linked app payments now use the same trusted confirmation and settlement flow
as website payments. Repeated successful callbacks can repair missing records.
The status endpoint rechecks successful app payments as well as pending ones.

Live function backups and recovery evidence are in
`artifacts/order-payment-recovery-20261017`. The live `little-cab-sync` source
is an older courier-only poller and differs materially from this repository's
version. It was backed up but not replaced during payment recovery. The local
shared polling settlement improvement has therefore not been deployed through
that function. The website UI error-message changes also remain local; the
production database policy correction works with the current website.

## Rechecking

`node scripts/diagnose-order-payments.mjs` inspects policies, order transaction
links and confirmations using a read-only transaction.

`node scripts/recover-order-payments.mjs verify` records current recovery state.
`node scripts/recover-order-payments.mjs access` verifies vendor RPC visibility
and rehearses admin UPDATE access in a rolled-back transaction.
`node scripts/recover-order-payments.mjs reconcile OR2610170002` requests a fresh
provider verification and reconciliation for that specific order.

These scripts use the authenticated linked Supabase CLI and verified TLS, and
never print access tokens or database passwords. Reconciliation performs real
payment-state writes and queues normal order notifications.

Validation: 33 backend release, delivery contract and website delivery tests
passed, including KES rounding, rejection of underpayments, provider identity
checks and confirmation-before-settlement. The prior frontend build passed;
subsequent changes affect only backend verification and operational scripts.

## Live booking test: OR2610170002

The user explicitly authorized one real rider. Deployed little-cab-book and
little-cab-worker, recorded vendor acceptance through vendor_order_action, and
let the durable queue process the booking. Cron claimed it before the scoped
manual invocation, which therefore processed zero jobs. One successful provider
booking POST returned HTTP 200. Delivery 41c35adf-82c7-4c71-9a25-836a2c41d5f1
has trip 9952C478-2348-46CB-A83B-D9F9DD25E07D-2026-10, driver_assigned status,
and saved driver contact details. Booking attempts: 1; no booking error.

The old live booking function sent blank rider email/picture values, rejected
by Little Cab's schema. The worker now uses vendor email and HTTPS avatar with
valid MyPlug fallbacks. Acceptance commits before dispatch, and uncertainty
requires reconciliation instead of automatically booking another rider.
Worker diagnostics and order-scoped invocation require the existing sync secret
and retain live/UAT checks. No dispatch settings or activation switches changed.
Delivery tests passed: 25. Evidence is saved in
artifacts/order-payment-recovery-20261017/booking-verification.json.

## Acceptance independent of courier validation

Applied migration 20261017180000_accept_orders_before_courier_validation.
Missing pickup/delivery details now persist accepted/preparing fulfillment with
booking_state blocked and a specific admin follow-up reason. Existing asynchronous
booking failures never undo acceptance. Payment/ownership and terminal-order checks
remain enforced. A rolled-back production rehearsal and post-apply verification
confirmed vendor preparing status, idempotent acceptance, and admin Needs attention
visibility. Delivery tests passed: 25. No new real orders or rides were created
by these tests. Evidence: acceptance-rehearsal.json and acceptance-verification.json
in artifacts/order-payment-recovery-20261017.
