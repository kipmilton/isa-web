// @ts-nocheck
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { Loader2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const Earth = () => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [adminRole, setAdminRole] = useState<any>(null);
  const [isSuspended, setIsSuspended] = useState(false);
  const [mustResetPassword, setMustResetPassword] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      
      if (error || !user) {
        navigate('/');
        return;
      }

      // Check admin roles — fetch all active roles for this user
      // (a user may have multiple rows, e.g. main_admin + cto)
      const { data: rolesData, error: roleError } = await supabase
        .from('admin_roles')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (roleError || !rolesData || rolesData.length === 0) {
        navigate('/');
        return;
      }

      // Prefer executive roles: cto > ceo > main_admin > others
      const ROLE_PRIORITY = ['cto', 'ceo', 'main_admin'];
      const activeRoles = rolesData.filter(r => !r.is_suspended);
      const suspendedOnly = rolesData.every(r => r.is_suspended);

      if (suspendedOnly) {
        setIsSuspended(true);
        setLoading(false);
        return;
      }

      // Pick best role by priority
      let roleData = activeRoles.find(r => r.role === 'cto')
        || activeRoles.find(r => r.role === 'ceo')
        || activeRoles.find(r => r.role === 'main_admin')
        || activeRoles[0];

      // Check if must reset password
      if (roleData.must_reset_password) {
        setMustResetPassword(true);
      }

      // Update last login
      await supabase
        .from('admin_roles')
        .update({ last_login: new Date().toISOString() })
        .eq('user_id', user.id);

      setAdminRole(roleData);
      setUser({
        id: user.id,
        email: user.email,
        name: user.email?.split('@')[0] || 'Admin',
        role: roleData.role
      });
    } catch (error) {
      console.error('Error checking user:', error);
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <Loader2 className="w-8 h-8 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (isSuspended) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Access Suspended</AlertTitle>
          <AlertDescription>
            Your access has been temporarily limited. Please contact the admin for assistance.
          </AlertDescription>
        </Alert>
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
      mustResetPassword={mustResetPassword}
      adminRole={adminRole}
    />
  );
};

export default Earth;
