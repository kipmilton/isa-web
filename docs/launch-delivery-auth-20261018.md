# Delivery hours and app sign-in — 18 October 2026

## Behavior

Website and app acceptance use the same shared `little-cab-book` endpoint and
durable vendor fulfillment queue. Acceptance is saved before courier booking;
booking failures remain visible to admins without reversing acceptance. The
app's shared booking/payment sources now match the working website sources,
including valid courier identity fields and KES whole-shilling round-up handling.

Acceptance is allowed from **08:00 inclusive to 22:00 exclusive Africa/Nairobi**.
The database enforces the window even if a button or device clock is bypassed.
The UI refreshes availability every 15 seconds and on focus. Queued jobs wait
outside the operating window. Existing rides continue through their existing
tracking functions; this change does not cancel an existing trip.

The temporary testing pause remains enabled. Both frontends read the shared
setting, and the booking worker honors it. The pause does **not** automatically
expire on Monday, 19 October. Resume only following an explicit instruction by
updating `app_settings.value` to `false` for
`key = 'vendor_order_acceptance_paused'`. No new frontend edit is required to
resume once these frontend changes are published. Missing settings fail closed.
Customer checkout/waitlist flags were not changed.

Checkout on both platforms explains that overnight deliveries begin from 8am.
The shared customer confirmation email and push notification include the
delivery date based on the order's Nairobi creation time, so a delayed
notification does not give the wrong relative day.

## Google and Apple

The app now owns callback completion explicitly, using PKCE for new sign-ins
and supporting legacy token callbacks. A single handler consumes native return
events and cold-start launch URLs, deduplicates one-use codes, and removes token
fragments before HashRouter mounts. Callback URLs/tokens are never logged.
The persisted profile determines the post-login route; callback metadata cannot
grant a vendor/admin role. Missing profiles show a bounded retry screen rather
than cycling indefinitely through the preloader. An absent optional profile row
now triggers OAuth profile creation correctly. A stale initial-session read
cannot overwrite a newer sign-in event, and profile readiness is tied to the
current user ID.

These changes follow [Supabase's PKCE callback flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
and Capacitor's [app URL and cold-start APIs](https://capacitorjs.com/docs/apis/app).
Android's custom-scheme intent filter and iOS's URL scheme were already present
and were preserved. Google/Apple credential flows must still be exercised on
Android/iPhone after installing the rebuilt app; no real provider login was
performed during this task.

## Deployment and evidence

Applied only migration `20261018090000_vendor_acceptance_hours.sql` to the shared
project `cwaeldxeuqxzcohnflun`; no blanket database push was used. Deployed
`little-cab-worker` and `website-order-notifications`. The existing acceptance
endpoint uses the updated database function immediately.

Website and app frontend source changes are local and require their normal
publication/app release. Both projects' production bundles are built locally;
this task does not publish a website or ship a signed store release.
The verified app bundle has also been copied into both native projects using
`cap copy`; every copied asset matches `dist`. App type-checking passed. Twelve
shared frontend/backend sources match across the repositories, ignoring only
line-ending differences.

Evidence and source backups are under `artifacts/launch-20261018`. The database
rehearsal and post-apply verification tested six Nairobi time boundaries and
confirmed paused acceptance is denied, then rolled back all test data changes.
42 regression tests passed. No new rider was requested, no order was accepted,
and the test pause was never committed as disabled during verification.

Review scripts:

- `scripts/test-launch-hours-auth.mjs`: hours, notices, callback identity,
  duplicate/cold-start callbacks, paused worker and manual-booking success.
- `scripts/release-delivery-hours.mjs`: targeted rehearsal/apply/verification.
- `scripts/prepare-app-launch-fixes.py`: stages app source changes from backups;
  app backups preserve pre-existing uncommitted edits.
