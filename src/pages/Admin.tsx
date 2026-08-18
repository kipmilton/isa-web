// @ts-nocheck
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { Loader2 } from "lucide-react";

const Admin = () => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const authUser = session?.user;

      if (!authUser) {
        navigate('/');
        return;
      }

      // Employee directory is the source of truth for admin access.
      const [{ data: effectiveRole }, { data: employee }, { data: adminRows }] = await Promise.all([
        supabase.rpc('get_effective_admin_role', { _user_id: authUser.id }),
        supabase
          .from('employees')
          .select('employee_id, employee_role, job_title, department, status, first_name, last_name')
          .eq('user_id', authUser.id)
          .maybeSingle(),
        supabase.from('admin_roles').select('*').eq('user_id', authUser.id),
      ]);

      const adminRow = (adminRows || []).find(
        (r: any) => r.is_active === true && r.is_suspended !== true
      );

      const role = effectiveRole || adminRow?.role || null;

      if (!role) {
        // Last-resort fallback for legacy admin profiles
        const { data: profile } = await supabase
          .from('profiles')
          .select('user_type')
          .eq('id', authUser.id)
          .maybeSingle();

        if (profile?.user_type !== 'admin') {
          navigate('/');
          return;
        }
      }

      const displayName =
        [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') ||
        authUser.email?.split('@')[0] ||
        'Admin';

      setUser({
        id: authUser.id,
        email: authUser.email,
        name: displayName,
        employee,
        adminRole: { ...(adminRow || {}), role: role || 'main_admin' },
      });
    } catch (error) {
      console.error('Error checking admin access:', error);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center space-x-2 text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Loading your workspace…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <AdminDashboard
      user={user}
      onLogout={handleLogout}
      adminRole={user.adminRole}
      mustResetPassword={user.adminRole?.must_reset_password}
    />
  );
};

export default Admin;
