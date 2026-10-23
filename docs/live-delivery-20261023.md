Live delivery activation — 23 October 2026

Production delivery booking is enabled. The operator explicitly chose to retain vendor acceptance before dispatch.

Flow: checkout saves the order and server-created quote; payment is verified against PesaPal; the owning vendor accepts; the scheduled worker claims the parcel and requests a production DHL shipment and collection. The request/response, waybill, tracking link, and fulfillment state are recorded in the existing private booking-attempt and delivery tables. A timed-out shipment POST is held for reconciliation rather than automatically replayed.

Applied changes:

- Enabled `app_settings.dhl_booking_enabled=true`. `DHL_ENVIRONMENT=production`, `DHL_BOOKING_ENABLED=true`, production payment configuration, and LittleCab production dispatch were verified through the authenticated worker inspection endpoint.
- Retained the existing vendor-acceptance pause setting (`false`) and its 8am–10pm Nairobi acceptance window. Existing worker and tracking schedules remain active every minute.
- Deployed `dhl-quote`, `myplug-pay`, `little-cab-worker`, and `little-cab-sync`.
- Domestic DHL checkout requires real positive packed weight and dimensions. Existing incomplete quote snapshots are rejected before payment. Admin previews may still use estimates, but cannot become payable quotes.
- International checkout is blocked before payment because automatic international shipment creation still requires customs data and review.
- Booking checks require confirmed payment, vendor acceptance, a production account quote, domestic route, and measured parcel snapshot. The configured shipper account pays DHL; the shipment API does not collect a card payment from the shopper or settle DHL invoices.

Catalogue readiness is the remaining operational blocker: 83 active products, 1 with complete measurements, and 0 with both measurements and a ready domestic DHL pickup location/contact (including the vendor-profile phone fallback). Vendors must provide actual packed measurements and configure their DHL postal pickup details before shoppers can complete DHL checkout. The operator was asked for the first product's actual details; none were fabricated.

Validation:

- 73 checkout, payment, catalogue, carrier, tracking, recovery, and booking tests passed.
- A hosted database transaction exercised the existing verified-paid fixture, prevented claims before acceptance, queued the parcel after acceptance, linked a simulated waybill, and confirmed idempotent completion. All fixtures, simulated waybills, and notification wakeups were rolled back.
- Only the booking activation setting was committed. Customer payment state, purchased totals, and past shipping charges were not changed.
- Final read-only runtime checks confirmed both the API and database flags are enabled. No physical DHL shipment was requested during validation; the first genuine customer shipment remains to be verified after catalogue setup.

Reports: `artifacts/live-delivery-20261023/audit.json`, `rehearse.json`, `apply.json`, `runtime.json`, and `tests.txt`.

DHL payment explanation:

Shoppers pay MyPlug's checkout total, including delivery. Shipment requests specify the configured DHL account as the shipper billing account. DHL's actual invoice frequency, credit period, due date, payment methods, and any automatic debit arrangement depend on the account agreement; API credentials and this integration do not establish an end-of-month payment term. No matching account/payment-terms agreement was found in the connected email search, so account-specific terms remain unverified. The integration does not automatically pay DHL invoices.

DHL Kenya's MyBill guide explains invoice viewing, outstanding balances, due invoices, and payment history: https://mydhl.express.dhl/content/dam/downloads/ke/en/ebilling/dhl_mybill_userguide_ke_en.pdf.coredownload.pdf . Confirm the signed credit/payment terms and approved payment method with the DHL account manager or billing team; use the account's invoices and statements for the actual due dates.
