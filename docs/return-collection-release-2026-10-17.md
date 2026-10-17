# Return collections and cash refunds — 17 October 2026

App source and native bundles were not modified. Existing return statuses remain pending, approved, rejected and completed. Outbound delivery worker/sync were not redeployed: live inspection confirmed both schedules active, dispatch/live flags true, PARCELS configured, and worker source matching the app repository. An older needs_review fulfillment was not retried.

## Website workflow

- Vendor dashboard > Returns: accept a pending return with notes. Admin > Returns also provides approval controls.
- Approval queues collection from the saved customer delivery destination to the original vendor pickup location, falling back to the current active vendor location when no outbound delivery snapshot exists.
- For refund returns, approval atomically credits the purchased order item's total_price in KES to the customer's cash refund ledger and records an equal vendor debit. Delivery charges and separate order-level charges are excluded. Exchange/replacement returns do not credit cash. Existing approved returns are not backfilled or credited again.
- Customer wallet displays cash refunds separately from loyalty points. These are internal wallet credits, not a PesaPal/M-Pesa/card refund. Checkout spending and cash payout execution are not implemented; support must handle payout. Never issue a second refund externally without reconciling this liability.
- Vendor wallet uses server-calculated earnings, withdrawals and return deductions. Negative available balances preserve liabilities. A database guard prevents withdrawal approvals from ignoring return deductions.
- Collection progress refreshes every 30 seconds. The worker polls Little Cab every minute; it does not modify the outbound delivery record or its customer-facing delivered status.
- Vendor/admin can confirm receipt once the courier reports delivered. This completes the existing return and does not create another wallet credit.

## Booking exceptions

Each collection is claimed once with a database lock and unique attempt ID. Pre-submission failures retry with backoff up to five attempts. Any unknown outcome after submitting a booking becomes needs_review and is never blindly replayed. Failed/cancelled collections and routes quoted above KSh 2,000 require support intervention; there is no automatic DHL return booking. Vendor screens do not expose private customer route/contact snapshots.

## Release and verification

Applied only migration 20261017090000_return_collection_wallet and deployed only return-collection-worker to cwaeldxeuqxzcohnflun. myplug-return-collections is active; scheduled invocations returned HTTP 200 with processed=0 and no collections/refund entries. The migration was first compiled against the hosted schema in a transaction which was rolled back.

PGlite tests cover exact line reversal, repeated vendor/admin approval, ownership, collection direction, receipt gates, non-regressing courier status, withdrawal liabilities, wallet privacy, and replacement without refund. Worker tests cover reversed contacts, one booking submission, persisted trip, uncertain-result handling and preflight retry. The website production build and 43 existing delivery/product regression tests passed.

Publish the website through the normal hosting process to expose the new controls. No physical rider dispatch, customer collection, vendor receipt or cash payout was performed during deployment. An operator-approved current route/contact is required for the live booking probe; do not manufacture a successful payment or reuse unrelated customer addresses.
