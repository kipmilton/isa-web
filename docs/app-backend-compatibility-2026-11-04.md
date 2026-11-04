# Website/app shared-backend compatibility

Both clients use Supabase project cwaeldxeuqxzcohnflun. Read-only verification
confirmed the first two 2026-11-04 migrations are installed and recorded. The final
raw rider-contact restriction remains disabled pending client rollout.

This update keeps the website aligned with the app without replacing its existing
ShopDashboard/alternateProductsByVendor changes:

- Fargo quotes use the authenticated fargo-quote endpoint. No browser quote inserts
  or fabricated fallback estimate IDs remain; each vendor gets one saved quote.
- Website order creation uses catalog prices and stock, persists pending payment
  only, and never creates/links payment transactions from the browser. Product
  subtotal and delivery fare are paid together. Shared Edge validation provides
  the authoritative payment gate.
- Customer shipment, service, progress and legacy tracking reads use
  customer_deliveries_safe. Full rider numbers and Little Cab trip IDs are not
  fetched or displayed. Delivery progress includes all vendor parcels and polls
  the safe view every 15 seconds when raw-table realtime becomes restricted.
- The legacy tracking card now uses a public courier reference; recipient handover
  codes continue through the existing authenticated CustomerHandover flow.
- Shared payment/DHL/Fargo/worker source and the three migration files match the
  app release, so redeploying from this repository cannot restore the old handlers.

## Release order

1. Keep the already-applied checkout/mixed-feed SQL; do not run it again or repair
   unrelated migration history. Do not blanket-push the historical migration list.
2. Deploy the four matching functions from either synchronized repository:

```powershell
supabase functions deploy myplug-pay --project-ref cwaeldxeuqxzcohnflun --use-api --no-verify-jwt
supabase functions deploy fargo-quote --project-ref cwaeldxeuqxzcohnflun --use-api --no-verify-jwt
supabase functions deploy dhl-quote --project-ref cwaeldxeuqxzcohnflun --use-api --no-verify-jwt
supabase functions deploy little-cab-worker --project-ref cwaeldxeuqxzcohnflun --use-api --no-verify-jwt
```

The functions retain their own bearer authentication or worker-secret checks.
No new merchant/carrier credentials are required.

3. Build and publish the website through its existing deployment flow. Smoke-test
   one- and two-vendor checkout, Fargo, local DHL acceptance, international DHL's
   manual hold, and customer tracking. No production payment/booking was submitted
   while preparing this update.
4. Once the matching website and app clients are available (or an enforced app
   upgrade is in place), apply 20261104030000_enforce_rider_contact_privacy.sql and
   record ONLY that successful migration as applied. Older clients that query raw
   deliveries will lose delivery visibility after the restriction is enabled.

## Verification

The staged production build and 36 delivery/compatibility checks passed. The
website's existing TypeScript configuration requests ignoreDeprecations 6.0,
which its installed compiler does not support; this update does not alter that
unrelated project-wide setting. Baseline/staged typecheck comparison is retained
in the app workspace review artifacts.

With the supported ignoreDeprecations override, baseline typechecking reports 180
diagnostics and the updated copy reports 176; normalized comparison found no new
TypeScript diagnostics. These existing whole-site issues are outside this patch.
