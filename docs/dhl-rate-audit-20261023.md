DHL quote audit — 23 October 2026

Read-only investigation of the live database, deployed `dhl-quote` source, checkout fee path, and configuration fingerprints. No prices, credentials, product measurements, or deployed functions were changed, and no shipments were created.

Confirmed current examples:

| Destination | Saved fee (KES) | DHL service | Quote ID |
| --- | ---: | --- | --- |
| Los Angeles, US | 11,613.43 | P — EXPRESS WORLDWIDE | f0ee38b0-93fc-4d39-8404-743b12e19906 |
| Bahati, KE | 5,264.88 | N — EXPRESS DOMESTIC | 9051ac68-d2ad-4260-9ff8-d3944fcbd992 |

The Los Angeles record matches the supplied screenshot exactly. Both records contain the same amount in `fee_kes` and the selected provider `dhl_quote.fee`. Their product snapshot is one unit of product `fa5e71a1-a83b-4c92-91c6-0511fe64c425`, with null weight and all three dimensions.

Actual fee path:

1. Checkout invokes the `dhl-quote` Edge Function.
2. The function reads approved product data from `products` and the vendor postal origin from `vendor_pickup_locations`.
3. `quoteDhl` calls DHL's `/rates` endpoint with the configured shipper account, origin/destination, shipping date, declared value, and generated packages.
4. It reads the provider's KES `totalPrice` entry with `currencyType=BILLC`, selects the lowest returned service fee, and saves that fee and quote snapshot in `delivery_estimates`.
5. Checkout sums returned vendor fees and displays that total. No markup or hardcoded KSh 5,200/11,000 value was found in this path.

The runtime environment fingerprint matches `production`, updated on 23 October at 13:44:50 Nairobi time. The deployed transport therefore selects `https://express.api.dhl.com/mydhlapi/rates`, without `/test`. This verifies environment selection, not whether the configured account has the manager's expected negotiated tariff. Credential and account values were not printed or copied into audit artifacts.

Placeholder inputs, rather than placeholder prices, are the main confirmed problem:

- Missing or zero measurements silently become 1.5 kg and 30 × 10 × 40 cm.
- DHL Express's published volumetric calculation is length × width × height / 5,000. These defaults yield 2.4 kg volumetric weight before carrier rounding, even when the actual clothing item may be much lighter.
- One package is generated for every item unit. The implementation does not consolidate several clothing items into one packed parcel.
- Of 83 active approved products, 72 lack a nonzero weight and 77 lack complete nonzero dimensions.

The defaults can inflate rated weight and produce repeated prices for products/routes in the same rate bracket. The audit does not establish that they explain the entire difference from the manager's KSh 7,000 quotation. That requires matching account, service, destination, actual packed measurements, and surcharge/tax treatment. The application stores only the selected fee/service snapshot, not the full provider discount and surcharge breakdown.

Additional deployed-source discrepancy:

The deployed function still contains the older `isTestMode` branch that permits sandbox rates for checkout and rewrites `sandbox` to false. The local function already removes that branch. Current production selection means that branch does not explain the latest two examples, but historical `sandbox=false` markers alone are not reliable proof of production rates. The source download documents the discrepancy; no corrective deployment was performed during this audit.

Recommended correction is to use measured packed parcels and inspect the production account-rate breakdown against DHL's contract, rather than replace the API result with a fixed KSh 7,000 amount.

Evidence: `artifacts/dhl-rate-audit-20261023/database-quotes.json` and the deployed source snapshot under `artifacts/dhl-rate-audit-20261023/deployed/`.

DHL references:

- https://www.dhlexpress.nl/en/faq/shipping/how-do-i-calculate-volumetric-weight
- https://www.dhl.com/discover/en-at/ship-with-dhl/start-shipping/get-a-rate-quote-and-transit-time


Follow-up deployment, authorized on 23 October: removed the deployed test-mode payment allowance and sandbox-to-live relabelling. Eight focused checks passed, and a fresh source download matched all six deployed source files. Report: `artifacts/dhl-rate-audit-20261023/sandbox-fix-verification.json`. Production quotes retain their provider fee. The initial deployed snapshot remains in `deployed/`; the corrected live snapshot is in `verified/`.
