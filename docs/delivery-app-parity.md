# Website delivery alignment — 14 October 2026

Source reference: `C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01`.

The website now carries the app's Little Cab estimate, acceptance, cancellation,
worker, webhook and sync functions, their shared helpers, and the matching
`myplug-pay` function (including verified payment fulfillment initialization).
The provider adapter retains the website's allowed HTTPS payment callback.

Checkout uses saved quotes per vendor. A source quote above KSh 2,000 uses the
app's KSh 2,000 DHL tariff per parcel; exactly KSh 2,000 remains Little Cab.
Mixed carts sum the actual parcel charges and display mixed couriers. Failures
do not create a fallback quote. The server validates quote ownership, vendor
coverage, destination and delivery charge before checkout opens payment.

Website fixes include saved-address error handling, stale quote cancellation,
cart-change invalidation, stable order totals and payment retries against the
same created order. Vendor list/detail screens use `vendor_orders_safe`, and
acceptance/rejection uses the app's server action instead of direct order writes.

## Shared backend and release

Update, 16 October 2026: the targeted website backend release is now deployed. See [deployment record](backend-release-20261016.md). The earlier notes below describe the initial local parity work; they are not deployment instructions. Live gift/estimate parity and existing delivery migrations have now been independently verified.

These are local source changes. No functions, migrations, secrets, dispatch
switches or schedulers were changed on the shared hosted project in this task.
The app's release notes report its delivery schema and quote fixes already live;
that deployed state was not independently checked here.

The September delivery migrations were copied to preserve the dependencies of
the shared function source. Do not run a blanket database push: the app documents
divergent migration histories, and these migrations may already be applied.
Reconcile hosted history before any schema rollout. Publishing the website does
not itself activate courier automation. Existing provider access, dispatch
settings and manual DHL booking still apply.

## Validation

- `npm run test:delivery`: app contract tests plus website service regressions.
- `npm run build`: production website compilation.
- Edge entrypoints checked with TypeScript and ambient declarations for Deno and
  remote imports; this is not a hosted runtime test.

No real payment, courier booking, customer-data migration or authenticated browser
checkout was performed. Before release, exercise saved-address/GPS checkout,
mixed-vendor pricing, payment retry, vendor acceptance and customer tracking with
an approved test order. Waitlist mode remains enabled.
