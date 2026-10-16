// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useVendor } from '@/contexts/VendorContext';
import { toast } from 'sonner';
import { getPreviousLocation, clearPreviousLocation } from '@/lib/navigationHistory';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { WAITLIST_MODE, isWaitlistBypassedUser } from '@/config/waitlistMode';
import { Loader2 } from 'lucide-react';

const AuthCallback = () => {
  const [loading, setLoading] = useState(true);
  const callbackStarted = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setIsVendor, setVendorStatus } = useVendor();

  useEffect(() => {
    if (callbackStarted.current) return;
    callbackStarted.current = true;
    let isCancelled = false;

    const handleAuthCallback = async () => {
      try {
        const callbackParams = new URLSearchParams(location.search);
        const nextParam = callbackParams.get('next');

        // 1. Handle PKCE authorization code exchange if present
        const code = callbackParams.get('code');
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('PKCE exchange failed:', exchangeError.message);
            toast.error(`Could not complete Google sign-in: ${exchangeError.message}`);
            navigate('/auth', { replace: true });
            return;
          }
        }

        // 2. Handle token_hash verification for email / OTP flows
        const token_hash = callbackParams.get('token_hash');
        const type = callbackParams.get('type');
        if (token_hash && type) {
          const { error: otpError } = await supabase.auth.verifyOtp({ token_hash, type: type as any });
          if (otpError) {
            console.error('OTP verification failed:', otpError.message);
            toast.error('Could not verify this sign-in link. Please request a new one.');
            navigate('/auth', { replace: true });
            return;
          }
        }

        // 3. Poll for session hydration (up to 2 seconds)
        let activeUser = null;
        for (let attempt = 0; attempt < 6; attempt++) {
          const { data: sessionData } = await supabase.auth.getSession();
          if (sessionData?.session?.user) {
            activeUser = sessionData.session.user;
            break;
          }
          await new Promise((r) => setTimeout(r, 250));
        }

        if (!activeUser) {
          const { data: userData } = await supabase.auth.getUser();
          activeUser = userData?.user;
        }

        if (!activeUser || isCancelled) {
          console.warn('No active session after callback, navigating to home');
          toast.error('Sign-in completed but the session was not restored. Please try again.');
          navigate('/auth', { replace: true });
          return;
        }

        const isOAuth = activeUser.app_metadata?.provider === 'google' ||
          activeUser.app_metadata?.provider === 'apple' ||
          activeUser.identities?.some((i: any) => i.provider === 'google' || i.provider === 'apple');

        // If email password signup and not verified
        if (!activeUser.email_confirmed_at && !isOAuth) {
          navigate('/verify', { state: { email: activeUser.email }, replace: true });
          return;
        }

        // 4. Fetch or create user profile
        let { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', activeUser.id)
          .single();

        if (profileError && profileError.code === 'PGRST116') {
          const md = activeUser.user_metadata || {};
          let signupData: any = {};
          if (md.signup_data) {
            try {
              signupData = JSON.parse(md.signup_data);
            } catch (e) {
              console.warn('Could not parse signup_data:', e);
            }
          }

          const userType = md.user_type || 'customer';
          const firstName = signupData.firstName || md.first_name || md.full_name?.split(' ')[0] || md.name?.split(' ')[0] || '';
          const lastName = signupData.lastName || md.last_name || (md.full_name ? md.full_name.split(' ').slice(1).join(' ') : (md.name ? md.name.split(' ').slice(1).join(' ') : ''));
          const phoneNumber = signupData.phoneNumber || md.phone_number || '';
          const dob = signupData.dob || md.date_of_birth || null;
          const gender = signupData.gender || md.gender || '';
          const brandName = signupData.brandName || md.brand_name || '';
          const county = signupData.county || signupData.location || md.county || '';
          const location = signupData.location || (county ? county : '') || '';

          let calculatedAge = null;
          if (dob) {
            const birthDate = new Date(dob);
            const today = new Date();
            calculatedAge = today.getFullYear() - birthDate.getFullYear();
            const monthDiff = today.getMonth() - birthDate.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
              calculatedAge--;
            }
          }

          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: activeUser.id,
              email: activeUser.email,
              first_name: firstName,
              last_name: lastName,
              user_type: userType,
              phone_number: phoneNumber,
              date_of_birth: dob,
              age: calculatedAge,
              gender,
              location,
              brand_name: brandName,
              avatar_url: md.avatar_url || md.picture || null,
              status: userType === 'customer' ? 'approved' : 'pending',
              account_setup_completed: userType === 'customer'
                ? Boolean(firstName && lastName && phoneNumber && dob && gender && location)
                : Boolean(firstName && lastName && phoneNumber && brandName && location),
            });

          if (!insertError) {
            // Also create user_profiles record for chat tracking
            await supabase.from('user_profiles').insert({
              id: activeUser.id,
              full_name: `${firstName} ${lastName}`.trim() || 'User',
              gender: gender || null,
              email: activeUser.email,
              role: userType === 'admin' ? 'admin' : 'user',
              total_chats: 0,
              last_chat_at: null,
            }).catch(() => {});

            profile = {
              id: activeUser.id,
              user_type: userType,
              status: userType === 'customer' ? 'approved' : 'pending',
            };
          }
        }

        if (isCancelled) return;

        // 5. Direct user to their respective destination
        let decodedNext = nextParam;
        if (nextParam) {
          try {
            decodedNext = decodeURIComponent(nextParam);
          } catch {
            decodedNext = nextParam;
          }
        }

        const prev = getPreviousLocation();
        clearPreviousLocation();
        const prevTarget = prev && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null;
        const resolvedTarget = decodedNext || prevTarget;

        const activeAdminRole = await getActiveAdminRoleForUser(activeUser.id);
        if (activeAdminRole || profile?.user_type === 'admin') {
          navigate('/admin', { replace: true });
          return;
        }

        if (profile?.user_type === 'vendor') {
          setIsVendor(true);
          const vendorStatus = (profile.status as 'pending' | 'approved' | 'rejected') || 'pending';
          setVendorStatus(vendorStatus);
          if (vendorStatus === 'approved') {
            if (resolvedTarget && !resolvedTarget.startsWith('/auth') && !resolvedTarget.startsWith('/signup') && (resolvedTarget.startsWith('/vendor') || resolvedTarget === '/shop' || resolvedTarget === '/gift' || resolvedTarget === '/chat')) {
              navigate(resolvedTarget, { replace: true });
            } else {
              navigate('/vendor-dashboard', { replace: true });
            }
          } else if (vendorStatus === 'rejected') {
            navigate('/vendor-rejection', { replace: true });
          } else {
            navigate('/vendor-onboarding', { replace: true });
          }
          return;
        }

        if (profile?.user_type === 'delivery') {
          const { data: deliveryProfile } = await supabase
            .from('delivery_personnel')
            .select('status')
            .eq('user_id', activeUser.id)
            .single();

          if (deliveryProfile?.status === 'approved') {
            navigate('/delivery-dashboard', { replace: true });
          } else if (deliveryProfile?.status === 'rejected') {
            navigate('/delivery-rejection', { replace: true });
          } else {
            navigate('/delivery-pending', { replace: true });
          }
          return;
        }

        // Customer landing
        const isBypassed = isWaitlistBypassedUser(profile, activeUser?.email);
        const customerNext = isBypassed && resolvedTarget === '/waitlist' ? '/shop' : resolvedTarget;
        const customerLanding = (WAITLIST_MODE && !isBypassed) ? '/waitlist' : (customerNext || '/shop');
        navigate(customerLanding, { replace: true });
      } catch (error) {
        console.error('Auth callback exception:', error);
        toast.error('Authentication error occurred');
        navigate('/', { replace: true });
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    handleAuthCallback();

    return () => {
      isCancelled = true;
    };
  }, [navigate, location.search, setIsVendor, setVendorStatus]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-orange-600" />
        <h2 className="text-lg font-semibold text-slate-800">Signing you in&hellip;</h2>
        <p className="text-xs text-slate-500">Connecting your account, please wait a moment.</p>
      </div>
    </div>
  );
};

export default AuthCallback;
