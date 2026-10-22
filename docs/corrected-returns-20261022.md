Corrected live return operations — 22 October 2026

The operator corrected the physical return target from OR2610170002 to OR2610170001, requested completed return records for OR2610170001 and OR2610170003, and then explicitly authorized both wallet refunds immediately.

Applied results:

- OR2610170001: outbound order/fulfillment marked delivered (the schema's completed-order state); linked customer/vendor and admin return records both completed. KSh 700 credited to its customer's cash-refund wallet and deducted through the vendor reversal ledger. Physical customer-to-vendor collection booked with LittleCab trip `12FE9E6A-6BE8-48D5-9D75-25CA4590D5A9-2026-10`. A subsequent read synchronized both provider codes; the customer's start code is available, while the vendor's end code stays hidden until receipt confirmation.
- OR2610170003: order/fulfillment marked delivered, both linked return records completed, KSh 700 credited to its customer's wallet and deducted from the vendor balance. No return collection row exists, and no new ride was requested. The previously archived delivery remains in the private maintenance audit.
- OR2610170002: erroneous return rejected in both linked tables. No wallet refund was issued. Its earlier POST returned HTTP 500 without a trip ID; the collection remains `needs_review`, explicitly prohibited from retry. Cancellation of a possible provider-side ride cannot be confirmed without a trip reference from LittleCab. It must not be described as cancelled.

Both KSh 700 entries belong to vendor `bf8cf78c-35b3-491d-aea7-d288d879f7d6`, giving a total vendor deduction of KSh 1,400. These are internal wallet credits, not external card/M-Pesa payouts. No payment-confirmation rows, purchased prices, or original delivery timestamps were invented or changed.

Return IDs:

- OR2610170001: `2deebaf6-8f77-45ec-ac95-8b1ed2145d22`
- OR2610170003: `25528093-5cee-4573-bbdf-f3cb872bf9c1`

Controls and validation:

- Both migrations `20261022100000` and `20261022120000` were rehearsed against the hosted schema in rolled-back transactions before application. The return worker was deployed with the existing sync-secret authentication.
- The corrected data changes and refunds were rehearsed and verified before commit. Mirrored `order_returns` statuses and the owning vendor's `return_collection_list` projection both showed the two completed returns.
- Normal return eligibility and status guards were restored before commit. The support exceptions existed only for the exact named orders inside the maintenance transaction. The private `order_maintenance_audit_20261022` table retains the authorization, prior state, refund totals, and archived cancelled-delivery records.
- An operator-recorded completed return may still have a physical collection pending. Its wallet entry remains unique; a later vendor receipt cannot credit a second refund. Ordinary returns continue settling on receipt.
- Isolated PostgreSQL tests cover collection claims for recorded completed returns and receipt after early authorized refund. Eleven focused UI/worker/DHL tests passed.
- The confirmed ride was refreshed with `processed=0`, proving the follow-up polled the existing trip rather than submitting another booking. Both provider codes were saved without exposing them in operation artifacts.

Provider fixes:

- LittleCab may return top-level `tripStatus=RATED` with nested `status.tripStatus=ENDED`. The parser now falls through unrecognized metadata to the recognized nested progress value.
- The earlier return payload sent empty rider email/picture fields. Prior provider schema errors identified these as invalid. The worker now supplies saved customer contact metadata or valid MyPlug fallbacks and persists request/response evidence privately.

Operational reports are in `artifacts/order-return-reset-20261022/corrected-*.json`. Frontend presentation improvements for completed records with pending physical collection are local changes; backend return records, wallet entries, and the OR2610170001 booking are live.
