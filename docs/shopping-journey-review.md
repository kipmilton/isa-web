# Shopping journey review — 16 October 2026

Reference app: `C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01`.

Backend deployed on 16 October 2026. See [deployment record](backend-release-20261016.md) for the exact shared-project changes and validation. Frontend publication is separate.

## Implemented

| Stage | Behavior and checks |
| --- | --- |
| Shop, chat, product details, gift | Shared naming dialog offers app presets, existing names and custom names. Gift items now persist immediately to the backend instead of a temporary local basket. Collection-change events refresh chat card badges. |
| Cart | Sections per normalized cart name, group subtotal, checkout one group or all groups. Checkout receives a fixed snapshot of the selected items. Successful checkout clears only those cart IDs; other groups remain. |
| Buy now | Opens the actual cart; a new item first passes through naming. No navigation to the unregistered `/cart` route. |
| Location | Saved address, searched location and GPS use saved vendor quotes. Imprecise GPS prompts manual search. GPS no longer assigns every destination to Nairobi. Cart queries include vendor IDs required for quoting. |
| Estimate | Existing app-aligned service sums individual vendor parcels and preserves Little Cab/DHL routing. A failed quote does not become free delivery. |
| Payment | Supports backend `iframe_url` and legacy `redirect_url`. Pending payment reopening resumes polling. The backend reuses pending payment sessions. Status polls cannot overlap or notify success twice. Network verification failure remains pending rather than a confirmed failed charge. |
| Server validation | Initiation checks canonical product prices, quantities, stock, product/vendor eligibility, saved quote ownership/destination/vendor coverage and aggregate totals. Pickup orders retain their separate zero-delivery validation. This is a pre-payment stock check, not an atomic stock reservation. |
| Order confirmation | Both provider polling and webhook success update order/payment state and queue confirmation work. Unpaid order creation no longer sends a paid-confirmation email. |
| Email | Website-only persistent jobs retry customer/vendor confirmations independently of the browser. Separate service-role notification/email endpoints use current order data and website template variables. The live app's email/status handlers remain unchanged. Successful sends store their dedup key. Admin can see pending/sent/failed jobs and retry exhausted failures. SMTP delivery is not guaranteed; send-and-log is not a single atomic transaction. |
| Vendor acceptance | Existing `little-cab-book` server action and `vendor_order_action` RPC require verified payment and queue per-vendor dispatch. |
| Delivery/admin | Existing worker persists confirmed bookings, blocks unsupported routes/configuration, and marks uncertain responses for reconciliation. Admin shows references, attempts, errors and audit history. Existing manual booking/status RPC records externally booked rides and replacement bookings. Manual action is disabled while an automatic attempt is queued or active. |
| Full-page payment return | A session-scoped selected-cart snapshot lets the verified callback clear matching purchased items. Items changed/regrouped while payment was open are retained. Browser storage must be available for this recovery path. |

## Validation performed

- 68 mocked regression tests across the shopping suites and `test-backend-release`, including installed-app routing compatibility and website payment validation.
- TypeScript syntax checks for the seven changed edge entrypoints/helpers. These do not execute Deno imports or validate live database functions.
- Production Vite build. Existing large-bundle and mixed import warnings remain.
- Two dispatch tests initially failed because their fixtures lacked the newer live activation date. Fixtures now provide an order after activation; live booking restrictions were preserved.

## Backend release and remaining validation

The targeted backend release is complete. No real order/payment, email send or ride booking was performed by the verification probes. Secrets and courier dispatch settings were not changed.

1. The shared project's migration history was checked. Do not blanket-push this repository's older migrations.
2. Applied only `20261016090000_paid_order_notifications.sql`: a new queue, claim/admin-retry functions and separate minute schedule. No trigger was added to app orders; no existing functions or triggers changed.
3. Deployed `myplug-pay` with the live implementation preserved and website behavior gated by `platform: web` plus an order ID, then persisted `metadata.checkout_source: website`. Deployed new `website-order-notifications`, `website-send-email` and `website-order-worker`. Do not deploy the local `order-status-handler` over the live app handler as part of this release.
4. Existing scheduler/Vault configuration and required secret names were checked. The website notification worker is independent of the live courier worker.
5. Publish the frontend and exercise authenticated test checkout from all three entry points. Check a single group and all groups; saved/search/GPS locations; unavailable quote; payment success/failure/close/reopen; both recipient emails; vendor acceptance; and admin booking reconciliation/manual status updates.

Automatic courier booking still depends on the existing provider/live-dispatch configuration. DHL remains manually booked under the app policy. SQL execution and harmless hosted endpoint checks passed; browser/device rendering, live provider payment/ride responses and actual email receipt remain unverified.
