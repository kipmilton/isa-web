# Shipping, returns and support — 18 October 2026

## Customer shipping

The website Shipping page and both app shipping entry points use the same customer shipment component. It queries paid orders owned by the signed-in customer and sanitized delivery fields filtered by `customer_id`. Little Cab delivery status, rider name/phone, registration, completion time and provider tracking URL come from `deliveries`, rather than the legacy `shipping` table. Each vendor parcel has its own status and item list. Orders without a booking retain their order status.

Updates refresh through Realtime, every 15 seconds and on window focus. Errors are visible with retry; the last successful records remain during background refresh. Missing estimates no longer become “2–4 business days.” No ETA is fabricated. Tracking links must use HTTPS without embedded credentials.

## Return flow

Both return panels now use rounded fields/cards, orange actions and dark-theme styling consistent with checkout. The app dialog is styled for small screens. Successful submission stays open to show the saved request and status. Eligibility remains server-enforced, per item, within 24 hours of recorded delivery. Filing does not automatically refund or book collection.

## Support

The app's `/support` and `/support/:ticketId` routes open the existing new Help & Support popup. The legacy Support Center component was backed up and removed. Contact support from the return form passes the order reference into the new-ticket subject.

The popup now displays canonical `title`/`description` fields, existing ticket history, admin responses and loading errors. It polls while open and after focus. Ticket submission confirms that an actual ticket ID was returned. The FAQ uses the actual 24-hour return rule.

The web admin Tickets inbox refreshes using Realtime plus 15-second polling/focus. Reply/status updates require a returned row, preventing false success when an update affects no ticket. Tickets appear in **Admin → Tickets**; phone callback requests remain in their existing support inbox.

## Backend verification

Migration `20261018160000_support_ticket_admin_visibility.sql` aligns support SELECT/UPDATE policies with `is_admin_actor`, the identity used by order/return administration.

An exact-hash transaction rehearsal and post-apply verification test customer ticket insertion, active CTO visibility, admin reply, customer reply visibility, denial for another customer, and customer access to the delivered Little Cab parcel. Every fixture is rolled back; no real support ticket, reply, email or courier booking is created. The temporary vendor acceptance pause remains enabled.

Eight shipment/support service tests cover separate vendor parcels, authoritative delivery status, missing rider state, safe tracking links, ticket creation/error propagation and history/reply preservation. App TypeScript passes. Production builds and native asset preparation are recorded in the implementation handoff; frontend publication and app release remain separate.

## Manual app checks

1. Sign in as the buyer of a paid order. Open My Shipping and compare its parcel status with Admin Deliveries. For OR2610170002, its owner should see delivered plus the stored rider details; no tracking link should appear unless one exists.
2. Open My Orders → Returns / support on an eligible delivered item within 24 hours. Inspect fields in light/dark themes and with the phone keyboard open. Submitting creates a real request; use a designated test order only for a full submission.
3. Contact support from the return flow. Confirm the new popup and prefilled order subject. Submit an explicitly intended test ticket, check Admin → Tickets, reply, and confirm the popup displays the reply. Database visibility/reply behavior was already verified without committing test data.
