/**
 * Global pre-launch customer waitlist gating flag.
 * While true, authenticated customers are redirected to /waitlist when they try
 * to access gated customer features such as chat, gift, shop, and dashboard.
 * Vendors, admins, and delivery users keep their normal workflows.
 * Flip to false at launch - no other code changes required.
 */
export const WAITLIST_MODE = false;

/** Roles that bypass the waitlist gate (still get full app access). */
export const WAITLIST_BYPASS_ROLES = [
  'cto',
  'ceo',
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
  'vendor',
  'delivery',
];

/** Profile user types that bypass the customer waitlist gate. */
export const WAITLIST_BYPASS_USER_TYPES = [
  'admin',
  'vendor',
  'delivery',
];

/**
 * Pre-launch test accounts for customer demos and QA.
 * Allowed full marketplace, chat, gift, and checkout access while WAITLIST_MODE is true.
 */
export const WAITLIST_TEST_ACCOUNT_EMAILS = new Set<string>([
  'kipmilton71@gmail.com',
  'sophia@gmail.com',
  'maharaja@gmail.com',
]);

/** Customer UI access only; this never grants admin or database permissions. */
export const isCustomerPreviewUser = (email?: string | null): boolean =>
  !!email && WAITLIST_TEST_ACCOUNT_EMAILS.has(email.trim().toLowerCase());

export const canPreviewCustomerRoute = (
  email: string | null | undefined,
  allowedUserTypes: string[],
): boolean => isCustomerPreviewUser(email) &&
  allowedUserTypes.length === 1 && allowedUserTypes[0] === 'customer';

/**
 * Check if a user (by profile and/or email) bypasses the waitlist gate.
 */
export const isWaitlistBypassedUser = (
  profile: { user_type?: string; role?: string } | null | undefined,
  email?: string | null,
): boolean => {
  if (isCustomerPreviewUser(email)) {
    return true;
  }
  if (!profile) return false;
  const userType = (profile.user_type || '').toLowerCase();
  const role = (profile.role || '').toLowerCase();
  return (
    WAITLIST_BYPASS_USER_TYPES.includes(userType) ||
    WAITLIST_BYPASS_ROLES.includes(role) ||
    WAITLIST_BYPASS_ROLES.includes(userType)
  );
};
