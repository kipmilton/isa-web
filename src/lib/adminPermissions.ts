/**
 * Employee-role driven admin permissions.
 *
 * The employee directory (public.employees) is the source of truth: a DB trigger
 * mirrors an active employee's role into admin_roles, and
 * public.get_effective_admin_role() returns the role the app should use.
 */

export type AdminRole =
  | 'cto'
  | 'main_admin'
  | 'ceo'
  | 'vendor_manager'
  | 'digital_marketing_manager';

export const ROLE_LABELS: Record<string, string> = {
  cto: 'CTO & Co-Founder',
  main_admin: 'CTO & Co-Founder',
  ceo: 'CEO & Co-Founder',
  vendor_manager: 'Vendor Manager',
  digital_marketing_manager: 'Social Media Manager',
};

/** Roles with unrestricted access to every admin section. */
export const FULL_ACCESS_ROLES = ['cto', 'main_admin'];

/** Roles allowed to review vendor early-withdrawal requests. */
export const WITHDRAWAL_REVIEWER_ROLES = ['cto', 'main_admin', 'ceo'];

/**
 * Section access per role. CTO / main_admin bypass this map entirely.
 * The CEO sees business performance (never technical/system controls).
 */
export const ROLE_SECTIONS: Record<string, string[]> = {
  ceo: [
    'home',
    'employees',
    'team_performance',
    'vendor_manager',
    'marketing_manager',
    'promotions',
    'marketing_email',
    'withdrawal_requests',
    'payments',
    'commissions',
    'subscriptions',
    'subscription_management',
    'loyalty',
    'orders',
    'returns',
    'vendors',
    'vendor-contacts',
    'customer-contacts',
    'users',
    'waitlist',
    'settings',
  ],
  vendor_manager: [
    'vendor_manager',
    'vendors',
    'vendor-contacts',
    'product_approvals',
    'products',
    'sku_search',
    'commissions',
    'vendor_guidelines',
    'training',
    'orders',
    'returns',
    'tickets',
    'waitlist',
    'settings',
  ],
  digital_marketing_manager: [
    'marketing_manager',
    'promotions',
    'marketing_email',
    'trending-posts',
    'style-quiz',
    'waitlist',
    'customer-support',
    'customer-contacts',
    'settings',
  ],
};
export function defaultSectionForRole(role?: string | null): string {
  if (!role) return 'home';
  if (FULL_ACCESS_ROLES.includes(role) || role === 'ceo') return 'home';
  const sections = ROLE_SECTIONS[role];
  return sections?.[0] ?? 'home';
}

export function canRoleAccess(role: string | null | undefined, section: string): boolean {
  if (!role) return false;
  if (FULL_ACCESS_ROLES.includes(role)) return true;
  return ROLE_SECTIONS[role]?.includes(section) ?? false;
}

export function roleLabel(role?: string | null): string {
  if (!role) return 'Team Member';
  return ROLE_LABELS[role] ?? role.replace(/_/g, ' ');
}
