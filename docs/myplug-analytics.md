# MyPlug app and website analytics

## Architecture and branding

The website is Vite/React 18 with BrowserRouter, Supabase SSR authentication and an employee-role admin dashboard. The companion application at `C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01` is React with HashRouter and Capacitor 8, not React Native. Its application ID remains `com.myplugshopke.app` and its display name is already MyPlug. New analytics UI, identifiers and documentation use MyPlug. Existing deployment URLs, database names, authentication identifiers and external courier tracking references are preserved for compatibility.

Both clients send the same event schema to shared Supabase project `cwaeldxeuqxzcohnflun`. The website alone contains the analytics dashboard, under **Admin â†’ Overview â†’ Analytics**, available to CTO/main admin, CEO and digital marketing manager. Access is enforced in SQL as well as the interface.

## Events and privacy

The central `src/services/analyticsService.ts` exposes all requested tracking methods. Event names are `page_view`, `screen_view`, `search`, `chat_search`, `filter_applied`, `view_item`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `purchase`, `share`, `login`, `sign_up`, `recommendation_results`, and `select_item`.

Catalog searches are recorded after a completed, debounced result request. Superseded requests do not send events. Search events contain a bounded, sanitized catalog keyword, category, actual result count and result-found flag. Category browsing and filters use the same result metadata. Assistant searches record source and result count **without the user's message or the assistant's response**. Consequently assistant keywords are intentionally absent from the top-keyword list; assistant zero-result counts are still available.

Every stored event has a UUID, timestamp, installation identifier, platform and optional authenticated user ID. Supabase derives the user from the verified JWT, never a caller-supplied user ID. The installation identifier persists until consent withdrawal; it is not a cross-device identity. Authenticated activity is counted by account ID. Anonymous and later authenticated activity cannot be perfectly merged, and the dashboard says so.

Analytics defaults to enabled when no preference is saved, without creating an affirmative consent record or automatically opening a popup. Customers can disable it in Account Settings → Privacy on the website and Settings → Privacy in the mobile app, or through the persistent **Analytics privacy** button. Existing refusals and Do Not Track remain effective; blocked storage fails closed. Withdrawal clears pending events and disables Firebase collection. Neither chat transcripts, Facecard summaries, nicknames, age, gender, passwords, addresses, payment payloads nor tokens are sent to the new analytics stream. The website's formerly unconditional Vercel Analytics component was removed so it does not bypass this preference. See the current policy in `customer-intelligence-completion.md`; default-on does not itself establish legal consent.

Offline events are stored in a bounded local queue (200 events, maximum age 24 hours), sent in batches of 25, retried with the same IDs, and cleared on account changes. GA/Firebase emission occurs once when queued; database retries do not resend those provider events. Firebase also supplies its own native transport buffering. Repeated immediate UI effects are deduplicated, while the database independently deduplicates event IDs and paid order purchases. Purchase tracking uses an order ID and is accepted into Supabase only if the caller owns that order and its server-maintained payment status is completed.

The existing mobile `ShopperEventService` remains in use for Facecard recommendation behavior. It now honors optional analytics consent and forwards only bounded non-personal metadata. Existing Facecard personalization remains in its private application flow. Recommendation results and clicks are measured alongside downstream product/cart activity; no new recommendation engine or unrelated screen redesign was introduced.

## Database deployment

Migration: `supabase/migrations/20261114090000_myplug_analytics.sql`.

This migration has been applied to the shared project. Before applying it, a live transactional rehearsal verified anonymous storage, duplicate IDs, zero-result/platform metadata, insertion/read permissions, ordinary-user RLS, denied admin RPC access and authorized dashboard aggregates. Rehearsal events were rolled back. The daily `myplug-analytics-retention` cron job is installed; events older than 90 days are deleted. The migration must not be applied again to this project.

Objects:

- `myplug_analytics_events`: RLS-protected raw events, indexed by timestamp/type, account and installation.
- `ingest_myplug_analytics(jsonb)`: bounded anonymous/authenticated ingestion with server-controlled identity, allowed fields, term redaction, deduplication, per-installation throttling and paid-order verification.
- `admin_myplug_analytics(start,end)`: authorized aggregates with bounded date ranges.
- `purge_myplug_analytics()`: service-only retention cleanup, scheduled through the project's existing pg_cron extension.

There is no service-role key in client code. Ordinary users cannot read the new analytics table, including other users' records, and cannot insert directly. Authorized administrators can read raw events and use aggregate reports. This client-ingested stream measures consented usage and may contain bot traffic; it is not a financial ledger. The public ingestion function's per-installation throttle is not a replacement for project-wide gateway abuse protection.

The dashboard displays real database results and explicit empty/error states. It provides Today, 7-day, 30-day and custom date ranges in Africa/Nairobi, rolling daily/weekly/monthly active users, search and zero-result rankings, product and screen rankings, sharing, cart and checkout counts, verified-purchase conversion, registration trends, Facecard activity and platform event counts. Product rankings currently identify products by their stable IDs. Registration metrics count instrumented signup completions, not all historical accounts. Raw retention limits historical reports to the retained period.

## Google Analytics / Firebase

The existing website stream `G-T2X6NTDCL6` is preserved. The HTML bootstrap configures denied-by-default analytics consent and disables its automatic page-view emission; the React router is the sole application page-view sender. Query strings and private share codes are removed from application analytics paths. **In GA4, verify that the web stream's Enhanced Measurement history-based page views are disabled** so GA does not independently track React navigation.

The mobile app uses `@capacitor-firebase/analytics` 8.x, which supports Capacitor 8, with the required `firebase` peer dependency. Native Android/iOS send `screen_view`; native events do not go through the web gtag transport. Firebase's automatic screen reporting is disabled in both native projects. Native advertising consent is denied; iOS uses the analytics subspec without advertising ID support.

The existing files already identify Firebase project **myplug-e4fae** and application **com.myplugshopke.app**:

- Android: `android/app/google-services.json`.
- iOS: `ios/App/App/GoogleService-Info.plist` (already included in the Xcode target).

Preserve these files and their existing push-notification setup. In Firebase console, open **Project settings â†’ Integrations â†’ Google Analytics** and verify/link the GA4 property that owns the website stream. Android and iOS need their own Firebase app streams in that property; do not paste the website measurement ID into a native configuration file. Firebase project/GA4 linking and provider event reception were not verified from this workspace. The user is checking the existing link.

## Sentry configuration

No Sentry project existed at implementation time. Monitoring is implemented but intentionally inactive until its DSN is configured. Create a Sentry project for the website (React) and a project for the app (Capacitor), or use one hybrid project if preferred. In each deployment/build environment set:

| Variable | Purpose |
| --- | --- |
| `VITE_SENTRY_DSN` | Public project DSN; enables runtime monitoring. |
| `VITE_APP_RELEASE` | Immutable release, e.g. `myplug-web@<git-sha>` or `myplug-app@1.3.30+38`. |
| `VITE_APP_DIST` | Build identifier, e.g. Android version code or iOS build number. |
| `SENTRY_AUTH_TOKEN` | Secret CI upload token; never prefix with `VITE_`. |
| `SENTRY_ORG` | Sentry organization slug for upload. |
| `SENTRY_PROJECT` | Matching project slug for upload. |

Runtime monitoring loads asynchronously after analytics consent. JavaScript exceptions and unhandled rejections use the SDK. The shared Supabase fetch wrapper reports only API category, status and timing, preserving the original response/error without inspecting payloads. Slow requests and failed requests are observable; user conversation/request contents are not logged. Sentry events strip request details, breadcrumbs, user identity and arbitrary exception text. Tracing is sampled at 5%; session replay is not enabled.

The mobile SDK is pinned to **@sentry/capacitor 3.2.2 and @sentry/react 10.43.0**. Newer Capacitor SDK versions removed the CocoaPods integration required by this app. Do not independently upgrade its React SDK: the Capacitor installer enforces an exact matching sibling version.

When CI upload credentials are present, the Vite plugin generates hidden source maps, uploads them and removes them from the deployed bundle. Android release builds conditionally enable Sentry's Gradle plugin for R8 mapping/native-symbol upload while retaining the SDK version managed by Capacitor. iOS has an archive build phase invoking `scripts/upload-sentry-dsyms.sh` to upload the generated dSYM. These native upload paths require a configured Sentry project and actual native builds; they are not verified by a web bundle build.

## Appflow release settings

Keep the existing application ID, signing identities and push configuration. Build from the companion app repository with `npm ci` including build/dev dependencies. Use Node 22+, Android SDK 36 and **JDK 21** for Capacitor 8 and the native plugins. This Windows machine currently exposes JDK 17, so it is not a substitute for the correct Appflow Android stack. Use the app's existing iOS/CocoaPods stack with deployment target at least iOS 15 and an Xcode version supporting Firebase 12.

Web build command remains `npm run appflow:build` (`npm run build`); output is `dist`. Run `npx cap sync` as part of native preparation. The no-ad-ID Firebase pod is intentionally outside the generated `capacitor_pods` function so sync preserves it. Commit the package manifests/lockfile, source, migration, Android plugin configuration, Podfile and Xcode build-phase changes to the app's release branch before submitting Appflow builds. The user explicitly approved including the existing uncommitted product-sharing work in the mobile release commit so it matches the tested app.

Supply Firebase config files through the existing repository/secure-file workflow. Supply Sentry upload tokens through protected Appflow build variables. Production source-map and symbol uploads require all Sentry variables together. Signed Appflow Android/iOS builds and store publication require the connected release pipeline; no successful signed Appflow build or store release is claimed by this implementation.

## Verification and acceptance

Automated tests: `npm run test:analytics` in the website repository. They exercise the actual TypeScript event service with controlled transports and execute the SQL migration in embedded PostgreSQL. Live database rehearsal evidence is in `artifacts/myplug-analytics/database-verification.json`; all live synthetic events were rolled back.

After publishing the website and installing the rebuilt app:

1. Grant analytics consent, perform a catalog search, then a zero-result search. Confirm one event per completed result request and the actual full result count.
2. Ask the shopping assistant for products. Confirm `chat_search` result metadata without message/response text. In the app confirm recommendation results/clicks and that existing Facecard personalization still works.
3. Open a product, add/remove a cart item, start checkout, share a product and register a new test account. Confirm the matching events. Only a server-confirmed paid order should produce a stored purchase; do not simulate payment by editing a client response.
4. In GA4 Realtime/DebugView confirm web events and the separate Android/iOS streams. Enable native Firebase debug analytics on test devices with the platform's documented debug settings.
5. Open the website admin analytics section as an allowed employee and change date filters. An ordinary account must receive an authorization error from the aggregate RPC and cannot read raw analytics.
6. With Sentry configured, report a controlled non-personal JS error and a failed test API request. Confirm source-map symbolication. Test native crashes only in a dedicated QA build/device, then verify Android mappings/iOS dSYMs in Sentry.
7. Decline/withdraw consent and confirm no new application analytics or optional monitoring sends. Test offline activity, reconnect, and account switching.

## Principal changed files

Website: `src/services/{analyticsService,monitoring,monitoredFetch}.ts`, `src/components/AnalyticsConsent.tsx`, `src/components/admin/sections/AdminAnalytics.tsx`, admin sidebar/dashboard/role permissions, `App.tsx`, `main.tsx`, `index.html`, Supabase client, shopping/chat/product/payment pages, order/share services, consent/signup UI, Vite config, environment example, package manifests, SQL migration and analytics tests/release tooling.

Mobile: the same analytics/monitoring services and consent component; `MyPlugAnalytics.tsx`, app router, Dashboard, AskMyPlug, product screens/modals, signup and payment components, shopper/order services, product-sharing dialog, Supabase client, package manifests, Vite config, Android manifest/build configuration, iOS Info.plist/Podfile/Xcode project, dSYM uploader and shared migration. Original mobile files are preserved locally under `artifacts/myplug-analytics/mobile-before`.

Implementation references: [Capacitor Firebase Analytics](https://capawesome.io/docs/sdks/capacitor/firebase/analytics/), [Sentry Capacitor](https://docs.sentry.io/platforms/javascript/guides/capacitor/), [Vite/source maps](https://docs.sentry.io/platforms/javascript/guides/capacitor/sourcemaps/), [Android symbols](https://docs.sentry.io/platforms/android/configuration/gradle/), [iOS dSYMs](https://docs.sentry.io/platforms/apple/guides/ios/dsym/).
