// @ts-nocheck
import { useEffect, useState, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { WAITLIST_MODE, WAITLIST_BYPASS_ROLES, WAITLIST_BYPASS_USER_TYPES, isWaitlistBypassedUser, isCustomerPreviewUser } from '@/config/waitlistMode';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { setPreviousLocation } from '@/lib/navigationHistory';
import { Loader2 } from 'lucide-react';

interface WaitlistGuardProps {
  children: ReactNode;
}

/**
 * While WAITLIST_MODE is on:
 *  - signed-in customers are sent to /waitlist (unless bypassed e.g. test accounts)
 *  - guests are sent to /signup
 *  - admins, vendors, and delivery users pass through unchanged
 * When WAITLIST_MODE is off this is a no-op.
 */
const WaitlistGuard = ({ children }: WaitlistGuardProps) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [bypass, setBypass] = useState<boolean | null>(null);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);

  useEffect(() => {
    if (!WAITLIST_MODE || !user || isCustomerPreviewUser(user.email)) {
      setBypass(false);
      setRedirectTo(null);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const [{ data: roles }, { data: profile }, activeAdminRole] = await Promise.all([
          supabase.from('user_roles').select('role').eq('user_id', user.id),
          supabase.from('profiles').select('user_type, status').eq('id', user.id).maybeSingle(),
          getActiveAdminRoleForUser(user.id),
        ]);
        if (!mounted) return;
        const isAdmin = (roles || []).some((r: any) =>
          WAITLIST_BYPASS_ROLES.includes(String(r.role))
        );
        const ut = String(profile?.user_type || '').toLowerCase();
        if (activeAdminRole || isAdmin || ut === 'admin') {
          setRedirectTo('/admin');
          setBypass(false);
          return;
        }
        if (ut === 'vendor') {
          const status = String(profile?.status || 'pending').toLowerCase();
          setRedirectTo(status === 'approved' ? '/vendor-dashboard' : status === 'rejected' ? '/vendor-rejection' : '/vendor-onboarding');
          setBypass(false);
          return;
        }
        if (ut === 'delivery') {
          setRedirectTo('/delivery-pending');
          setBypass(false);
          return;
        }

        // Check if user email or role bypasses waitlist (e.g. sophia@gmail.com, maharaja@gmail.com)
        if (isWaitlistBypassedUser(profile, user.email)) {
          setRedirectTo(null);
          setBypass(true);
          return;
        }

        const isPrivileged = WAITLIST_BYPASS_USER_TYPES.includes(ut);
        setRedirectTo(null);
        setBypass(Boolean(activeAdminRole) || isAdmin || isPrivileged);
      } catch {
        if (mounted) {
          setRedirectTo(null);
          setBypass(false);
        }
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  if (!WAITLIST_MODE) return <>{children}</>;

  // Preview accounts can enter customer routes even when their real role is admin.
  // Wait for authentication; the nested AuthGuard still owns route permissions.
  if (!loading && user && isCustomerPreviewUser(user.email)) return <>{children}</>;

  if (loading || (user && bypass === null && !redirectTo)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    if (location.pathname && location.pathname !== '/auth' && location.pathname !== '/signup') {
      setPreviousLocation(location.pathname, location.search, location.hash);
    }
    return <Navigate to="/auth" replace state={{ from: location.pathname + location.search + location.hash }} />;
  }

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  if (bypass) return <>{children}</>;

  return <Navigate to="/waitlist" replace />;
};

export default WaitlistGuard;
