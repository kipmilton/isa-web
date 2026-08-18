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
  | 'product_manager'
  | 'vendor_manager'
  | 'digital_marketing_manager'
  | 'vendor_admin'
  | 'order_admin'
  | 'customer_service_admin'
  | 'vendor_approver'
  | 'product_approver';

export const ROLE_LABELS: Record<string, string> = {
  cto: 'CTO & Technical Co-Founder',
  main_admin: 'Main Admin',
  ceo: 'CEO & Co-Founder',
  product_manager: 'Product Manager',
  vendor_manager: 'Vendor Manager',
  digital_marketing_manager: 'Social Media & Marketing Manager',
  vendor_admin: 'Vendor Admin',
  order_admin: 'Order Admin',
  customer_service_admin: 'Customer Service Admin',
  vendor_approver: 'Vendor Approver',
  product_approver: 'Product Approver',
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
    'withdrawal_requests',
    'payments',
    'subscriptions',
    'subscription_management',
    'loyalty',
    'orders',
    'returns',
    'vendors',
    'users',
    'waitlist',
    'settings',
  ],
  product_manager: [
    'products',
    'product_approvals',
    'categories',
    'sku_search',
    'returns',
    'settings',
  ],
  vendor_manager: [
    'vendor_manager',
    'vendors',
    'product_approvals',
    'products',
    'sku_search',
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
    'trending-posts',
    'style-quiz',
    'waitlist',
    'customer-support',
    'settings',
  ],
  vendor_admin: [
    'vendors',
    'products',
    'sku_search',
    'vendor_guidelines',
    'tickets',
    'orders',
    'returns',
    'training',
    'settings',
  ],
  order_admin: ['orders', 'returns', 'products', 'sku_search', 'settings'],
  customer_service_admin: [
    'customer-support',
    'tickets',
    'returns',
    'moderation',
    'comment_moderation',
    'settings',
  ],
  vendor_approver: ['vendors', 'vendor_guidelines', 'settings'],
  product_approver: ['product_approvals', 'products', 'categories', 'settings'],
};

/** Landing section for each role. */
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
