# Imported product image setup

No SQL migration is required. Cropping and copying an external image require readable image bytes; a browser cannot read them when the source site omits CORS headers. The new authenticated `fetch-product-image` Edge Function downloads supported images server-side and returns image bytes to the signed-in client. Regular image previews still use the original URL.

The frontend reads the function response directly as a Blob. The installed functions-js client treats `image/png` and other image MIME types as text, which corrupts binary downloads when using `functions.invoke`. If the function is already deployed, the binary-decoding and passive-wheel fixes require only refreshing/redeploying the frontend, not redeploying the function. After refreshing, use Retry Migration for affected products; they do not need to be approved again. Reports are currently kept in page memory, so if a reload clears the retry report, return the affected product to pending and approve it again to rerun migration.

From the web project directory, deploy the function to the shared Supabase project:

```powershell
supabase functions deploy fetch-product-image --project-ref cwaeldxeuqxzcohnflun
```

The function verifies the user with Supabase Auth. It accepts HTTPS images from `tawaridigital.co.ke` and `www.tawaridigital.co.ke` by default, validates every redirect, and limits downloads to 10 MB and 20 seconds. For other vendor image hosts, set the `IMPORT_IMAGE_ALLOWED_HOSTS` Edge Function secret to a comma-separated list of trusted hostnames. Include the existing hosts as well; the setting replaces the default list. Include any trusted CDN hosts used by redirects. Do not add private or internal network hosts.

Deploy the updated web frontend and rebuild the app to use the new client code. Both projects use the same Supabase project, so deploy the function only once.

The separate `capture-ip-location` background call now skips localhost, uses a current session access token, and records success only after a successful response. The previous console output does not establish whether its production 401 came from an expired token or the deployed function configuration. If production still returns 401, inspect its Supabase function logs and response body. Keep authentication enabled; do not make the endpoint public to suppress the error. See [Supabase authorization headers](https://supabase.com/docs/guides/functions/auth-headers).

Verify after deployment:

1. Open an imported product with a Tawari image in Admin → Product Approvals.
2. Open Crop, adjust the image, and save. The preview should load without a browser request to Tawari using CORS.
3. Save and approve the product. Confirm the saved image URLs point to Supabase Storage; use Retry Migration if a source image is unavailable.
4. Check the vendor Add/Edit Product category picker in both projects and the web Import Products category editor: Fashion, Electronics, Beauty & Personal Care, Swimwear, Home & Living, and Baby & Kids.

Hidden categories and existing products have not been deleted or reclassified. The app project does not contain the web admin approval or import screens; its vendor category picker, cropper, and location capture are updated.
