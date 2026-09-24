// @ts-nocheck
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useVendor } from '@/contexts/VendorContext';
import { toast } from 'sonner';
import { clearPreviousLocation } from '@/lib/navigationHistory';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { WAITLIST_MODE } from '@/config/waitlistMode';

const AuthCallback = () => {
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setIsVendor, setVendorStatus } = useVendor();

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        const nextParam = searchParams.get('next');
        const customerLanding = WAITLIST_MODE ? '/waitlist' : (nextParam || '/chat');
        // Check for OAuth callback token in URL
        const token_hash = searchParams.get('token_hash');
        const type = searchParams.get('type');

        if (token_hash && type) {
          // This is an OAuth callback (Google, etc.)
          console.log('Processing OAuth callback');
          // Supabase automatically creates session from token_hash
          // We just need to wait for the session to be established
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        const { data: { user }, error } = await supabase.auth.getUser();
        
        if (error) {
          console.error('Auth callback error:', error);
          toast.error('Authentication failed');
          navigate('/');
          return;
        }

        if (user) {
          // Check if user is email verified
          if (!user.email_confirmed_at) {
            // User not verified yet, redirect to verify page
            console.log('User email not confirmed, redirecting to verify');
            navigate('/verify', { state: { email: user.email } });
            return;
          }

          // Check if this is a new user (OTP signup or Google OAuth)
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

          if (profileError && profileError.code === 'PGRST116') {
            // New user - create profile using stored metadata or signup_data
            const md = user.user_metadata || {};
            
            // Parse signup data if it exists
            let signupData: any = {};
            if (md.signup_data) {
              try {
                signupData = JSON.parse(md.signup_data);
              } catch (e) {
                console.warn('Could not parse signup_data:', e);
              }
            }

            const userType = md.user_type || 'customer';
            const firstName = signupData.firstName || md.first_name || md.full_name?.split(' ')[0] || '';
            const lastName = signupData.lastName || md.last_name || (md.full_name ? md.full_name.split(' ').slice(1).join(' ') : '');
            const phoneNumber = signupData.phoneNumber || md.phone_number || '';
            const dob = signupData.dob || md.date_of_birth || null;
            const gender = signupData.gender || md.gender || '';
            const brandName = signupData.brandName || md.brand_name || '';
            const county = signupData.county || signupData.location || md.county || '';
            const location = signupData.location || (county ? county : '') || '';

            // Calculate age if dob exists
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
                id: user.id,
                email: user.email,
                first_name: firstName,
                last_name: lastName,
                user_type: userType,
                phone_number: phoneNumber,
                date_of_birth: dob,
                age: calculatedAge,
                gender,
                location,
                brand_name: brandName,
                avatar_url: md.avatar_url || null,
                status: userType === 'customer' ? 'approved' : 'pending',
                account_setup_completed: userType === 'customer'
                  ? Boolean(firstName && lastName && phoneNumber && dob && gender && location)
                  : Boolean(firstName && lastName && phoneNumber && brandName && location)
              });

            if (insertError) {
              console.error('Error creating profile:', insertError);
              toast.error('Failed to create user profile');
              navigate('/');
              return;
            }

            // Also create user_profiles entry for GPT tracking (Phase 2)
            const { error: userProfileError } = await supabase
              .from('user_profiles')
              .insert({
                id: user.id,
                full_name: `${firstName} ${lastName}`.trim() || 'User',
                gender: gender || null,
                email: user.email,
                role: userType === 'admin' ? 'admin' : 'user',
                total_chats: 0,
                last_chat_at: null
              });

            if (userProfileError) {
              console.error('Error creating user_profiles entry:', userProfileError);
              // Don't fail the signup if user_profiles creation fails, it's non-critical
            }

            toast.success('Account created successfully!');
            
            // Redirect based on user type
            if (userType === 'vendor') {
              setIsVendor(true);
              setVendorStatus('pending');
              navigate('/vendor-onboarding');
            } else {
              clearPreviousLocation();
              navigate(customerLanding);
            }
          } else if (profile) {
            // Existing user - redirect based on user type and status
            const activeAdminRole = await getActiveAdminRoleForUser(user.id);
            if (activeAdminRole || profile.user_type === 'admin') {
              navigate('/admin');
            } else if (profile.user_type === 'vendor') {
              setIsVendor(true);
              setVendorStatus((profile.status as 'pending' | 'approved' | 'rejected') || 'pending');
              if (profile.status === 'approved') {
                navigate('/vendor-dashboard');
              } else if (profile.status === 'rejected') {
                navigate('/vendor-rejection');
              } else {
                navigate('/vendor-onboarding');
              }
            } else if (profile.user_type === 'delivery') {
              // Check delivery personnel status
              const { data: deliveryProfile, error: deliveryError } = await supabase
                .from('delivery_personnel')
                .select('status')
                .eq('user_id', user.id)
                .single();

              if (!deliveryError && deliveryProfile) {
                if (deliveryProfile.status === 'approved') {
                  navigate('/delivery-dashboard');
                } else if (deliveryProfile.status === 'rejected') {
                  navigate('/delivery-rejection');
                } else {
                  navigate('/delivery-pending');
                }
              } else {
                // Fallback to pending if delivery profile not found
                navigate('/delivery-pending');
              }
            } else {
              // Customer - redirect to chat (default landing)
              clearPreviousLocation();
              navigate(customerLanding);
            }
          }
        } else {
          navigate('/');
        }
      } catch (error) {
        console.error('Auth callback exception:', error);
        toast.error('Authentication failed');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };

    handleAuthCallback();
  }, [navigate, searchParams, setIsVendor, setVendorStatus]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Completing authentication...</p>
        </div>
      </div>
    );
  }

  return null;
};

export default AuthCallback;
