// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export const ADMIN_ACCESS_ROLES = [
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

export const isActiveAdminRole = (role: any) => {
  if (!role?.role) return false;
  return (
    ADMIN_ACCESS_ROLES.includes(String(role.role)) &&
    role.is_active !== false &&
    role.is_suspended !== true
  );
};

export const getActiveAdminRoleForUser = async (userId: string) => {
  if (!userId) return null;

  const { data, error } = await supabase
    .from('admin_roles')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    console.warn('Could not load admin role:', error.message);
    return null;
  }

  return (data || []).find(isActiveAdminRole) || null;
};
