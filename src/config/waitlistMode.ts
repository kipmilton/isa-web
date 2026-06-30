/**
 * Global pre-launch customer waitlist gating flag.
 * While true, authenticated customers are redirected to /waitlist when they try
 * to access gated customer features such as chat, gift, shop, and dashboard.
 * Vendors, admins, and delivery users keep their normal workflows.
 * Flip to false at launch - no other code changes required.
 */
export const WAITLIST_MODE = true;

/** Roles that bypass the waitlist gate (still get full app access). */
export const WAITLIST_BYPASS_ROLES = [
  'main_admin',
  'admin',
  'super_admin',
  'super_administrator',
  'sun_admin',
  'moon_admin',
  'mars_admin',
  'venus_admin',
  'vendor_manager',
  'digital_marketing_manager',
  'vendor_admin',
  'customer_service_admin',
  'vendor_approver',
];

/** Profile user types that bypass the customer waitlist gate. */
export const WAITLIST_BYPASS_USER_TYPES = [
  'admin',
  'vendor',
  'delivery',
];
