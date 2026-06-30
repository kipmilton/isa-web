// @ts-nocheck
import { useEffect, useState, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { WAITLIST_MODE, WAITLIST_BYPASS_ROLES, WAITLIST_BYPASS_USER_TYPES } from '@/config/waitlistMode';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { Loader2 } from 'lucide-react';

interface WaitlistGuardProps {
  children: ReactNode;
}

/**
 * While WAITLIST_MODE is on:
 *  - signed-in customers are sent to /waitlist
 *  - guests are sent to /signup
 *  - admins, vendors, and delivery users pass through unchanged
 * When WAITLIST_MODE is off this is a no-op.
 */
const WaitlistGuard = ({ children }: WaitlistGuardProps) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [bypass, setBypass] = useState<boolean | null>(null);

  useEffect(() => {
    if (!WAITLIST_MODE || !user) {
      setBypass(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const [{ data: roles }, { data: profile }, activeAdminRole] = await Promise.all([
          supabase.from('user_roles').select('role').eq('user_id', user.id),
          supabase.from('profiles').select('user_type').eq('id', user.id).maybeSingle(),
          getActiveAdminRoleForUser(user.id),
        ]);
        if (!mounted) return;
        const isAdmin = (roles || []).some((r: any) =>
          WAITLIST_BYPASS_ROLES.includes(String(r.role))
        );
        const ut = String(profile?.user_type || '').toLowerCase();
        const isPrivileged = WAITLIST_BYPASS_USER_TYPES.includes(ut);
        setBypass(Boolean(activeAdminRole) || isAdmin || isPrivileged);
      } catch {
        if (mounted) setBypass(false);
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  if (!WAITLIST_MODE) return <>{children}</>;

  if (loading || (user && bypass === null)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signup" replace state={{ from: location.pathname }} />;
  }

  if (bypass) return <>{children}</>;

  return <Navigate to="/waitlist" replace />;
};

export default WaitlistGuard;
