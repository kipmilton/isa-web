// @ts-nocheck
import { useEffect, useState, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/contexts/UserProfileContext";
import { setPreviousLocation, getPreviousLocation, clearPreviousLocation } from "@/lib/navigationHistory";
import { Loader2 } from "lucide-react";
import { canPreviewCustomerRoute } from '@/config/waitlistMode';

interface AuthGuardProps {
  children: ReactNode;
  requireAuth?: boolean;
  requireEmailVerified?: boolean;
  allowedUserTypes?: ('customer' | 'vendor' | 'admin' | 'delivery')[];
  allowedVendorStatuses?: ('pending' | 'approved' | 'rejected')[];
  // Optional guest teaser config
  guestTeaser?: {
    pageTitle: string;
    metaDescription: string;
    h1: string;
    body: string;
    ctaText: string;
    canonical?: string;
  };
  onAuthClick?: () => void;
}

const AuthGuard = ({ 
  children, 
  requireAuth = false, 
  requireEmailVerified = false,
  allowedUserTypes = [], 
  allowedVendorStatuses = [],
  guestTeaser,
  onAuthClick
}: AuthGuardProps) => {
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useUserProfile();
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [authCheckComplete, setAuthCheckComplete] = useState(false);

  useEffect(() => {
    const checkPermissions = async () => {
      try {
        // If auth is still loading, wait
        if (authLoading || profileLoading) {
          return;
        }

        // Check email verification if required
        if (requireEmailVerified && user && !user.email_confirmed_at) {
          console.log('Email not verified, redirecting to verify page');
          navigate('/verify', { state: { email: user.email } });
          setLoading(false);
          setAuthCheckComplete(true);
          return;
        }

        // No auth required and no user = allow access
        if (!requireAuth && !user) {
          setLoading(false);
          setAuthCheckComplete(true);
          return;
        }

        // Auth required but no user - save destination and redirect directly to sign in
        if (requireAuth && !user) {
          const targetPath = window.location.pathname;
          if (targetPath && targetPath !== '/auth' && targetPath !== '/signup') {
            setPreviousLocation(targetPath, window.location.search, window.location.hash);
          }
          navigate('/auth', { 
            replace: true, 
            state: { from: targetPath + window.location.search + window.location.hash } 
          });
          setLoading(false);
          setAuthCheckComplete(true);
          return;
        }

        // User exists, check profile
        if (user && canPreviewCustomerRoute(user.email, allowedUserTypes)) {
          clearPreviousLocation();
          setLoading(false);
          setAuthCheckComplete(true);
          return;
        }

        if (user && profile) {
          // Check if user is a rejected vendor
          if (profile.user_type === 'vendor' && profile.status === 'rejected') {
            navigate('/vendor-rejection', { replace: true });
            setLoading(false);
            setAuthCheckComplete(true);
            return;
          }

          // Check if user is a delivery personnel and check their status
          if (profile.user_type === 'delivery') {
            const { data: deliveryProfile, error: deliveryError } = await supabase
              .from('delivery_personnel')
              .select('status')
              .eq('user_id', user.id)
              .single();

            if (!deliveryError && deliveryProfile) {
              if (deliveryProfile.status === 'rejected') {
                navigate('/delivery-rejection', { replace: true });
                setLoading(false);
                setAuthCheckComplete(true);
                return;
              } else if (deliveryProfile.status === 'pending') {
                navigate('/delivery-pending', { replace: true });
                setLoading(false);
                setAuthCheckComplete(true);
                return;
              }
            }
          }

          // Check user type restrictions
          if (allowedUserTypes.length > 0 && !allowedUserTypes.includes(profile.user_type as any)) {
            navigate('/', { replace: true });
            setLoading(false);
            setAuthCheckComplete(true);
            return;
          }

          // Check vendor status restrictions
          if (profile.user_type === 'vendor' && allowedVendorStatuses.length > 0) {
            if (!allowedVendorStatuses.includes(profile.status as any)) {
              navigate('/', { replace: true });
              setLoading(false);
              setAuthCheckComplete(true);
              return;
            }
          }

          // All checks passed! Try to restore previous location if available
          const previousLocation = getPreviousLocation();
          if (previousLocation && previousLocation.pathname !== window.location.pathname) {
            clearPreviousLocation();
            navigate(previousLocation.pathname + previousLocation.search + previousLocation.hash, { replace: true });
          }

          setLoading(false);
          setAuthCheckComplete(true);
        } else if (user && !profile) {
          // User exists but profile not loaded yet or doesn't exist
          setLoading(false);
          setAuthCheckComplete(true);
        }
      } catch (error) {
        console.error('Error in auth guard:', error);
        if (requireAuth) {
          const targetPath = window.location.pathname;
          if (targetPath && targetPath !== '/auth' && targetPath !== '/signup') {
            setPreviousLocation(targetPath, window.location.search, window.location.hash);
          }
          navigate('/auth', { replace: true });
        }
        setLoading(false);
        setAuthCheckComplete(true);
      }
    };

    checkPermissions();
  }, [authLoading, profileLoading, user, profile, navigate, requireAuth, requireEmailVerified, allowedUserTypes, allowedVendorStatuses]);

  if (loading || !authCheckComplete) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <Loader2 className="w-8 h-8 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default AuthGuard;
