# Product sharing

The website product share panel now offers the main photo, price, plain-text description and official product URL. Customers can share through the device share sheet, send a WhatsApp link, copy the caption/link, or save an image. The Status / Story option generates a portrait JPEG with the photo, product name and price.

The device share sheet determines which installed apps appear. Receiving apps may drop captions or URLs from image shares. The panel therefore keeps copy-caption and copy-link actions available. For Instagram Stories, customers can paste the product URL into a link sticker. Links printed into a JPEG cannot be clicked.

## Deployment

- Deploy this website repository on Vercel. The new `api/product-page.mjs` function serves product-specific Open Graph metadata before JavaScript runs. `vercel.json` routes both `/product/:id` and `/products/*` through it and bundles the built `dist/index.html` into the function. Normal storefront JavaScript still loads from the same HTML.
- No Supabase SQL migrations or service-role credentials are needed. The metadata function uses the same public project credentials as the browser and remains subject to RLS. Only approved, active, unbanned products receive product-specific metadata.
- The companion app's `C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01/src/App.tsx` also has a compatibility route that maps the new readable URLs onto its existing `/product/:id` screen. Include this change in the next app build/release. Installed versions without that route need the app update to recognize the new paths.
- Social services may cache older previews. Verify a shared product URL after deployment. Vite's local dev server does not execute Vercel Functions; use Vercel preview/production or `vercel dev` to check server metadata end to end.

## Verification

- `node --test scripts/test-product-sharing.mjs scripts/test-product-urls.mjs scripts/test-product-gallery.mjs`: 12 tests pass.
- Production website build passes; existing bundle-size/dynamic-import warnings remain.
- The focused ESLint run passes when the repository's incompatible `@typescript-eslint/no-unused-expressions` rule is disabled for that invocation. The unmodified lint configuration crashes while loading that rule.
- Headless Edge checks at 390px verify dialog bounds, scrolling, image-and-caption payloads, price/link inclusion, Story image export, download and caption copying. Native share and clipboard targets are mocked; real WhatsApp/Instagram delivery is not automated.
- The app now downloads the main product photo into `Directory.Cache` and opens the native share sheet with the cached file plus name, price, description and product URL. Product cards and both product-detail flows use the same service. Caption-only sharing remains available if downloading or attaching the image fails. Cancellation does not trigger a second prompt. Cached files are retained for recipients and cleaned up after 24 hours on subsequent shares.
- Website and app captions place `Order at MyPlug here:` directly above the product URL.
- The app production build, full TypeScript check and seven native-sharing tests pass. Native APIs are mocked in these tests; actual phone delivery and app-link checks remain release checks. No additional plugins or Supabase migrations are required. Existing native Share/Filesystem configuration is reused. The installed Filesystem native downloader is used; its API is deprecated but supported by the installed version.

Browser fixtures, screenshots and the test report are under `artifacts/product-sharing-20261112/`. Browser profiles are ignored.
