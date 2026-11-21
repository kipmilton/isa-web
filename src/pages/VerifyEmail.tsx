// @ts-nocheck
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Loader2, AlertTriangle, Clock } from 'lucide-react';
import { toast } from 'sonner';

type VerificationStatus = 'idle' | 'loading' | 'success' | 'error' | 'too-many-attempts';

const VerifyEmail = () => {
  const [status, setStatus] = useState<VerificationStatus>('idle');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [initialNotice, setInitialNotice] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Initialize email from param, state, or localStorage
  useEffect(() => {
    const initEmail = searchParams.get('email') || 
                      (location.state as any)?.email || 
                      localStorage.getItem('signup_email') || '';
    setEmail(initEmail);

    if (initEmail) {
      setInitialNotice(
        'A confirmation link has been sent to your inbox. ' +
        'Click it to complete your account setup. ' +
        'If you prefer to verify with a code, you can request one below.'
      );
    }
  }, [searchParams, location.state]);

  // Resend countdown timer
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (resendCountdown === 0 && failedAttempts > 0) {
      setCanResend(true);
    }
  }, [resendCountdown, failedAttempts]);

  const handleVerificationSuccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setStatus('error');
        setMessage('Could not retrieve user information.');
        return;
      }

      // Get user type and signup data from localStorage
      const userType = localStorage.getItem('signup_user_type');
      const customerDataStr = localStorage.getItem('signup_customer_data');
      const vendorDataStr = localStorage.getItem('signup_vendor_data');

      try {
        const customerData = customerDataStr ? JSON.parse(customerDataStr) : null;
        const vendorData = vendorDataStr ? JSON.parse(vendorDataStr) : null;

        // Calculate age for customers
        let calculatedAge = null;
        if (userType === 'customer' && customerData?.dob) {
          const birthDate = new Date(customerData.dob);
          const today = new Date();
          calculatedAge = today.getFullYear() - birthDate.getFullYear();
          const monthDiff = today.getMonth() - birthDate.getMonth();
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            calculatedAge--;
          }
        }

        // Check if customer has complete data
        const hasCompleteCustomerData = userType === 'customer' && 
          customerData?.firstName && 
          customerData?.lastName && 
          customerData?.phoneNumber && 
          customerData?.dob && 
          customerData?.gender && 
          customerData?.location;

        const hasCompleteVendorData = userType === 'vendor' &&
          vendorData?.firstName &&
          vendorData?.lastName &&
          vendorData?.brandName &&
          vendorData?.phoneNumber &&
          (vendorData?.county || vendorData?.location);

        // Create profile
        const profileData: any = {
          id: user.id,
          email: user.email,
          user_type: userType || 'customer',
          account_setup_completed: hasCompleteCustomerData || hasCompleteVendorData,
          first_name: '',
          last_name: '',
          phone_number: '',
          date_of_birth: null,
          age: null,
          gender: '',
          location: '',
          brand_name: '',
          status: userType === 'vendor' ? 'pending' : 'approved'
        };

        if (userType === 'customer' && customerData) {
          profileData.first_name = customerData.firstName || '';
          profileData.last_name = customerData.lastName || '';
          profileData.phone_number = customerData.phoneNumber || '';
          profileData.date_of_birth = customerData.dob || null;
          profileData.age = calculatedAge;
          profileData.gender = customerData.gender || '';
          profileData.location = customerData.location || '';
        } else if (userType === 'vendor' && vendorData) {
          profileData.first_name = vendorData.firstName || '';
          profileData.last_name = vendorData.lastName || '';
          profileData.phone_number = vendorData.phoneNumber || '';
          profileData.brand_name = vendorData.brandName || '';
          profileData.location = vendorData.county || vendorData.location || '';
        }

        // Check if profile already exists
        const { data: existingProfile, error: checkError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .single();

        if (!checkError && existingProfile) {
          // Profile exists, just proceed
          console.log('Profile already exists, proceeding to dashboard');
        } else {
          // Create new profile
          const { error: profileError } = await supabase
            .from('profiles')
            .insert(profileData);

          if (profileError) {
            console.error('Error creating profile:', profileError);
            toast.error('Account created but profile setup failed. Please contact support.');
          }
        }

        // Clear localStorage
        localStorage.removeItem('signup_email');
        localStorage.removeItem('signup_user_type');
        localStorage.removeItem('signup_customer_data');
        localStorage.removeItem('signup_vendor_data');

        // Redirect based on user type
        setTimeout(() => {
          if (userType === 'vendor') {
            navigate('/vendor-onboarding');
          } else {
            navigate('/chat');
          }
        }, 2000);
      } catch (parseError) {
        console.error('Error parsing stored data:', parseError);
        if (userType === 'vendor') {
          navigate('/vendor-onboarding');
        } else {
          navigate('/chat');
        }
      }
    } catch (err) {
      console.error('Error in verification success handler:', err);
      setStatus('error');
      setMessage('An error occurred while setting up your account.');
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      toast.error('Email is required');
      return;
    }

    if (!code || code.length !== 6) {
      toast.error('Please enter a 6-digit code');
      return;
    }

    if (status === 'too-many-attempts') {
      toast.error('Too many failed attempts. Please try again later.');
      return;
    }

    setStatus('loading');

    try {
      // First try verifying with type 'signup'
      let { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: 'signup'
      });

      // If signup type fails, fallback to 'email' type
      if (error) {
        const fallbackRes = await supabase.auth.verifyOtp({
          email: email.trim().toLowerCase(),
          token: code.trim(),
          type: 'email'
        });
        if (!fallbackRes.error) {
          error = null;
          data = fallbackRes.data;
        }
      }

      if (error) {
        const newAttempts = failedAttempts + 1;
        setFailedAttempts(newAttempts);

        if (newAttempts >= 3) {
          setStatus('too-many-attempts');
          setMessage('Too many failed attempts. Please request a new code.');
          toast.error('Too many failed attempts. Please request a new code.');
        } else {
          setStatus('error');
          setMessage(`Invalid code. ${3 - newAttempts} attempt${3 - newAttempts !== 1 ? 's' : ''} remaining.`);
          toast.error(`Invalid code. ${3 - newAttempts} attempt${3 - newAttempts !== 1 ? 's' : ''} remaining.`);
        }
        setCode('');
      } else {
        setStatus('success');
        setMessage('Email verified successfully! Setting up your profile...');
        toast.success('Email verified successfully!');
        await handleVerificationSuccess();
      }
    } catch (err) {
      console.error('Verification error:', err);
      setStatus('error');
      setMessage('An unexpected error occurred.');
      toast.error('An unexpected error occurred.');
    }
  };

  const handleResendCode = async () => {
    if (!email) {
      toast.error('Email is required');
      return;
    }

    setStatus('loading');
    setCanResend(false);
    setResendCountdown(60);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          shouldCreateUser: false // User already created during signup
        }
      });

      if (error) {
        toast.error(error.message);
        setStatus('idle');
        setCanResend(true);
        setResendCountdown(0);
      } else {
        setStatus('idle');
        setMessage('');
        setFailedAttempts(0);
        setCode('');
        toast.success('New verification code sent! Check your email.');
      }
    } catch (err) {
      console.error('Resend error:', err);
      toast.error('Failed to resend code');
      setStatus('idle');
      setCanResend(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/myplug-logo.png" alt="MyPlug" className="h-16 w-auto" />
          </div>
          <CardTitle className="text-2xl font-bold">Verify Your Email</CardTitle>
          <CardDescription>MyPlug - Shop Through Chat</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {initialNotice && (
        <div className="mb-4 text-sm text-gray-700">
          {initialNotice}
        </div>
      )}
      {(status === 'idle' || status === 'error' || status === 'too-many-attempts' || status === 'loading') && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === 'loading'}
                  className="mt-1"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <Label htmlFor="code">6-Digit Code</Label>
                <Input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  disabled={status === 'loading' || status === 'too-many-attempts'}
                  className="mt-1 tracking-widest text-center text-lg font-mono"
                  placeholder="000000"
                />
              </div>

              {message && (
                <div className={`p-3 rounded-lg flex items-start gap-2 ${
                  status === 'error' 
                    ? 'bg-red-50 border border-red-200' 
                    : status === 'too-many-attempts'
                    ? 'bg-red-50 border border-red-200'
                    : 'bg-blue-50 border border-blue-200'
                }`}>
                  {status === 'too-many-attempts' ? (
                    <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  )}
                  <p className={`text-sm ${
                    status === 'error' || status === 'too-many-attempts'
                      ? 'text-red-700' 
                      : 'text-blue-700'
                  }`}>
                    {message}
                  </p>
                </div>
              )}

              {status === 'loading' && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
                </div>
              )}

              <Button
                type="submit"
                disabled={status === 'loading' || status === 'too-many-attempts'}
                className="w-full bg-orange-500 hover:bg-orange-600"
              >
                {status === 'loading' ? 'Verifying...' : 'Verify Code'}
              </Button>

              {(status === 'error' || status === 'too-many-attempts') && (
                <Button
                  type="button"
                  onClick={handleResendCode}
                  disabled={!canResend}
                  variant="outline"
                  className="w-full"
                >
                  {resendCountdown > 0 ? (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      <span>Resend in {resendCountdown}s</span>
                    </div>
                  ) : (
                    'Resend Code'
                  )}
                </Button>
              )}

              {(location.state as any)?.optional && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-sm text-gray-500 hover:text-gray-800"
                  onClick={() => {
                    const role = (location.state as any)?.userType || localStorage.getItem('signup_user_type');
                    navigate(role === 'vendor' ? '/vendor-onboarding' : '/shop', { replace: true });
                  }}
                >
                  Verify later
                </Button>
              )}

            </form>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-semibold text-green-600 mb-2">Verification Successful!</h3>
                <p className="text-gray-600">{message}</p>
              </div>
              <p className="text-sm text-gray-500 text-center">
                Redirecting to your dashboard...
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyEmail;
