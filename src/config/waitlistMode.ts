/**
 * Global pre-launch waitlist gating flag.
 * While true, every authenticated non-admin user is redirected to /waitlist
 * regardless of which protected feature they try to access (chat, gift, shop,
 * dashboards, etc.). Flip to false at launch — no other code changes required.
 */
export const WAITLIST_MODE = true;

/** Roles that bypass the waitlist gate (still get full app access). */
export const WAITLIST_BYPASS_ROLES = [
  'admin',
  'super_admin',
  'super_administrator',
  'sun_admin',
  'moon_admin',
  'mars_admin',
  'venus_admin',
];
