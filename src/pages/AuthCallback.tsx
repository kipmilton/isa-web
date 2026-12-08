// @ts-nocheck
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useVendor } from '@/contexts/VendorContext';
import { toast } from 'sonner';
import { getPreviousLocation, clearPreviousLocation } from '@/lib/navigationHistory';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { WAITLIST_MODE, isWaitlistBypassedUser } from '@/config/waitlistMode';
import { Loader2 } from 'lucide-react';
import { customerAuthDestination } from '@/lib/postAuthDestination';
import { EmailNotificationService } from '@/services/emailNotificationService';

const AuthCallback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setIsVendor, setVendorStatus } = useVendor();

  useEffect(() => {
    let isCancelled = false;

    const handleAuthCallback = async () => {
      try {
        const callbackParams = new URLSearchParams(location.search);
        const nextParam = callbackParams.get('next');

        // The browser client owns PKCE/implicit callback hydration. getSession
        // waits for that initialization; exchanging the one-use code again fails.
        const { data: initialSession, error: sessionError } = await supabase.auth.getSession();
        if (isCancelled) return;
        const providerError = callbackParams.get('error_description') || callbackParams.get('error');
        if (providerError || sessionError) throw new Error(providerError || sessionError.message);

        // 2. Handle token_hash verification for email / OTP flows
        const token_hash = callbackParams.get('token_hash');
        const type = callbackParams.get('type');
        if (token_hash && type) {
          const { error: otpError } = await supabase.auth.verifyOtp({ token_hash, type: type as any });
          if (otpError) {
            console.error('OTP verification failed:', otpError.message);
            toast.error('Could not verify this sign-in link. Please request a new one.');
            navigate('/signin', { replace: true });
            return;
          }
        }

        // 3. Poll for session hydration (up to 2 seconds)
        let activeUser = token_hash && type ? null : initialSession?.session?.user || null;
        for (let attempt = 0; !activeUser && !isCancelled && attempt < 6; attempt++) {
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

        if (isCancelled) return;
        if (!activeUser) {
          console.warn('No active session after callback, navigating to home');
          toast.error('Sign-in completed but the session was not restored. Please try again.');
          navigate('/signin', { replace: true });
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
        const { data: initialProfile, error: initialProfileError } = await supabase
          .from('profiles').select('*').eq('id', activeUser.id).maybeSingle();
        let profile = initialProfile;
        let profileError = initialProfileError;
        const hadNoProfileOnCallback = !initialProfile;

        if (isCancelled) return;
        if (!profile) {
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
                ? Boolean(firstName && activeUser.email)
                : Boolean(firstName && lastName && phoneNumber && brandName && location),
            });

          // A signup trigger or another tab may have created it concurrently.
          if (insertError && insertError.code !== '23505') throw insertError;
          const refreshed = await supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle();
          profile = refreshed.data || {
            id: activeUser.id,
            email: activeUser.email,
            first_name: firstName,
            last_name: lastName,
            user_type: userType,
            status: userType === 'customer' ? 'approved' : 'pending',
          };
          profileError = null;
          // Chat tracking is optional and must not interrupt successful login.
          try {
            await supabase.from('user_profiles').upsert({
              id: activeUser.id, full_name: (firstName + ' ' + lastName).trim() || 'User',
              gender: gender || null, email: activeUser.email, role: userType === 'admin' ? 'admin' : 'user',
              total_chats: 0, last_chat_at: null,
            }, { onConflict: 'id', ignoreDuplicates: true });
          } catch (error) { console.warn('Could not initialize chat profile'); }
        }
        if (profile?.user_type === 'customer' && !String(profile.first_name || '').trim()) {
          const metadata = activeUser.user_metadata || {};
          const fullName = String(metadata.full_name || metadata.name || '').trim();
          const parts = fullName ? fullName.split(/\s+/) : [];
          const firstName = metadata.first_name || metadata.given_name || parts[0] || '';
          const lastName = metadata.last_name || parts.slice(1).join(' ');
          if (firstName && activeUser.email) {
            const { data: updatedProfile, error: updateError } = await supabase.from('profiles')
              .update({ first_name: firstName, ...(profile.last_name ? {} : { last_name: lastName }), account_setup_completed: true })
              .eq('id', activeUser.id).select('*').maybeSingle();
            if (updateError) throw updateError;
            if (updatedProfile) profile = updatedProfile;
          }
        }
        if (profileError || !profile) throw profileError || new Error('Your profile could not be loaded. Please try again.');
        window.dispatchEvent(new Event('myplug:profile-updated'));

        const resolvedUserType = profile.user_type || 'customer';
        const isFreshOAuthSignup =
          (resolvedUserType === 'customer' || resolvedUserType === 'vendor') &&
          Boolean(activeUser.email) &&
          (hadNoProfileOnCallback ||
            (activeUser.created_at ? Date.now() - new Date(activeUser.created_at).getTime() < 2 * 60 * 1000 : false));

        if (isFreshOAuthSignup && activeUser.email) {
          const resolvedFirstName =
            profile.first_name ||
            activeUser.user_metadata?.first_name ||
            activeUser.user_metadata?.full_name?.split(' ')[0] ||
            activeUser.user_metadata?.name?.split(' ')[0] ||
            '';
          if (resolvedUserType === 'vendor') {
            void EmailNotificationService.sendVendorWelcomeEmail({
              userId: activeUser.id,
              email: activeUser.email,
              firstName: resolvedFirstName,
            });
          } else {
            void EmailNotificationService.sendCustomerWelcomeEmail({
              userId: activeUser.id,
              email: activeUser.email,
              firstName: resolvedFirstName,
            });
          }
        }

        if (isCancelled) return;

        // If opened inside an OAuth popup window, notify the main tab and close silently
        if (callbackParams.get('popup') === '1' && window.opener) {
          clearPreviousLocation();
          try {
            window.opener.postMessage(
              { type: 'myplug-oauth-success', userId: activeUser.id },
              window.location.origin
            );
          } catch {
            // ignore cross-window postMessage error
          }
          window.close();
          return;
        }

        // 5. Direct user to their respective destination
        // URLSearchParams already decodes next; do not decode it twice.
        const prev = getPreviousLocation();
        clearPreviousLocation();
        const prevTarget = prev && prev.pathname !== '/signin' && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null;
        const resolvedTarget = customerAuthDestination(nextParam || prevTarget);

        const activeAdminRole = await getActiveAdminRoleForUser(activeUser.id);
        if (isCancelled) return;
        if (activeAdminRole || profile?.user_type === 'admin') {
          navigate('/admin', { replace: true });
          return;
        }

        if (profile?.user_type === 'vendor') {
          setIsVendor(true);
          const vendorStatus = (profile.status as 'pending' | 'approved' | 'rejected') || 'pending';
          setVendorStatus(vendorStatus);
          if (vendorStatus === 'approved') {
            navigate('/vendor-dashboard', { replace: true });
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

          if (isCancelled) return;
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
        if (isCancelled) return;
        console.error('Auth callback exception:', error);
        const callbackParams = new URLSearchParams(location.search);
        if (callbackParams.get('popup') === '1' && window.opener) {
          try {
            window.opener.postMessage(
              { type: 'myplug-oauth-error', message: (error as any)?.message || 'Authentication error occurred' },
              window.location.origin
            );
          } catch {}
          window.close();
          return;
        }
        toast.error('Authentication error occurred');
        navigate('/signin', { replace: true });
      }
    };

    // Cancel the deferred start on effect cleanup (including Strict Mode replay).
    const start = window.setTimeout(() => { void handleAuthCallback(); }, 0);

    return () => {
      isCancelled = true;
      window.clearTimeout(start);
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
