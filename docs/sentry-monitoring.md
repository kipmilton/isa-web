# MyPlug Sentry integration — 15 November 2026

Implemented in both repositories. Nothing deployed; no database changes, migrations, payment changes, or authentication changes. Existing uncommitted work was preserved. Both applications already had Sentry packages and partial monitoring; no new dependency installation was necessary.

## Files changed for this task

Website (`C:/Users/Milton/Desktop/ISA-WEB05/isa-web`):

- `src/services/monitoring.ts`: early, single initialization, independent diagnostics, throttling, development verification.
- `src/services/monitoringPrivacy.ts`: error and transaction filtering.
- `src/services/monitoredFetch.ts`: separate diagnostic event while preserving the existing consent-gated analytics event.
- `src/main.tsx`: React error boundary around the existing root.
- `vite.config.ts`: default source-map upload project `myplug-website`.
- `vercel.json`: Sentry ingestion allowed in connect-src; existing restrictions retained.
- `.env.example`: configuration instructions.
- `scripts/test-sentry-monitoring.mjs`: privacy, cancellations, fetch behavior and initialization tests.
- `scripts/diagnose-login-public.mjs`: read-only anonymous login diagnostic, prints no keys or returned records.
- `docs/sentry-monitoring.md`: this report.

Mobile (`C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01`):

- `src/services/monitoring.ts`, `src/services/monitoringPrivacy.ts`, `src/services/monitoredFetch.ts`, `src/main.tsx`: corresponding mobile integration; Capacitor initializes React via `Sentry.init(options, ReactSentry.init)`.
- `vite.config.ts`: default source-map upload project `myplug-mobile`.
- `.env.sentry.example`, `.gitignore`: trackable non-secret configuration template.
- `package.json`, `package-lock.json`: reproducible native privacy patch during installation/build and installation-script metadata.
- `scripts/sentry-native-privacy.cjs`: version-checked native SDK privacy filters.
- `scripts/test-sentry-monitoring.mjs`, `docs/sentry-monitoring.md`.

## Existing packages and native setup

Website: `@sentry/react` 10.43.0 and `@sentry/vite-plugin` ^11.12.0. Mobile: `@sentry/capacitor` 3.2.2, matching `@sentry/react` 10.43.0, `@sentry/vite-plugin` ^11.12.0 and `@sentry/cli` ^3.8.2. Capacitor core/Android/iOS are 8.6.0 ranges; React 18 and Vite 5 in both repositories. No React Native SDK.

Mobile already registered `:sentry-capacitor` in Android Capacitor Gradle files and `SentryCapacitor` in the iOS Podfile. Android manifest disables automatic Sentry initialization to avoid duplicate SDK startup. Existing conditional Android symbol/mapping upload and iOS dSYM upload phase were retained. Existing plugins and native app identity were preserved.

JavaScript `beforeSend` does not filter native crash events. The mobile script adds native filters to the pinned installed Capacitor plugin at npm installation and before production builds; its source anchors and version are checked, and incompatible SDK changes fail rather than silently dropping filtering. Do not use `--ignore-scripts` without running `npm run sentry:privacy` before native synchronization/build. Review this patch when upgrading the SDK. This native code still needs compilation in Appflow; local web success does not validate Swift/Java compilation.

## Production variables

Configure website variables in its Vercel project's environment settings; configure mobile variables in the selected Appflow build environment. Values are embedded at build time, so rebuild after supplying or changing them.

| Variable | Website | Mobile |
| --- | --- | --- |
| `VITE_SENTRY_DSN` | DSN from **myplug-website** | DSN from **myplug-mobile** |
| `VITE_SENTRY_ENVIRONMENT` | `production` | `production` |
| `VITE_APP_RELEASE` | e.g. `myplug-web@1.0.0` | e.g. `myplug-mobile@1.3.30` |
| `VITE_APP_DIST` | optional build identifier | native versionCode/build number |
| `VITE_SENTRY_TEST_ENABLED` | `false` | `false` |
| `SENTRY_ORG` | organization slug | organization slug |
| `SENTRY_PROJECT` | `myplug-website` | `myplug-mobile` |
| `SENTRY_AUTH_TOKEN` | build secret only | Appflow secret only |

No DSNs were supplied or committed. Missing DSN means monitoring does not initialize. Never use the website DSN for mobile. DSNs identify the ingestion destination; `SENTRY_PROJECT` controls symbol upload, not where runtime events go. Never give an auth token a `VITE_` prefix. Ensure DSNs resolve to distinct Sentry project IDs.

Source maps are generated hidden and uploaded only when `SENTRY_AUTH_TOKEN` exists; uploaded maps are deleted from `dist`. Provide the release variable in the actual build environment so Vite upload and runtime agree. Do not upload entire checkout/chat data as context. For Appflow use the existing `npm run appflow:build` / `npm run build` flow and Capacitor sync. Run both Android and iOS Appflow builds and inspect symbol-upload output. No local MacBook or Android Studio is required for Appflow. Use a build stack compatible with Capacitor 8 and its Android JDK/SDK requirements; iOS dependencies are installed on Appflow's macOS stack.

## Privacy and usage controls

- Diagnostics no longer depend on shopping analytics or its consent event listeners. Shopping analytics consent/storage, GA and Firebase behavior were preserved and regression-tested.
- No replay, console/UI/network breadcrumbs, logging, automatic customer identity, or request-body capture. No advertising identifiers or cross-app tracking introduced.
- JS errors remove users, requests, headers/bodies, extras, breadcrumbs, arbitrary contexts, messages, custom fingerprints and tags. Exception text is replaced; source snippets/local variables are removed. Bundled stack filenames lose query/fragment contents; non-asset URLs are removed.
- Transactions use a generic name; span descriptions/data and customer context are removed. Only trace linkage survives in transaction context.
- Native filters remove customer/request/breadcrumb/extra/tag/message/context data and redact exception values. Screenshots/view hierarchy are disabled. Android automatic breadcrumbs and iOS network/swizzling capture are disabled. Native diagnostic stacks remain for crash debugging.
- Full error sampling; production browser/WebView tracing 1%; no traces in development. No replay quota. Expected aborts are ignored. API reports include only an allowlisted category and status, capture status 0/5xx, and throttle repeated category/status errors for 60 seconds. Normal success and expected 4xx are not error events. Generic operation wrapper adds timing only to avoid duplicate API reports.
- Enable Sentry project-side sensitive-data scrubbing as defense in depth. Validate actual native envelopes in staging before release, including any crash attachments that a future SDK version might add.

## Verification

For each project separately:

1. Copy the appropriate example variables into that repository's ignored local `.env.local`, using that project's DSN. Set `VITE_SENTRY_ENVIRONMENT=development` and `VITE_SENTRY_TEST_ENABLED=true`.
2. Run `npm run dev` and open the app. In its browser console run `await window.myplugSentryTest()`.
3. Record the returned event ID and flush result. In Sentry select the matching project, include the development environment and recent time range, then search Issues by `id:EVENT_ID`. Its message is deliberately generic because error text is scrubbed.
4. Inspect event JSON for absence of customer data, credentials, request bodies and breadcrumbs. Confirm the other project's event list has not received this event.
5. Test React boundary/global exception and rejection handling only in a disposable development session. The provided test function captures a handled exception; it does not crash the application.
6. For native validation, build an internal development variant in Appflow using `npm run build:dev`, test flag true and the mobile DSN. On a connected test device use WebView/Safari inspection to run the same helper. Inspect native initialization in device logs. A JS test event does not prove native crash capture; native crash/relaunch testing remains a controlled internal-device check. No native crash button was added to production.
7. Restore test flag false for production. Vite removes the helper in production builds even if the test flag is accidentally true.

Live ingestion could not be verified without the DSNs/access to the Sentry projects. Source-map and native-symbol upload could not be exercised without build credentials. No deployment was performed.

## Local results

- Website production build: passed; existing chunk-size/dynamic-import warnings.
- Mobile web production bundle: passed; existing PDF.js eval/dynamic-import warnings.
- Website targeted Sentry TypeScript check: passed. Mobile full TypeScript check: passed.
- Website privacy/initialization and existing consent/customer-intelligence client tests: 24 passed.
- Mobile privacy/initialization, existing consent and local-review tests: 33 passed.
- Android Gradle configured the Sentry Capacitor 8 plugin, then compilation stopped because no Android SDK is installed locally. Java 17 is installed. Native compilation is deferred to Appflow, per the requested workflow.
- No local Xcode/CocoaPods environment on Windows; iOS native compilation is deferred to Appflow.
- Website full typecheck has unrelated existing errors in admin/product/vendor/SEO code. Those were not changed for this task.

## Login console investigation

Follow-up diagnosis confirmed the cause of the website's missing-API-key 401s: its custom `jsonFetch` wrapper spread a `Headers` instance into a plain object, discarding the `apikey` and `Authorization` headers supplied by Supabase. The wrapper now normalizes headers with `new Headers(...)`, preserves explicit response media types and forwards Request bodies/options unchanged. `scripts/test-supabase-fetch-headers.mjs` covers Headers objects, tuples, plain objects, Request inputs and init overrides; all five tests passed, along with the six monitoring tests. The earlier session/JWT hypothesis was incorrect. No authentication flow, credentials or database policies were changed. Reload the local website to use the corrected code; hosted behavior requires a later deployment, which has not been performed.

Turnstile `600010` belongs to Cloudflare's generic challenge-failure family. Try a current browser without interfering extensions/VPN and another network. Check localhost/domain configuration separately; unauthorized-domain errors use a different code family. The posted `data:,` CSP violations occur inside Cloudflare's challenge document, so weakening MyPlug's CSP would not fix that document. Font/adapter/challenge warnings alone do not establish the cause of Supabase 401s. Do not bypass CAPTCHA or add `data:` to connect-src to suppress these messages.

References: [Cloudflare error codes](https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/), [Cloudflare challenge troubleshooting](https://developers.cloudflare.com/cloudflare-challenges/troubleshooting/challenge-solve-issues/), [Supabase JWT authentication troubleshooting](https://supabase.com/kb/troubleshooting/auth-error-401-invalid-claim-missing-sub--AFwMR), [Sentry Capacitor SDK initialization](https://github.com/getsentry/sentry-capacitor/blob/main/src/sdk.ts).
