# Product shipping measurements — 23 October 2026

Applied migration 20261023213000 to cwaeldxeuqxzcohnflun. All 88 products present at migration time now store weight_kg=0.9, length_cm=30, width_cm=10, height_cm=45. Original measurements are retained in the private, RLS-protected public.product_shipping_backup_20261023 table. New products have no measurement defaults and require all four positive finite measurements at database level.

The vendor product form now validates all four measurements and requires explicit input. New-product fields remain blank. This frontend change needs the normal website release; the database requirement is already live.

Courier routing was already correct: DHL quotes use vendor_pickup_locations.dhl_address; LittleCab uses latitude/longitude. Both booking paths use contact_name/contact_phone from the same pickup row, with vendor profile fallbacks. No address/contact changes were necessary.

Rollback rehearsal and committed checks verified every product value, preservation of other catalogue fields (excluding updated_at), unchanged pickup rows, no defaults, and rejection of null/zero/negative/NaN/infinite weights. Production readiness: 83 approved active products measured; 81 have a DHL pickup configuration. One vendor, b29b2901-ee87-4d7f-ae56-b67edfaa0123, still lacks a DHL postal address. No physical shipment was requested.

Evidence: artifacts/product-shipping-20261023/rehearse.json and apply.json; artifacts/live-delivery-20261023/runtime.json. Courier tests: test-live-dhl-booking (4), test-dhl-postal (9), test-product-delivery (8) passed.

The configured parcel has volumetric weight 2.7 kg at a 5000 cm³/kg divisor, despite physical weight 0.9 kg. DHL may charge by volumetric weight; rates still come from DHL.
