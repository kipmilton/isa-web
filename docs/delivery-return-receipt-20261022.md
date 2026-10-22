Delivery and return receipt changes — 22 October 2026

Customer requests remain pending until an admin approves. Approval queues one reverse collection and does not create wallet credit. Vendor approval attempts, including direct status updates, are rejected by the database. Only the owning vendor can confirm receipt. Receipt completes the return and records one exact purchased line refund; the existing vendor balance and customer refund wallet read that same ledger entry. Repeat confirmations cannot create another credit. Existing credits from earlier approvals are preserved and are not refunded twice.

LittleCab returns give the customer the provider start code. The provider end code remains private until the vendor clicks Received. Receipt is available after courier pickup/in-transit/delivery and only once an end code is saved, avoiding the deadlock of waiting for courier completion before releasing its completion code. Polling continues for delivered parcels awaiting a code. A known booked trip remains booked if subsequent status ingestion fails.

DHL returns use tracking and vendor receipt rather than ride codes, per the requested workflow. Approval snapshots the reverse postal addresses and measurements for the returned purchased item only. The worker obtains a fresh production account rate, requests collection once, saves provider evidence and the waybill, and polls DHL tracking. Customers can download their return label; the label endpoint checks shipment ownership or admin access. Unknown booking outcomes require reconciliation and are never automatically resubmitted. International returns require customs review.

DHL checkout no longer relabels sandbox quotes as production rates. International checkout is blocked before payment because automated shipment creation currently requires domestic addresses; the customer receives a customs-review message. Preview quotations remain available.

Release status: implemented and validated locally; no hosted migration, function deployment, website publication, or physical carrier dispatch performed.

Release order:

1. Apply `supabase/migrations/20261022100000_return_receipt_settlement.sql` after the existing DHL and return migrations.
2. Deploy `return-collection-worker`, `dhl-quote`, and `dhl-label`, including their shared modules.
3. Publish the website build. Existing schedules invoke the return worker; no new schedule is needed.
4. Validate production carrier credentials and dispatch settings, then run an authorized physical collection for each carrier. DHL requires production environment and `DHL_BOOKING_ENABLED=true`; LittleCab requires its existing production and dispatch settings. Configuration failures are surfaced to support instead of generating test shipments.

Validation:

- 77 delivery, DHL, recovery, handover, and return worker/label tests passed in `artifacts/delivery-return-audit-tests.txt`.
- Focused return UI, worker, and DHL checks: `node --test scripts/test-return-ui.mjs scripts/test-return-worker.mjs scripts/test-dhl-return.mjs`.
- Real isolated PostgreSQL execution: `node scripts/test-return-settlement.mjs`. Covers admin-only approval, deferred refund, receipt gates, role-specific codes, exact line totals, repeat settlement, and reversed DHL postal/item snapshots. The isolated PGlite dependency is under ignored `artifacts/return-validation/node_modules`; installation command is in the script.
- Production Vite build passed; existing bundle-size, mixed-import, and browser database freshness warnings remain.

Operational limits: older DHL orders without saved postal/product quote snapshots require reconciliation before approval. LittleCab routes above the existing KSh 2,000 return limit require support arrangement. Customer cash-refund balances retain their existing payout behavior; checkout spending is not added by this change. Live carrier handoff, collection cutoff behavior, and physical receipt still require a real authorized shipment test.
