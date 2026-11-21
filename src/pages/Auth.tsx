import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams, useLocation, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useVendor } from "@/contexts/VendorContext";
import LocationSelect from "@/components/auth/LocationSelect";
import { PasswordStrengthChecklist } from "@/components/auth/PasswordStrengthChecklist";
import { loginRateLimiter } from "@/lib/rateLimiter";
import { getPreviousLocation, clearPreviousLocation } from "@/lib/navigationHistory";
import { getActiveAdminRoleForUser } from "@/lib/adminAccess";
import { WAITLIST_MODE, isWaitlistBypassedUser } from "@/config/waitlistMode";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/contexts/UserProfileContext";
import { TurnstileComponent } from "@/components/ui/turnstile";
import { 
  Eye, 
  EyeOff, 
  Mail, 
  ArrowLeft, 
  CheckCircle2, 
  ShoppingBag, 
  Store, 
  Loader2,
  Lock
} from 'lucide-react';

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const oauthRedirectTo = `${window.location.origin}/auth/callback`;
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useUserProfile();

  // Core Flow States
  // 'email' -> 'signin' (if email exists) OR 'signup' (if email is new) OR 'forgot'
  const [step, setStep] = useState<'email' | 'signin' | 'signup' | 'forgot' | 'verify_sent'>('email');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userType, setUserType] = useState<'customer' | 'vendor'>('customer');

  // Additional Sign Up Fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [countryCode, setCountryCode] = useState("+254");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [brandName, setBrandName] = useState("");
  const [county, setCounty] = useState("");

  // Password Visibility & UI States
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const getPasswordStrengthInfo = (pass: string) => {
    if (!pass) return null;
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 1) return { label: 'Weak', color: 'text-red-500', bg: 'bg-red-500', width: 'w-1/3' };
    if (score <= 3) return { label: 'Medium', color: 'text-amber-500', bg: 'bg-amber-500', width: 'w-2/3' };
    return { label: 'Strong', color: 'text-emerald-600', bg: 'bg-emerald-500', width: 'w-full' };
  };

  // Rate Limiting
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockTimeRemaining, setBlockTimeRemaining] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const { setIsVendor, setVendorStatus } = useVendor();

  useEffect(() => {
    if (authLoading || !user) return;
    if (isLoading || profileLoading || !profile || profile.id !== user.id) return;

    let cancelled = false;
    const activeAdminRoleCheck = async () => {
      const adminRole = await getActiveAdminRoleForUser(user.id);
      if (cancelled) return;
      if (adminRole || profile?.user_type === 'admin') {
        navigate('/admin', { replace: true });
      } else if (profile?.user_type === 'vendor') {
        const status = profile.status || 'pending';
        setIsVendor(true);
        setVendorStatus(status);
        navigate(status === 'approved' ? '/vendor-dashboard' : status === 'rejected' ? '/vendor-rejection' : '/vendor-onboarding', { replace: true });
      } else if (profile?.user_type === 'delivery') {
        navigate('/delivery-dashboard', { replace: true });
      } else {
        const isBypassed = isWaitlistBypassedUser(profile, user.email);
        navigate(WAITLIST_MODE && !isBypassed ? '/waitlist' : '/shop', { replace: true });
      }
    };

    void activeAdminRoleCheck();
    return () => { cancelled = true; };
  }, [authLoading, user?.id, isLoading, profileLoading, profile, navigate, setIsVendor, setVendorStatus]);

  // Check rate limit on load
  useEffect(() => {
    const { blocked } = loginRateLimiter.isBlocked();
    if (blocked) {
      setIsBlocked(true);
      setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
    }
  }, []);

  // Step 1: Handle Email Submission (Direct Transition to Password Step)
  const handleContinueWithEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error("Please enter a valid email address.");
      return;
    }

    if (isBlocked) {
      toast.error(`Too many attempts. Please try again in ${blockTimeRemaining}`);
      return;
    }

    if (!captchaToken && import.meta.env.VITE_TURNSTILE_SITE_KEY) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    // Direct transition to Password Sign-In step without querying backend
    setStep('signin');
  };

  // Step 2A: Handle Sign In Submit
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!password) {
      toast.error("Please enter your password.");
      return;
    }

    if (isBlocked) {
      toast.error(`Too many failed attempts. Try again in ${blockTimeRemaining}`);
      return;
    }

    if (!captchaToken && import.meta.env.VITE_TURNSTILE_SITE_KEY) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    setIsLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password,
      });

      if (authError) {
        const nowBlocked = loginRateLimiter.recordFailedAttempt();
        if (nowBlocked) {
          setIsBlocked(true);
          setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
          toast.error(`Too many failed attempts. Try again in ${loginRateLimiter.getFormattedBlockTime()}`);
        } else {
          const remaining = loginRateLimiter.getRemainingAttempts();
          toast.error(`${authError.message}. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`);
        }
        setIsLoading(false);
        return;
      }

      loginRateLimiter.recordSuccess();

      // Fetch user profile and active admin role
      const [{ data: profile, error: profileError }, activeAdminRole] = await Promise.all([
        supabase
          .from('profiles')
          .select('user_type, status')
          .eq('id', authData.user.id)
          .maybeSingle(),
        getActiveAdminRoleForUser(authData.user.id),
      ]);

      if (profileError || !profile) throw profileError || new Error("Your profile could not be loaded. Please try again.");

      toast.success("Signed in successfully!");

      // Resolve intended destination
      const prev = getPreviousLocation();
      const redirectParam = searchParams.get('redirect');
      const stateFrom = (location.state as any)?.from;
      const intendedTarget = stateFrom || redirectParam || (prev && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null);
      clearPreviousLocation();

      // Navigation logic
      if (activeAdminRole || profile?.user_type === 'admin') {
        navigate('/admin');
      } else if (profile?.user_type === 'vendor') {
        setIsVendor(true);
        setVendorStatus((profile?.status as any) || 'pending');
        if (profile?.status === 'approved') {
          navigate('/vendor-dashboard', { replace: true });
        } else if (profile?.status === 'rejected') {
          navigate('/vendor-rejection');
        } else {
          navigate('/vendor-onboarding');
        }
      } else if (profile?.user_type === 'delivery') {
        navigate('/delivery-dashboard');
      } else {
        const isBypassed = isWaitlistBypassedUser(profile, authData.user?.email);
        if (WAITLIST_MODE && !isBypassed) {
          navigate('/waitlist');
        } else if (intendedTarget && !intendedTarget.startsWith('/auth') && !intendedTarget.startsWith('/signup')) {
          navigate(intendedTarget, { replace: true });
        } else {
          navigate('/shop');
        }
      }
    } catch (err: any) {
      console.error("Sign in error:", err);
      toast.error(err.message || "Failed to sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2B: Handle Sign Up Submit
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your first and last name.");
      return;
    }

    if (userType === 'vendor' && !brandName.trim()) {
      toast.error("Please enter your brand/business name.");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    const cleanPhone = phoneNumber.trim().replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length > 0 && cleanPhone.length < 8) {
      toast.error("Please enter a valid phone number.");
      return;
    }
    const formattedPhone = cleanPhone ? `${countryCode}${cleanPhone}` : '';

    if (!captchaToken && import.meta.env.VITE_TURNSTILE_SITE_KEY) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    setIsLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    const getOAuthCallbackUrl = () => {
      const prev = getPreviousLocation();
      const redirectParam = searchParams.get('redirect');
      const stateFrom = (location.state as any)?.from;
      const target = stateFrom || redirectParam || (prev && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null);
      const nextPath = target || (WAITLIST_MODE ? '/waitlist' : '/chat');
      return `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    };

    try {
      const { data: signUpResult, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          emailRedirectTo: getOAuthCallbackUrl(),
          data: {
            user_type: userType,
            signup_data: JSON.stringify({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phoneNumber: formattedPhone,
              brandName: userType === 'vendor' ? brandName.trim() : '',
              county: county || ''
            })
          }
        }
      });

      if (signUpError) {
        toast.error(signUpError.message);
        setIsLoading(false);
        return;
      }

      const isExistingAccount =
        !!signUpResult.user &&
        Array.isArray(signUpResult.user.identities) &&
        signUpResult.user.identities.length === 0;

      if (isExistingAccount) {
        toast.error("An account with this email already exists. Switching to sign in.");
        setStep('signin');
        setIsLoading(false);
        return;
      }

      try {
        localStorage.setItem('signup_email', cleanEmail);
        localStorage.setItem('signup_user_type', userType);
        if (userType === 'customer') {
          localStorage.setItem('signup_customer_data', JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phoneNumber: formattedPhone,
            location: county || ''
          }));
        } else if (userType === 'vendor') {
          localStorage.setItem('signup_vendor_data', JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            brandName: brandName.trim(),
            phoneNumber: formattedPhone,
            county: county || ''
          }));
        }
      } catch (e) {
        console.warn('LocalStorage warning:', e);
      }

      // Customers go straight into shopping without email confirmation when Confirm Email is OFF.
      if (userType === 'customer' && signUpResult.session?.user) {
        await supabase.from('profiles').upsert({
          id: signUpResult.session.user.id,
          email: cleanEmail,
          user_type: 'customer',
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone_number: formattedPhone || null,
          location: county || '',
          status: 'approved',
          account_setup_completed: true,
        }, { onConflict: 'id' });
        toast.success("Welcome to MyPlug! Your account is ready.");
        navigate('/shop', { replace: true });
        return;
      }

      if (userType === 'vendor' && signUpResult.session?.user) {
        void supabase.auth.signInWithOtp({ email: cleanEmail }).catch(() => {});
      }

      toast.success(
        userType === 'vendor'
          ? "Account created! Verify your email now or tap Verify later."
          : "Account created! Please enter the confirmation code sent to your email."
      );
      navigate(`/verify?email=${encodeURIComponent(cleanEmail)}`, {
        state: { email: cleanEmail, userType, optional: userType === 'vendor' && Boolean(signUpResult.session) }
      });
    } catch (err: any) {
      console.error("Sign up error:", err);
      toast.error(err.message || "Failed to create account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Handle Password Reset
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Please enter your email address.");
      return;
    }

    setIsLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Password reset code sent to your email! Please enter the code below.");
        try {
          localStorage.setItem('reset_email', cleanEmail);
        } catch (e) {
          console.warn('LocalStorage error:', e);
        }
        navigate(`/verify-reset?email=${encodeURIComponent(cleanEmail)}`, {
          state: { email: cleanEmail }
        });
      }
    } catch (err: any) {
      toast.error("Failed to send reset code.");
    } finally {
      setIsLoading(false);
    }
  };

  // OAuth Handlers
  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      const prev = getPreviousLocation();
      const redirectParam = searchParams.get('redirect');
      const stateFrom = (location.state as any)?.from;
      const target = stateFrom || redirectParam || (prev && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null);
      const nextPath = target || (WAITLIST_MODE ? '/waitlist' : '/shop');

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${oauthRedirectTo}?next=${encodeURIComponent(nextPath)}`
        }
      });
      if (error) toast.error(error.message);
    } catch (err) {
      toast.error("Google Sign-In failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setIsLoading(true);
    try {
      const prev = getPreviousLocation();
      const redirectParam = searchParams.get('redirect');
      const stateFrom = (location.state as any)?.from;
      const target = stateFrom || redirectParam || (prev && prev.pathname !== '/auth' && prev.pathname !== '/signup' ? (prev.pathname + (prev.search || '') + (prev.hash || '')) : null);
      const nextPath = target || (WAITLIST_MODE ? '/waitlist' : '/shop');

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'apple',
        options: {
          redirectTo: `${oauthRedirectTo}?next=${encodeURIComponent(nextPath)}`
        }
      });
      if (error) toast.error(error.message);
    } catch (err) {
      toast.error("Apple Sign-In failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen max-h-screen bg-slate-50 flex items-center justify-center p-2 sm:p-4 font-sans overflow-hidden selection:bg-orange-500 selection:text-white">
      {/* Main Single Page Container */}
      <div className="w-full max-w-[1180px] h-full max-h-[850px] bg-white rounded-3xl shadow-2xl shadow-slate-200/80 border border-slate-100 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        
        {/* ================= LEFT SIDE: AUTHENTICATION FORM ================= */}
        <div className="lg:col-span-6 xl:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between bg-white relative overflow-y-auto max-h-full">
          
          <div>
            {/* Header: Centered Logo + Back Button on Left */}
            <div className="relative mb-5 text-center">
              {step !== 'email' && (
                <button 
                  onClick={() => setStep('email')} 
                  className="absolute left-0 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-orange-600 flex items-center gap-1 transition-colors px-2.5 py-1 rounded-full hover:bg-orange-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              
              <Link to="/" className="inline-block transition-transform hover:scale-105">
                <img 
                  src="/myplug-logo.png" 
                  alt="MyPlug Logo" 
                  className="h-10 sm:h-12 w-auto object-contain mx-auto" 
                  onError={(e) => {
                    e.currentTarget.src = "/MyPlug.png";
                  }}
                />
              </Link>
            </div>

            {/* STEP 1: ENTER EMAIL FORM */}
            {step === 'email' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="mb-3 text-center sm:text-left">
                  <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Welcome to MyPlug</h1>
                  <p className="text-slate-500 text-xs mt-0.5 leading-relaxed">
                    Sign in or create an account to start shopping and discovering.
                  </p>
                </div>

                <form onSubmit={handleContinueWithEmail} className="space-y-2.5">
                  <div className="space-y-0.5">
                    <Label htmlFor="email" className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Email address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        id="email"
                        type="email"
                        required
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-10 h-10 rounded-xl border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-slate-900 text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isCheckingEmail}
                    className="w-full h-10 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-orange-600/25 transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    {isCheckingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Checking account...
                      </>
                    ) : (
                      "Continue with email"
                    )}
                  </Button>
                </form>

                {/* Divider */}
                <div className="relative my-2.5 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <span className="relative bg-white px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    OR
                  </span>
                </div>

                {/* Social Sign In Buttons */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 shadow-sm hover:shadow"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    Continue with Google
                  </button>

                  <button
                    type="button"
                    onClick={handleAppleSignIn}
                    disabled={isLoading}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 font-medium text-xs sm:text-sm transition-all flex items-center justify-center gap-2.5 shadow-sm hover:shadow"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.85c.66-.8 1.11-1.92.99-3.04-.96.04-2.12.64-2.8 1.44-.6.7-1.13 1.83-.99 2.93 1.07.08 2.14-.53 2.8-1.33z" />
                    </svg>
                    Continue with Apple
                  </button>

                  {/* Cloudflare Turnstile Security Verification - Horizontal Banner Mode */}
                  <div className="mt-1.5 flex justify-center scale-90 transform origin-center">
                    <TurnstileComponent 
                      size="normal"
                      onVerify={(token) => setCaptchaToken(token)}
                      onError={() => setCaptchaToken(null)}
                      onExpire={() => setCaptchaToken(null)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2A: SIGN IN WITH PASSWORD */}
            {step === 'signin' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="mb-4">
                  <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Welcome Back</h1>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Enter your password to sign in to your MyPlug account.
                  </p>
                </div>

                {/* Email Display Pill */}
                <div className="mb-4 p-2.5 rounded-xl bg-orange-50/80 border border-orange-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <Mail className="w-4 h-4 text-orange-600 shrink-0" />
                    <span className="text-xs font-medium text-slate-900 truncate">{email}</span>
                  </div>
                  <button 
                    onClick={() => setStep('email')} 
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 underline shrink-0"
                  >
                    Change
                  </button>
                </div>

                <form onSubmit={handleSignIn} className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Password</Label>
                      <button
                        type="button"
                        onClick={() => setStep('forgot')}
                        className="text-xs font-semibold text-orange-600 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-10 pr-10 h-11 rounded-xl border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-slate-900 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm shadow-md shadow-orange-600/25 transition-all flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </form>

                {/* Don't have an account link */}
                <div className="mt-3.5 text-center text-xs text-slate-500">
                  Don't have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setStep('signup')}
                    className="font-semibold text-orange-600 hover:text-orange-700 hover:underline"
                  >
                    Create an account
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2B: COMPLETE SIGN UP */}
            {step === 'signup' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="mb-3">
                  <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Create an account</h1>
                  <p className="text-slate-500 text-xs">
                    Complete your profile details below.
                  </p>
                </div>

                {/* Email Display Pill */}
                <div className="mb-3 p-2 rounded-xl bg-orange-50/80 border border-orange-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <Mail className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span className="text-xs font-medium text-slate-900 truncate">{email}</span>
                  </div>
                  <button 
                    onClick={() => setStep('email')} 
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 underline shrink-0"
                  >
                    Change
                  </button>
                </div>

                {/* Account Type Selector Tabs */}
                <div className="mb-3">
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setUserType('customer')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                        userType === 'customer' 
                          ? 'bg-orange-600 text-white shadow' 
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Customer
                    </button>

                    <button
                      type="button"
                      onClick={() => setUserType('vendor')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                        userType === 'vendor' 
                          ? 'bg-orange-600 text-white shadow' 
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                      Vendor
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSignUp} className="space-y-2">
                  {/* Name Fields */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <Label htmlFor="firstName" className="text-[11px] font-medium text-slate-700">First Name</Label>
                      <Input
                        id="firstName"
                        required
                        placeholder="Jane"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="h-9 rounded-lg border-slate-200 text-xs"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <Label htmlFor="lastName" className="text-[11px] font-medium text-slate-700">Last Name</Label>
                      <Input
                        id="lastName"
                        required
                        placeholder="Isa"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="h-9 rounded-lg border-slate-200 text-xs"
                      />
                    </div>
                  </div>

                  {/* Brand Name (If Vendor) */}
                  {userType === 'vendor' && (
                    <div className="space-y-0.5">
                      <Label htmlFor="brandName" className="text-[11px] font-medium text-slate-700">Brand Name</Label>
                      <Input
                        id="brandName"
                        required
                        placeholder="e.g., Nairobi Style Hub"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="h-9 rounded-lg border-slate-200 text-xs"
                      />
                    </div>
                  )}

                  {/* Phone with Country Code & County */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <Label htmlFor="phoneNumber" className="text-[11px] font-medium text-slate-700">Phone Number</Label>
                      <div className="flex rounded-lg border border-slate-200 focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500/20 overflow-hidden bg-white h-9">
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="bg-slate-50 border-r border-slate-200 text-[11px] font-semibold px-1.5 text-slate-700 focus:outline-none cursor-pointer"
                        >
                          <option value="+254">🇰🇪 +254</option>
                          <option value="+256">🇺🇬 +256</option>
                          <option value="+255">🇹ℤ +255</option>
                          <option value="+250">🇷🇼 +250</option>
                          <option value="+1">🇺🇸 +1</option>
                          <option value="+44">🇬🇧 +44</option>
                        </select>
                        <Input
                          id="phoneNumber"
                          type="tel"
                          placeholder="712345678"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                          className="h-full border-none focus-visible:ring-0 text-xs rounded-none px-2 flex-1 shadow-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <LocationSelect 
                        onLocationChange={(selectedCounty) => setCounty(selectedCounty)} 
                      />
                    </div>
                  </div>

                  {/* Password & Confirm Password */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="signup-password" className="text-[11px] font-medium text-slate-700">Password</Label>
                        {password && (
                          <span className={`text-[10px] font-bold ${getPasswordStrengthInfo(password)?.color}`}>
                            {getPasswordStrengthInfo(password)?.label}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          id="signup-password"
                          type={showPassword ? "text" : "password"}
                          required
                          placeholder="8+ characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-9 pr-8 rounded-lg border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      {password && (
                        <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div className={`h-full ${getPasswordStrengthInfo(password)?.bg} transition-all duration-300 ${getPasswordStrengthInfo(password)?.width}`} />
                        </div>
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="confirmPassword" className="text-[11px] font-medium text-slate-700">Confirm Password</Label>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          required
                          placeholder="Re-enter"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="h-9 pr-8 rounded-lg border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-9 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs shadow-md shadow-orange-600/25 transition-all flex items-center justify-center gap-2 mt-2"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating Account...
                      </>
                    ) : (
                      "Create Account & Continue"
                    )}
                  </Button>
                </form>

                {/* Already have an account link */}
                <div className="mt-2 text-center text-[11px] text-slate-500">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setStep('signin')}
                    className="font-semibold text-orange-600 hover:text-orange-700 hover:underline"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: FORGOT PASSWORD */}
            {step === 'forgot' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="mb-4">
                  <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Reset Password</h1>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Enter your email to receive password reset instructions.
                  </p>
                </div>

                <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <Label htmlFor="forgot-email" className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Email address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        id="forgot-email"
                        type="email"
                        required
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-10 h-11 rounded-xl border-slate-200 text-slate-900 text-sm"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm shadow-md shadow-orange-600/25"
                  >
                    {isLoading ? "Sending Reset Link..." : "Send Reset Link"}
                  </Button>
                </form>
              </div>
            )}

            {/* STEP 4: VERIFICATION SENT */}
            {step === 'verify_sent' && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 text-center py-4">
                <div className="w-14 h-14 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h1 className="text-xl font-bold text-slate-900 mb-1">Check Your Inbox</h1>
                <p className="text-slate-600 text-xs max-w-sm mx-auto mb-5">
                  We've sent a verification link to <span className="font-semibold text-slate-900">{email}</span>. Click the link to complete setup.
                </p>
                <Button
                  onClick={() => navigate('/verify', { state: { email } })}
                  className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-10 px-5 font-semibold text-xs"
                >
                  Go to Verification Page
                </Button>
              </div>
            )}
          </div>

          {/* Footer Terms & Legal Notice — Always Visible Without Scrolling */}
          <div className="mt-2 pt-2 border-t border-slate-100 text-center text-[11px] text-slate-400">
            By continuing, you agree to MyPlug's{" "}
            <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-orange-600 font-medium hover:underline">
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-orange-600 font-medium hover:underline">
              Privacy Policy
            </Link>.
          </div>

        </div>

        {/* ================= RIGHT SIDE: CLEAN WHITE BACKGROUND WITH VIBRANT ORANGE SHADOW ================= */}
        <div className="lg:col-span-6 xl:col-span-6 bg-white border-l border-slate-100 p-4 sm:p-6 lg:p-8 flex items-center justify-center relative overflow-hidden">
          
          {/* Soft Orange Glow Behind Video */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-orange-500/20 rounded-full blur-3xl pointer-events-none" />

          {/* Video Frame with Orange Border & Orange Shadow */}
          <div className="w-full max-w-lg rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(249,115,22,0.35)] border-2 border-orange-500/80 ring-8 ring-orange-500/10 relative bg-orange-500 transition-shadow duration-300 hover:shadow-[0_25px_60px_rgba(249,115,22,0.45)]">
            <video
              ref={videoRef}
              autoPlay
              loop
              muted
              playsInline
              className="w-full aspect-[4/3] sm:aspect-video object-cover rounded-xl relative z-10"
              poster="/auth-video-placeholder.png"
            >
              <source src="/yes_proceed.mp4" type="video/mp4" />
              <img 
                src="/auth-video-placeholder.png" 
                alt="MyPlug - Shop Through Chat" 
                className="w-full aspect-[4/3] sm:aspect-video object-cover rounded-xl"
              />
            </video>
          </div>

        </div>

      </div>
    </div>
  );
}
