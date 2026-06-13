// @ts-nocheck
import { useEffect, useState, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { WAITLIST_MODE, WAITLIST_BYPASS_ROLES } from '@/config/waitlistMode';
import { Loader2 } from 'lucide-react';

interface WaitlistGuardProps {
  children: ReactNode;
}

/**
 * While WAITLIST_MODE is on:
 *  - signed-in non-admins are sent to /waitlist
 *  - guests are sent to /signup
 *  - admins pass through unchanged
 * When WAITLIST_MODE is off this is a no-op.
 */
const WaitlistGuard = ({ children }: WaitlistGuardProps) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!WAITLIST_MODE || !user) {
      setIsAdmin(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id);
        if (!mounted) return;
        const admin = (data || []).some((r: any) =>
          WAITLIST_BYPASS_ROLES.includes(String(r.role))
        );
        setIsAdmin(admin);
      } catch {
        if (mounted) setIsAdmin(false);
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  if (!WAITLIST_MODE) return <>{children}</>;

  if (loading || (user && isAdmin === null)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signup" replace state={{ from: location.pathname }} />;
  }

  if (isAdmin) return <>{children}</>;

  return <Navigate to="/waitlist" replace />;
};

export default WaitlistGuard;
