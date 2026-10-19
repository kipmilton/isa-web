# Vendor dashboard and product pricing — 18 October 2026

The dashboard, Orders badge and top order alerts now read the same
`vendor_orders_safe` RPC used by the vendor Orders page. Direct joins to private
customer orders were blocked by RLS and their errors were previously treated as
empty results. No RLS policies were widened.

The shared React Query cache refreshes every 15 seconds and on window focus;
vendor fulfillment/item events also invalidate it where Realtime is available.
Orders lists refresh when that data changes. Badges count orders awaiting vendor
acceptance, including the current paid/awaiting-vendor-acceptance statuses. Bell
entries link to Orders and show the real order number and vendor product total.
Recent orders show saved product names, quantities, status and Nairobi date.
Existing product notices remain in the website bell and can be marked read.

Sales are the vendor's paid product totals, excluding refunded/cancelled/rejected
orders and delivery fees. Date filters use Nairobi calendar days, weeks beginning
Monday, and calendar months. The default is All Time; Today correctly shows zero
when the last sale was yesterday. Product views and response times are no longer
simulated. The website's completion percentage uses actual order statuses.

A read-only production check verified the safe RPC returns these existing sales:

| Orders | Vendor product sales | Awaiting acceptance |
| --- | ---: | ---: |
| OR2610170002 | KSh 705 | 0 |
| OR2610170004, OR2610170007 | KSh 4,000 | 2 |
| OR2610170001, OR2610170003 | KSh 1,400 | 2 |

## Pricing

Both product upload/edit forms default to **This price includes VAT**, checked.
Checked prices are saved unchanged. Unchecking it converts the entered base
selling price to `Math.round(price * 1.16)`, displays the final customer price,
and uses that same price for saving, commissions and previews. The input keeps
the original base amount, so toggling/stepping through the form cannot repeatedly
add VAT. Editing an existing saved product resets the checkbox to checked because
its saved price is already the customer price. Optional strikethrough prices are
entered as customer prices as before.

The app checkout display and order service now charge product subtotal plus the
saved delivery fee, with zero additional checkout tax. Existing orders/products
were not changed. Vendor/customer paid-order confirmations are handled by verified
payment settlement on the shared backend; creating an unpaid draft order no longer
sends the app's premature vendor "new paid order" emails.

The Monday acceptance pause and operating hours were preserved. No order was
accepted, no rider was requested and no checkout payment was submitted during
this work. No backend migration is needed for these frontend/data-query fixes.

App source changes are in `C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01`.
Backups, staged source and live read-only evidence are under
`artifacts/vendor-data-pricing-20261018`. Source changes require normal website
publication and app release before existing users see the new interface.

Validation includes 46 passing regression tests, including VAT rounding,
Nairobi date filters, refunded-sale exclusion and an actual app order-service
test verifying 3 × KSh 100 + KSh 25 delivery = KSh 325 for both order and payment.
Both production builds and the app's TypeScript check passed. The updated app
bundle is also copied into the Android/iOS projects for the next native build.
