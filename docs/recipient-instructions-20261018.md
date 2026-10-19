# Recipient name and private instructions — 18 October 2026

Website and app checkout now default the delivery recipient name from the account and allow editing it for that order. A separate optional packaging input sits below the existing courier instructions. The account profile is unchanged.

The order stores `recipient_name`, `delivery_instructions` and `packaging_instructions` separately. The vendor RPC includes recipient name, packaging instructions, the vendor's own saved active pickup location and zero delivery fee. It continues to exclude customer phone/email, customer drop-off address and courier instructions. Historical orders fall back to the purchaser's profile name and existing dedicated packaging guidelines; raw legacy notes are never exposed to vendors.

Little Cab bookings use the order recipient name in `recipientName` and `contactPerson`, the private customer phone in `recipientMobile`, and courier instructions in `deliveryNotes`. Packaging instructions are excluded from that request. Legacy bookings retain the old notes fallback. Existing trips are not resubmitted or modified.

Vendor details and downloads show recipient name and saved pickup location. Website PDF text escapes customer-supplied recipient and packaging values. The vendor delivery fee displays Ksh 0; the actual customer delivery charge is unchanged.

## Backend release

- Applied migration `20261018130000_recipient_and_private_order_instructions.sql` to project `cwaeldxeuqxzcohnflun` after an exact-hash rollback rehearsal.
- Verified edited and legacy recipient names, packaging visibility, vendor item isolation, private-field exclusion, saved pickup location and zero vendor delivery fee in a rolled-back transaction using OR2610170002.
- Deployed `little-cab-worker` with the new shared recipient helper. Previous deployed source is backed up under `artifacts/recipient-instructions-20261018/deployed-before`.
- Temporary vendor acceptance pause remains enabled. No order was accepted and no rider was requested during this release.

## Validation and release status

- 53 payment, dispatch, hours, authentication, pricing and recipient tests passed. The actual booking request test checks edited recipient name, phone normalization, courier notes and packaging exclusion.
- Website and app production builds passed; app TypeScript check passed.
- App build copied into Android and iOS projects using Capacitor.
- Frontend changes are local and require the website publication and app release to reach customers/vendors. No commits or frontend publications were made.

OR2610170002 is marked delivered. Its rider name, phone and vehicle registration are stored; its tracking URL is null and no ETA is stored. Successful request mapping does not establish what the Little Cab rider app displays: that must be confirmed with Little Cab/the next authorized delivery. No ETA or tracking link is invented.
