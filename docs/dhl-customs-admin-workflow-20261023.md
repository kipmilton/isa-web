# Admin-reviewed international DHL orders

Implemented on 23 October 2026 for Supabase project cwaeldxeuqxzcohnflun.

## Operator workflow

1. Customers obtain production DHL account quotes and pay normally on the website or app. International checkout explains that destination duties and taxes are paid separately by the recipient, and that collection follows vendor acceptance and MyPlug customs review.
2. The vendor accepts the paid order in their existing dashboard. International DHL parcels are held with the message: Awaiting admin customs review. Vendor can continue packaging. Domestic DHL and LittleCab retain their existing dispatch paths.
3. Open Admin ? Deliveries ? International DHL customs. Click Review customs for an accepted order. Fill the vendor/exporter legal name and address, contacts, applicable tax registration, recipient details, invoice number/date, each item's customs description, HS code, manufacture country, net item weight and packed dimensions/weight. Sale quantities and values come from the paid order. Recipient address must match the paid delivery address.
4. Save draft to continue later, or confirm the information and destination requirements and click Approve customs & book DHL collection. Approval requests a fresh production rate. If this exceeds the paid fee, the admin must explicitly confirm MyPlug covers the extra cost. Customer totals are never changed by approval. DAP is fixed: customer pays destination import duties/taxes.
5. The existing minute-by-minute worker creates the shipment and pickup, saving the provider response, waybill and PDF documents. Use the order's delivery details to download the DHL label or commercial invoice. A timed-out/uncertain submission requires reconciliation; it is never automatically replayed.

Open Admin ? Products, filter Approved, then Edit shipping details to maintain product weight/dimensions and optional customs templates for future orders. This does not rewrite paid quote snapshots. The order customs form can override packed measurements for that particular collection, and re-rates the shipment before approval.

## Security and validation

Migration 20261024001000 adds private admin customs reviews, audit records and a database trigger preventing queue/processing transitions before approval. Approval RPC is service-role-only; its endpoint authenticates the caller and verifies admin access. The RPC requires verified payment, vendor acceptance, the current estimate and no existing courier attempt or delivery. Drafts cannot queue dispatch. Worker independently checks matching approval and rate expiry. Orders with expired approval rates return for review before submission.

Customers and vendors cannot read the private customs form or tax IDs. The approved-product editor RPC is admin-only and preserves product approval. New vendor products still require explicit positive finite packed measurements; there are no automatic defaults.

Customs data must be accurate and destination requirements checked by the reviewing admin. Classification, permits and country-of-manufacture information are not invented. Destination-specific documents, approvals and DHL account service eligibility remain operational responsibilities; this release generates a commercial invoice, rather than claiming every country/product is automatically eligible. International returns retain their previous workflow and are not enabled by this outbound change.

## Validation and release status

- 75 shipping, checkout, payment, customs, tracking, returns and recovery tests passed. Report: artifacts/dhl-customs-20261023/tests.txt.
- International payload passed validation against DHL's official MyDHL 3.3.4 schema, downloaded from https://developer.dhl.com/sites/default/files/2026-10/dpdhl-express-api-3.3.4.yaml. Documentation: https://developer.dhl.com/api-reference/dhl-express-mydhl-api.
- Production rollback rehearsal and applied-migration checks passed: acceptance hold, retry hold, draft hold, approval queueing, private data, service-only approval and product editor approval preservation. Fixtures were rolled back; no shipment was created by validation.
- Production functions deployed: dhl-customs, dhl-quote, myplug-pay, little-cab-worker, dhl-label.
- Website production build passed. The admin screens and customer checkout notice are source/build changes and still need the normal website publication; no Vercel deployment was performed.
- Mobile source at C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01 updated, preserving original files in artifacts/dhl-customs-20261023/mobile/before. Mobile production build passed; Android assets/plugins synced and iOS web assets copied. No APK/IPA or store release was published. The app and website use the same live Supabase backend.
- First genuine international collection has not been dispatched as a test. Complete accurate customs information for a real accepted order before booking.

Evidence: artifacts/dhl-customs-20261023/rehearse.json, apply.json, verification.json and mobile/manifest.json.
