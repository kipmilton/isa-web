# Shared backend release — 16 October 2026

Project: `cwaeldxeuqxzcohnflun` (ISA-WEB/APP). Deployment completed and verified.

## Local checkout correction (same day)

Payment version 146 fixes a website-only regression in v145: the return URL validator rejected `http://localhost:8080/payment/callback` before contacting PesaPal. It now allows exact loopback hosts (localhost, 127.0.0.1, IPv6 loopback) and the production HTTPS hosts, restricted to payment callback/success paths with no credentials, query or fragment. PesaPal still receives the existing public edge callback URL. The shared entrypoint, provider implementation and installed-app path are unchanged from v145; no database changes were made.

Regression checks cover callback allow/reject cases, a complete mocked localhost initiation reaching the provider, and optional subscription lookup returning null. Existing checkout tests and production build passed. Eight hosted smoke probes passed again; myplug-pay is ACTIVE v146 and the six previously verified shared app functions retain their versions. No real charge was initiated by testing.

Local frontend fixes remove the courier banner, use `maybeSingle()` for optional active subscriptions (avoiding the no-row 406), remove the expected pre-payment transaction-link warning, and retain the backend initiation error in the payment dialog. These frontend changes require refresh in local development or separate frontend publication.

## Deployed

| Component | Version/result |
| --- | --- |
| `myplug-pay` | 144 → 145; existing live implementation preserved, with website-only branches |
| `website-send-email` | New, version 1; service-role authentication |
| `website-order-notifications` | New, version 1; service-role authentication |
| `website-order-worker` | New, version 1; existing worker secret authentication |
| Migration `20261016090000` | Applied transactionally; additive website notification queue, permissions and scheduler |

Payment requests from the installed app retain their previous initiation, GET/POST status, GET/POST IPN and callback behavior. New website order initiations explicitly send `platform: web`; only their transactions receive `metadata.checkout_source: website`. Their verification uses the existing provider and callback configuration, confirms fulfillment through the existing RPC, and enqueues customer/vendor confirmation work explicitly. No paid-order trigger was added to shared orders.

The migration changes no existing customer/order/product rows, table columns, existing functions, triggers or RLS policies. It adds an admin-readable queue, service-only claim RPC, admin retry RPC and a separate minute cron job. The scheduler exits without an HTTP call when the queue is empty. It uses existing Vault URL/worker-secret entries; no secrets or courier switches were changed. No historical orders were queued.

## Compatibility and verification

- Live migration history and schema inspected before deployment. Older local migrations were not pushed or marked as applied.
- Migration rehearsed and rolled back before applying the identical SHA-256-checked SQL. All 257 preexisting public functions and 88 triggers remained unchanged during rehearsal and application.
- RLS enabled; anonymous reads, authenticated writes and authenticated job claims denied by grants; service-role claims permitted; admin read policy and retry RPC installed.
- 68 local regression tests passed, including app route/response preservation, website customer ownership, provider identity/amount verification, fulfillment initialization and notification retries.
- Eight hosted smoke checks passed: payment OPTIONS, invalid legacy initiation, unauthorized website initiation, missing status reference, callback redirect, and unauthorized requests to all three new notification endpoints.
- Hosted functions report ACTIVE: payment v145 and three new endpoints v1. New scheduler and migration record verified; queue empty after rollout.
- Unchanged hosted versions: `little-cab-worker` v30, `send-email` v112, `order-status-handler` v87, `myplug-chat` v182, `gift-finder` v112, `little-cab-estimate` v55. Gift and estimate source matched the live versions and were not redeployed.

## Operational notes

The queue covers new website order payments. App-origin orders remain on their existing notification behavior. Existing vendor acceptance, delivery booking, admin reconciliation and manual intervention RPCs/schedules were preserved. This release does not enable or alter live ride dispatch.

Frontend changes were not published by this backend deployment. Real authenticated purchases, provider charges, actual email delivery, vendor acceptance and ride booking were not exercised against production. Smoke checks deliberately supplied no real customer/payment/recipient/ride data. SMTP send plus log persistence is not atomic, so an interrupted send can still require duplicate-message review.

Live-source backups, migration rehearsal/apply receipts and endpoint verification are in ignored local directory `artifacts/backend-release-20261016/`. The prior local payment source is also retained there. If emergency rollback is needed, restore the backed-up v144 payment bundle while retaining the additive queue and its records; review any in-flight website payments first. Do not drop shared tables or replay the repository migration history.

Verification commands:

```powershell
node scripts/backend-release-db.mjs --verify
node scripts/verify-backend-release.mjs
node --test scripts/test-backend-release.mjs scripts/test-shopping-journey.mjs scripts/test-delivery-contracts.mjs scripts/test-website-delivery.mjs scripts/test-collection-naming.mjs scripts/test-storefront-flows.mjs scripts/test-gift-finder.mjs
```

The database verification helper uses the reference app's existing link and certificate without printing connection credentials. Deployment/verification requires CLI access outside the restricted sandbox.
