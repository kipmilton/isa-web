# Customer intelligence implementation and deployment

## Current collection preference policy

Analytics now defaults to enabled when there is no saved preference. No automatic accept/refuse popup opens, and the default does not create an affirmative consent record. Existing device/account refusals and Do Not Track remain effective. Blocked browser storage fails closed; an explicit choice still works for the session and can synchronize to the signed-in account.

Customers can change **Shopping analytics and personalization** in website Account Settings → Privacy, and mobile Settings → Privacy (including the dashboard settings modal). The persistent Analytics privacy button also opens this control. Turning it off clears pending events and personalized results, disables optional collection, and saves the signed-in account's choice with retries. General product recommendations remain available.

This client preference update needs no additional SQL migration or Edge Function deployment. Rebuild and publish both clients after verifying that the existing customer intelligence migration is applied. Default-on is a product policy, not proof of legal consent; review the published privacy notice and lawful basis before release. References below to consent describe the historical API/schema terminology and privacy preference enforcement.

Preference regression verification: website client/analytics/default-policy suites passed 28 tests; mobile intelligence/default-policy suites passed 17 tests. These execute the real client services against controlled Supabase/provider mocks and render the real privacy controls. They cover default collection, no fabricated consent record, saved device/account refusals, Do Not Track, immediate withdrawal, stale responses, cross-tab withdrawal, blocked storage, retries and attribution. Website focused TypeScript checks and mobile full TypeScript checks passed. These are local checks, not evidence of hosted ingestion or provider reception.

Both production builds also passed for this pr
eference update, as did focused ESLint checks on the changed analytics/privacy components and services in each repository. Builds retained existing mixed-import/chunk-size warnings and the mobile PDF dependency's eval warning. This does not replace the full-project baseline findings below or establish native compilation or live event reception.

For this preference update, publish the updated website through its existing hosting workflow. Prepare mobile release assets with:

```powershell
Set-Location 'C:\Users\Milton\Desktop\ISA-APP04\ISA-APP01'
npm run build
npx cap sync
```

Then use the existing native release process; iOS requires macOS/Xcode or the configured build service. No Docker installation is required for this client update. Test a fresh browser/install, perform a product search and view, confirm the activity appears in the hosted website Customer Intelligence dashboard, then disable the setting and verify subsequent activity is absent. Re-enable explicitly and verify collection resumes. Check GA4/Firebase/Sentry consoles separately; a local passing build does not establish delivery.

Both repositories continue to use Supabase project **cwaeldxeuqxzcohnflun**. Customer intelligence is implemented only in the website admin dashboard. No mobile admin routes or dashboard were added.

## What changed

The follow-up migration `20261115090000_customer_intelligence.sql` extends the existing analytics migration. It does not require the old, invalid `20250101000005-create-customer-behavior-tracking.sql`, and it does not use the missing `user_recommendations` table.

Security: server-controlled customer identity; no anonymous direct legacy inserts; removal of vendor reads of identifiable interactions; owner-only legacy reads; admin-only intelligence; capability-protected anonymous linking; bounded telemetry fields. Existing private conversation tables and chat messages are preserved. Legacy recommendation decision prompts/preferences are scrubbed, future writes are sanitized by a trigger, and obsolete free-form legacy telemetry metadata is minimized. These are intentional privacy changes, not deletion of application chat history. Vendor reporting has a separate aggregate-only RPC.

Analytics: catalog searches, clicks, visible impressions, detail views, wishlist adds/removes, cart adds/removes and quantity changes, checkout, verified purchases, shares, route and app-state navigation. Sessions expire after 30 minutes of inactivity. Event retries retain IDs. Purchases remain queued until the server acknowledges a paid order; provider purchase events are emitted after acknowledgment. Offline events expire after seven days, and the queue is bounded to 200 entries. This is consented usage measurement, not a complete payment ledger.

Identity and consent: an installation uses two random UUIDs, with only the secret hash stored in the private installation registry. Only that capability can link the installation's anonymous activity from the last 24 hours to its first signed-in account. Signing out, switching accounts or withdrawing consent rotates the installation capability. Cross-device activity is unified by the authenticated Supabase user ID. Consent writes are serialized and retried for the matching account; stale account reads and stale event acknowledgments cannot override a newer choice or another account.

Recommendations: both clients call the same SQL engine. Personalization scores searches, detail views, wishlist, cart and server-verified purchased items with recency decay. Separate lanes mix personalized, behavior-based trending, new-arrival and discovery products. Results are deduplicated and penalized for repeated categories/vendors. All lanes check active/approved status, stock, banned/hidden flags and vendor account/offline/suspension status. No fixed product fixture is returned. Refresh happens on meaningful behavior, account/consent changes, explicit refresh, and periodically while visible. Chat suggestions retain the existing chat engine and register their eligible product IDs for consented attribution, without sending prompts into telemetry.

Attribution: verified recommendation batch and source IDs accompany visible impressions, selections and cart additions. At checkout, the server snapshots the matching cart attribution per order item. A purchase is accepted only for the authenticated owner's server-confirmed paid order; purchased item IDs and quantities come from `order_items`. Recommendation reports describe events within the selected dates, not cohort conversion rates. A customer must reach a verified client payment callback for this analytics stream to receive the purchase.

Admin: Customer Intelligence provides customer profiles, timelines/search history, recent views, inferred interests, wishlist/cart history, engagement, product intelligence, platform counts and recommendation performance. All / Website / Mobile App / Android / iOS filters and date ranges are passed to the server and applied to the underlying datasets. Customer lists and timelines are paginated; rankings have explicit bounded result sizes. Interests are recomputed from actual filtered events when queried, rather than maintained by an unverified background job. Raw retention remains 90 days.

## Deployment order — performed by the owner

Do not deploy updated clients before applying the follow-up migration. Their new RPCs must exist first. Do not run an unrestricted `supabase db push --include-all`: the repositories contain historical migrations that require reconciliation and one old file has invalid SQL.

Run from the website repository in PowerShell:

```powershell
Set-Location 'C:\Users\Milton\Desktop\ISA-WEB05\isa-web'
supabase login
```

Choose ONE migration method.

### Option A: apply only this migration using the prepared script

The script uses the mobile checkout's existing Supabase link and CA certificate, verifies the exact project, checks that the website/mobile SQL copies match, applies only the follow-up in a transaction, and records its migration ledger entry. It does not deploy Edge Functions or print connection credentials. Supabase CLI authentication/database authorization must be available.

```powershell
node scripts/deploy-customer-intelligence.mjs --apply
node scripts/deploy-customer-intelligence.mjs
```

The second command is read-only and should report `applied: true` and `functionPresent: true`. Without `--apply`, an unapplied migration exits with code 2; missing credentials exit with code 1. A partial deployment is refused rather than overwritten.

### Option B: Supabase SQL Editor

1. Open the SQL Editor for **cwaeldxeuqxzcohnflun**.
2. Copy the COMPLETE contents of the file below, including `BEGIN` and `COMMIT`, and run it once:

```powershell
Get-Content -Raw '.\supabase\migrations\20261115090000_customer_intelligence.sql' | Set-Clipboard
```

Do not rerun `20261114090000_myplug_analytics.sql`; it is the existing prerequisite. The new migration is intentionally not idempotent. If an error occurs, roll back the failed SQL Editor transaction before investigating. Do not mark a failed migration applied.

3. After successful SQL execution, record its ledger status using the linked mobile checkout:

```powershell
Set-Location 'C:\Users\Milton\Desktop\ISA-APP04\ISA-APP01'
supabase link --project-ref cwaeldxeuqxzcohnflun
supabase migration repair 20261115090000 --status applied --linked
```

4. Run `supabase/customer-intelligence-verification.sql` from the website repository in the SQL Editor. It is read-only. Inspect the policies as well as the migration ledger; a ledger entry alone is not functional verification.

### Deploy the modified chat function

Use the MOBILE checkout, which contains the current chat implementation and its accompanying shared modules. Do not replace it with the older website function source.

```powershell
Set-Location 'C:\Users\Milton\Desktop\ISA-APP04\ISA-APP01'
supabase functions deploy myplug-chat --project-ref cwaeldxeuqxzcohnflun
```

This deploys the removal of private recommendation decision logging and consent-bypassing server telemetry. Existing application chat/AI secrets stay in Supabase. No new AI provider credentials are required by the SQL recommendation engine. Deploy the website through its existing hosting workflow after the migration.

## Native build and provider setup

The actual installed plugins are Firebase Analytics 8.6.0 and Sentry Capacitor 3.2.2 with Sentry React 10.43.0. Capacitor synchronization was run for both platforms. Generated Android settings/dependencies/registration and the iOS Podfile now include both plugins. iOS retains the Firebase no-advertising-ID subspec; the plugin's generated base pod defaults to its dependency-free Lite subspec. Existing Firebase/push configuration and app ID `com.myplugshopke.app` are preserved.

Before native packaging, build the final web assets and synchronize again:

```powershell
Set-Location 'C:\Users\Milton\Desktop\ISA-APP04\ISA-APP01'
npm run typecheck
npm run test:intelligence
npm run build
npx cap sync android
npx cap sync ios
```

Android: install/configure the Android SDK and set `ANDROID_HOME` or a local `android/local.properties` `sdk.dir`. Use JDK 21; this machine currently exposes JDK 17. Use the existing Android/Appflow build stack and signing setup. Do not commit machine-specific SDK paths. An attempted offline debug build stopped at missing Android SDK location.

iOS: on macOS with Xcode and CocoaPods, run `npx cap sync ios`, then build/archive with the existing signing settings. Windows synchronization skipped pod installation and Xcode clean; it does not prove iOS compilation.

Sentry requires project/account setup and these deployment/build variables:

| Variable | Scope |
| --- | --- |
| `VITE_SENTRY_DSN` | Public runtime project DSN |
| `VITE_APP_RELEASE` | Immutable release identifier |
| `VITE_APP_DIST` | Build/distribution identifier |
| `SENTRY_AUTH_TOKEN` | Secret CI symbol-upload credential; NEVER prefix with VITE |
| `SENTRY_ORG` | Organization slug |
| `SENTRY_PROJECT` | Project slug |

JavaScript monitoring starts only after identity/consent resolution. Monitoring initialization rechecks consent after SDK loading, serializes shutdown/restart, strips private JavaScript context and disables breadcrumbs. Native crash reporting and symbol upload still require real native builds and controlled device verification.

The website GA4 ID remains **G-T2X6NTDCL6**. Its script is loaded only after consent resolution, and collection is disabled on withdrawal. The Supabase session-start event is not sent manually to GA4/Firebase because those providers own that reserved automatic event. In GA4, verify Enhanced Measurement does not independently send SPA history page views. In Firebase, verify project **myplug-e4fae** is linked to the intended GA4 property and that Android/iOS app streams are present. Confirm actual event reception in provider consoles after deploying/installing; no reception is claimed from local tests.

## Acceptance checks after deployment

1. Grant analytics, perform a catalog search and zero-result search, open a product, add/remove wishlist and cart items, change quantity and share. Check one matching event per completed action and separate visible impressions/detail views.
2. Sign into the same customer on website and Android/iOS. Inspect the website Customer Intelligence profile and verify both platforms under the same auth user ID.
3. Interact with one category, refresh recommendations, then change interests. Verify eligible product results/ranking change and all lanes continue excluding unavailable products.
4. Select a recommendation, add it to cart, check out and complete a real test payment. Confirm recommendation batch/source attribution on the server-generated purchase item events. Do not change payment status manually to simulate a real payment.
5. Verify every admin filter/date range, an ordinary user's denial, another customer's private recommendation denial and vendor aggregate-only reporting with real test accounts.
6. Withdraw consent during an in-flight preference read and while offline, reconnect, then switch accounts. Verify no collection resumes from stale responses and pending choices synchronize to the matching account.
7. Confirm Firebase/GA4 events in Realtime/DebugView and a controlled non-personal Sentry exception with symbolication. Use dedicated QA builds for native crash testing.

## Files and verification evidence

Website implementation: `src/services/analyticsService.ts`, `monitoring.ts`, `recommendationService.ts`, `customerIntelligenceService.ts`, `orderService.ts`; `src/components/RecommendationRail.tsx`, `TrackedProduct.tsx`, `admin/sections/AdminAnalytics.tsx`, `admin/AdminSidebar.tsx`, `auth/ConsentManager.tsx`, `wishlist/EnhancedWishlistModal.tsx`; `src/pages/ShopDashboard.tsx`, `ProductDetail.tsx`, `Chat.tsx`; `index.html`; the follow-up migration and read-only verification SQL; package test commands; TypeScript deprecation compatibility, a focused feature type-check configuration and ESLint artifact exclusions/rule compatibility.

Mobile implementation: shared analytics/recommendation/tracked-card/rail components and services; consent UI; `customerBehaviorService.ts`, `shopperEventService.ts`, `orderService.ts`; Dashboard, ProductCard, AskMyPlug and Index; monitoring; the same migration; native generated settings/Podfile; iOS misplaced Firebase URL-dictionary key cleanup; test command and local-review analytics mock update. Original mobile files were backed up under website `artifacts/customer-intelligence/mobile-before`; the guarded apply manifest records original/applied hashes and refuses concurrent edits.

Tests execute the actual TypeScript service with controlled transports and both SQL migrations in embedded PostgreSQL with role changes. They validate behavior and access checks, not just the presence of code. Hosted database deployment, browser/device acceptance and provider reception remain separate owner-run checks. Existing unrelated website type errors, repository-wide lint debt and two mobile review/catalog test failures must be distinguished from this feature's targeted checks.

Final local results are saved in `artifacts/customer-intelligence/verification/results.json`, with individual command logs alongside it:

| Check | Website | Mobile |
| --- | --- | --- |
| Production web bundle | Pass | Pass |
| Analytics/intelligence tests | 33 pass, zero failures | 8 feature tests pass |
| Selected regression suite | Included in feature/service checks | 44 pass, two pre-existing catalog/review failures |
| Full TypeScript check | 22 pre-existing errors in eight files | Pass |
| Focused feature TypeScript | Pass | Covered by full check |
| Focused core feature lint | Zero errors/warnings | Zero errors/warnings |
| Repository lint | 1,403 errors | 1,091 errors after excluding generated native bundles |
| Native sync | Not applicable | Android and iOS completed; iOS skipped pods/Xcode |

The existing website type failures involve AdminDeliveries, AdminProductApprovals, VendorOrderDetail, VendorOrders, AppSupportPage, productImportService, vendorTempOfflineService and schemaMarkup. The chat page's original TypeScript suppression was restored to its original leading position after adding imports; the final check has no new chat-page error. The two remaining mobile failures are `Review writes use supported fields and trigger fresh catalog data` and `Failed review writes preserve their error and do not announce successful refresh`; the fixture lacks `.upsert()`. These were present in the audit. The earlier local-review missing analytics mock was fixed.

Both Firebase configuration files were checked and still identify `myplug-e4fae`; the iOS bundle remains `com.myplugshopke.app`. Generated Android plugin registrations and iOS pod declarations were asserted, and iOS collection/privacy defaults were parsed and checked. This configuration verification does not establish native compilation or event reception.
