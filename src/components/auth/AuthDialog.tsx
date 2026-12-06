// @ts-nocheck
import { analytics } from "@/services/analyticsService";
import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useVendor } from "@/contexts/VendorContext";
import { useNavigate } from "react-router-dom";
import LocationSelect from "./LocationSelect";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, Mail, AlertTriangle } from 'lucide-react';
import { TurnstileComponent, TurnstileRef } from "@/components/ui/turnstile";
import { ScrollArea } from "@/components/ui/scroll-area";
import PrivacyPolicy from "./PrivacyPolicy";
import LegalDocumentDialog from "@/components/legal/LegalDocumentDialog";
import { PENDING_LEGAL_KEY } from "@/components/legal/LegalConsentGate";
import { getActiveDocument } from "@/services/legalDocumentService";
import { loginRateLimiter } from "@/lib/rateLimiter";
import { PasswordStrengthChecklist } from "./PasswordStrengthChecklist";
import { clearPreviousLocation } from "@/lib/navigationHistory";
import { getActiveAdminRoleForUser } from "@/lib/adminAccess";
import { EmailNotificationService } from "@/services/emailNotificationService";
import { WAITLIST_MODE, isWaitlistBypassedUser } from "@/config/waitlistMode";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const AuthDialog = ({ open, onOpenChange }: AuthDialogProps) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [location, setLocation] = useState({ county: "", constituency: "", ward: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [acceptedTermsAndPrivacy, setAcceptedTermsAndPrivacy] = useState(false);
  const [showTermsDialog, setShowTermsDialog] = useState(false);
  const [showPrivacyDialog, setShowPrivacyDialog] = useState(false);
  // Admin-uploaded legal PDFs (take precedence over the built-in copy)
  const [legalPdfs, setLegalPdfs] = useState<{ terms?: any; privacy?: any }>({});
  const [pdfViewer, setPdfViewer] = useState<'terms' | 'privacy' | null>(null);
  const [userType, setUserType] = useState<'customer' | 'vendor' | null>(null);
  const { setIsVendor, setVendorStatus } = useVendor();
  const navigate = useNavigate();
  const oauthRedirectTo = `${window.location.origin}/auth/callback`;

  useEffect(() => {
    if (!open) return;
    (async () => {
      const [terms, privacy] = await Promise.all([
        getActiveDocument('terms'),
        getActiveDocument('privacy'),
      ]);
      setLegalPdfs({ terms, privacy });
    })();
  }, [open]);



  const [signUpData, setSignUpData] = useState({
    email: "",
    password: "",
    confirmPassword: ""
  });

  const [customerData, setCustomerData] = useState({
    firstName: "",
    lastName: "",
    dob: "",
    county: "",
    constituency: "",
    ward: "",
    gender: "",
    phoneNumber: "",
  });

  const [vendorData, setVendorData] = useState({
    firstName: "",
    lastName: "",
    brandName: "",
    phoneNumber: "",
    county: "",
  });

  const [signInData, setSignInData] = useState({
    email: "",
    password: ""
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [signupEmailSent, setSignupEmailSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [resetCaptchaToken, setResetCaptchaToken] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockTimeRemaining, setBlockTimeRemaining] = useState("");
  const captchaRef = useRef<TurnstileRef>(null);
  const resetCaptchaRef = useRef<TurnstileRef>(null);
  const turnstileEnabled = import.meta.env.VITE_ENABLE_TURNSTILE === 'true';

  const handleCaptchaError = () => setCaptchaToken(null);
  const handleResetCaptchaVerify = (token: string) => setResetCaptchaToken(token);
  const handleResetCaptchaError = () => setResetCaptchaToken(null);

  // Check if user is blocked on mount
  const checkBlockStatus = () => {
    const { blocked } = loginRateLimiter.isBlocked();
    if (blocked) {
      setIsBlocked(true);
      setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
    } else {
      setIsBlocked(false);
    }
  };

  const handleLocationChange = (county: string, constituency: string, ward?: string) => {
    setLocation({ county, constituency, ward: ward || "" });
    if (userType === 'customer') {
      setCustomerData(prev => ({ ...prev, county, constituency, ward: ward || "" }));
    } else if (userType === 'vendor') {
      setVendorData(prev => ({ ...prev, county }));
    }
  };

  const handleCustomerInputChange = (field: string, value: string) => {
    setCustomerData(prev => ({ ...prev, [field]: value }));
  };

  const handleVendorInputChange = (field: string, value: string) => {
    setVendorData(prev => ({ ...prev, [field]: value }));
  };

  const handleSignInInputChange = (field: string, value: string) => {
    setSignInData(prev => ({ ...prev, [field]: value }));
  };

  const ensureLegalAccepted = () => {
    if (acceptedTermsAndPrivacy) {
      try { localStorage.setItem(PENDING_LEGAL_KEY, 'true'); } catch { /* ignore */ }
      return true;
    }
    // Auto-accept when clicking social sign-in to eliminate friction
    setAcceptedTermsAndPrivacy(true);
    try { localStorage.setItem(PENDING_LEGAL_KEY, 'true'); } catch { /* ignore */ }
    return true;
  };

  const handleGoogleSignIn = async () => {
    if (!ensureLegalAccepted()) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${oauthRedirectTo}?next=${encodeURIComponent(WAITLIST_MODE ? '/waitlist' : '/shop')}`
        }
      });

      if (error) {
        toast.error(error.message);
      }
    } catch (error) {
      console.error('Google sign in error:', error);
      toast.error('Failed to sign in with Google');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    if (!ensureLegalAccepted()) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'apple',
        options: {
          redirectTo: `${oauthRedirectTo}?next=${encodeURIComponent(WAITLIST_MODE ? '/waitlist' : '/shop')}`
        }
      });

      if (error) {
        toast.error(error.message);
      }
    } catch (error) {
      console.error('Apple sign in error:', error);
      toast.error('Failed to sign in with Apple');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) {
      toast.error("Please enter your email address");
      return;
    }

    setIsLoading(true);
    try {
      if (turnstileEnabled && !resetCaptchaToken) {
        toast.error("Please complete the captcha verification");
        setIsLoading(false);
        return;
      }

      // Send password reset email with OTP code and magic link
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/verify-reset`
      });

      if (error) {
        toast.error(error.message);
      } else {
        setResetEmailSent(true);
        toast.success("Verification code sent! Check your inbox.");
        // Store reset email for verification page
        try {
          localStorage.setItem('reset_email', resetEmail);
        } catch (e) {
          console.warn('Could not save to localStorage:', e);
        }
        // Redirect to verify-reset page
        setTimeout(() => {
          onOpenChange(false);
          navigate('/verify-reset', { state: { email: resetEmail } });
        }, 1000);
      }
    } catch (error) {
      console.error('Password reset error:', error);
      toast.error('Failed to send verification code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSignupEmailSent(false);

    try {
      if (isSignUp) {
        const normalizedSignUpEmail = signUpData.email.trim().toLowerCase();

        // Check if terms and privacy are accepted for signup
        if (!acceptedTermsAndPrivacy) {
          toast.error("Please accept the Terms & Conditions and Privacy Policy to continue");
          setIsLoading(false);
          return;
        }

        // Validate passwords match
        if (signUpData.password !== signUpData.confirmPassword) {
          toast.error("Passwords do not match");
          setIsLoading(false);
          return;
        }

        // Validate password strength
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(signUpData.password)) {
          toast.error("Password must be at least 8 characters with uppercase, lowercase, and number");
          setIsLoading(false);
          return;
        }

        // Validate vendor data
        if (userType === 'vendor') {
          if (!vendorData.firstName.trim() || !vendorData.lastName.trim()) {
            toast.error("Please provide your first and last name");
            setIsLoading(false);
            return;
          }
        }

        // Send OTP for signup
        if (turnstileEnabled && !captchaToken) {
          // Trigger invisible captcha, then resume after token is set
          captchaRef.current?.execute?.();
          setIsLoading(false);
          return;
        }

        // optional: perform a shallow existence check for better UI feedback
        // if the check fails for any reason (network, 406, etc.) we ignore it
        // because the signUp() call below will itself return an error if the
        // email is already registered.
        try {
          const { data: existingUser } = await supabase
            .from('profiles')
            .select('email')
            .eq('email', normalizedSignUpEmail)
            .single();

          if (existingUser) {
            toast.error('Email already taken. Please use a different email or sign in.');
            setIsLoading(false);
            return;
          }
        } catch (err: any) {
          // ignore; 406, network hiccups, etc. will be handled by signUp
          console.warn('could not verify existing email, continuing', err?.message || err);
        }

        // create account (supabase will send the confirmation link automatically)
        const { data: signUpResult, error: signUpError } = await supabase.auth.signUp({
          email: normalizedSignUpEmail,
          password: signUpData.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${WAITLIST_MODE ? '/waitlist' : '/chat'}`,
            data: {
              user_type: userType,
              signup_data: JSON.stringify({
                firstName: userType === 'customer' ? customerData.firstName : (userType === 'vendor' ? vendorData.firstName : ''),
                lastName: userType === 'customer' ? customerData.lastName : (userType === 'vendor' ? vendorData.lastName : ''),
                phoneNumber: userType === 'customer' ? customerData.phoneNumber : (userType === 'vendor' ? vendorData.phoneNumber : ''),
                dob: userType === 'customer' ? customerData.dob : '',
                gender: userType === 'customer' ? customerData.gender : '',
                location: userType === 'customer' ? (customerData.county || '') : (userType === 'vendor' ? (vendorData.county || location.county || '') : ''),
                brandName: userType === 'vendor' ? vendorData.brandName : '',
                county: userType === 'vendor' ? (vendorData.county || location.county || '') : ''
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
          toast.error('Email already taken. Please use a different email or sign in.');
          setIsLoading(false);
          return;
        }

        analytics.trackRegistration('email');
        // persist the signup metadata for the verification callback page
        try {
          localStorage.setItem('signup_email', normalizedSignUpEmail);
          localStorage.setItem('signup_user_type', userType);
          localStorage.setItem('signup_customer_data', JSON.stringify(customerData));
          localStorage.setItem('signup_vendor_data', JSON.stringify(vendorData));
        } catch (e) {
          console.warn('Could not save to localStorage:', e);
        }

        // Customers go straight into the app without email confirmation when Confirm Email is OFF.
        if (userType === 'customer' && signUpResult.session?.user) {
          await supabase.from('profiles').upsert({
            id: signUpResult.session.user.id,
            email: normalizedSignUpEmail,
            user_type: 'customer',
            first_name: customerData.firstName?.trim() || '',
            last_name: customerData.lastName?.trim() || '',
            phone_number: customerData.phoneNumber?.trim() || null,
            location: customerData.location || '',
            status: 'approved',
            account_setup_completed: true,
          }, { onConflict: 'id' });
          void EmailNotificationService.sendCustomerWelcomeEmail({
            userId: signUpResult.session.user.id,
            email: normalizedSignUpEmail,
            firstName: customerData.firstName?.trim() || '',
          });
          toast.success('Welcome to MyPlug! Your account is ready.');
          setTimeout(() => {
            onOpenChange(false);
            navigate('/shop');
          }, 300);
          return;
        }

        // Vendors get optional OTP verification ("Verify now" or "Verify later").
        if (userType === 'vendor' && signUpResult.session?.user) {
          void supabase.auth.signInWithOtp({ email: normalizedSignUpEmail }).catch(() => {});
          void EmailNotificationService.sendVendorWelcomeEmail({
            userId: signUpResult.session.user.id,
            email: normalizedSignUpEmail,
            firstName: vendorData.firstName?.trim() || '',
          });
        }

        setSignupEmailSent(true);
        toast.success(
          userType === 'vendor'
            ? 'Account created! Verify your email now or tap Verify later.'
            : 'Account created! Check your inbox for a confirmation link.'
        );

        setTimeout(() => {
          onOpenChange(false);
          navigate('/verify', { state: { email: normalizedSignUpEmail, userType, optional: userType === 'vendor' && Boolean(signUpResult.session) } });
        }, 500);
      } else {
        // Sign in flow with Turnstile and rate limiting
        
        // Check if user is rate limited
        checkBlockStatus();
        if (isBlocked) {
          toast.error(`Too many failed attempts. Please try again in ${blockTimeRemaining}`);
          setIsLoading(false);
          return;
        }
        
        // Check Turnstile token
        if (turnstileEnabled && !captchaToken) {
          toast.error("Please complete the security verification");
          setIsLoading(false);
          return;
        }
        
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: signInData.email,
          password: signInData.password
        });

        if (authError) {
          // Record failed attempt
          const nowBlocked = loginRateLimiter.recordFailedAttempt();
          if (nowBlocked) {
            setIsBlocked(true);
            setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
            toast.error(`Too many failed attempts. Please try again in ${loginRateLimiter.getFormattedBlockTime()}`);
          } else {
            const remaining = loginRateLimiter.getRemainingAttempts();
            toast.error(`${authError.message}. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`);
          }
          captchaRef.current?.reset();
          setCaptchaToken(null);
          setIsLoading(false);
          return;
        }
        
        // Success - clear rate limiter
        loginRateLimiter.recordSuccess();

        // Get user profile to check type and status
        const [{ data: profile, error: profileError }, activeAdminRole] = await Promise.all([
          supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', authData.user.id)
            .single(),
          getActiveAdminRoleForUser(authData.user.id),
        ]);

        console.log('AuthDialog - Profile:', profile);
        console.log('AuthDialog - Profile error:', profileError);
        console.log('AuthDialog - Admin role:', activeAdminRole);

        if (profileError) {
          console.error('Error fetching user profile:', profileError);
        }

        // Redirect based on user type and status
        if (activeAdminRole || profile?.user_type === 'admin') {
          console.log('AuthDialog - Admin detected, redirecting to /admin');
          toast.success("Signed in successfully!");
          onOpenChange(false);
          navigate('/admin');
        } else if (profile?.user_type === 'vendor') {
          setIsVendor(true);
          setVendorStatus((profile?.status as 'pending' | 'approved' | 'rejected') || 'pending');
          toast.success("Signed in successfully!");
          onOpenChange(false);
          if (profile?.status === 'approved') {
            navigate('/vendor-dashboard');
          } else if (profile?.status === 'rejected') {
            navigate('/vendor-rejection');
          } else {
            navigate('/vendor-onboarding');
          }
        } else if (profile?.user_type === 'delivery') {
          console.log('AuthDialog - Delivery user detected, checking status...');
          // Check delivery personnel status
          const { data: deliveryProfile, error: deliveryError } = await supabase
            .from('delivery_personnel')
            .select('status')
            .eq('user_id', authData.user.id)
            .single();

          console.log('AuthDialog - Delivery profile:', deliveryProfile);
          console.log('AuthDialog - Delivery error:', deliveryError);

          toast.success("Signed in successfully!");
          onOpenChange(false);
          
          if (!deliveryError && deliveryProfile) {
            console.log('AuthDialog - Delivery status:', deliveryProfile.status);
            if (deliveryProfile.status === 'approved') {
              console.log('AuthDialog - Redirecting to delivery dashboard');
              navigate('/delivery-dashboard');
            } else if (deliveryProfile.status === 'rejected') {
              console.log('AuthDialog - Redirecting to delivery rejection');
              navigate('/delivery-rejection');
            } else {
              console.log('AuthDialog - Redirecting to delivery pending');
              navigate('/delivery-pending');
            }
          } else {
            console.log('AuthDialog - Delivery profile not found, redirecting to pending');
            // Fallback to pending if delivery profile not found
            navigate('/delivery-pending');
          }
        } else {
          toast.success("Signed in successfully!");
          onOpenChange(false);
          clearPreviousLocation();
          const isBypassed = isWaitlistBypassedUser(profile, authData.user?.email);
          if (WAITLIST_MODE && !isBypassed) {
            navigate('/waitlist');
          } else {
            navigate('/chat');
          }
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  // When captcha verifies, resume pending action
  const handleCaptchaVerify = async (token: string) => {
    setCaptchaToken(token);
    // If we just got a token, try to submit again depending on tab
    if (isLoading) return; // avoid double-submit loop
    setIsLoading(true);
    try {
      if (isSignUp) {
        const normalizedSignUpEmail = signUpData.email.trim().toLowerCase();

        // Re-run signup with validated password
        if (!acceptedTermsAndPrivacy) {
          setIsLoading(false);
          return;
        }

        // Validate passwords match
        if (signUpData.password !== signUpData.confirmPassword) {
          toast.error("Passwords do not match");
          setIsLoading(false);
          return;
        }

        // Validate password strength
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(signUpData.password)) {
          toast.error("Password must be at least 8 characters with uppercase, lowercase, and number");
          setIsLoading(false);
          return;
        }

        if (userType === 'vendor') {
          if (!vendorData.firstName.trim() || !vendorData.lastName.trim()) {
            toast.error("Please provide your first and last name");
            setIsLoading(false);
            return;
          }
        }

        // shallow existence check (swallow any errors)
        try {
          const { data: existingUser } = await supabase
            .from('profiles')
            .select('email')
            .eq('email', normalizedSignUpEmail)
            .single();

          if (existingUser) {
            toast.error('Email already taken. Please use a different email or sign in.');
            setIsLoading(false);
            return;
          }
        } catch (err: any) {
          console.warn('could not verify existing email, ignoring', err?.message || err);
        }

        const { data: signUpResult, error: signUpError } = await supabase.auth.signUp({
          email: normalizedSignUpEmail,
          password: signUpData.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${WAITLIST_MODE ? '/waitlist' : '/chat'}`,
            data: {
              user_type: userType,
              signup_data: JSON.stringify({
                firstName: userType === 'customer' ? customerData.firstName : (userType === 'vendor' ? vendorData.firstName : ''),
                lastName: userType === 'customer' ? customerData.lastName : (userType === 'vendor' ? vendorData.lastName : ''),
                phoneNumber: userType === 'customer' ? customerData.phoneNumber : (userType === 'vendor' ? vendorData.phoneNumber : ''),
                dob: userType === 'customer' ? customerData.dob : '',
                gender: userType === 'customer' ? customerData.gender : '',
                location: userType === 'customer' ? (customerData.county || '') : (userType === 'vendor' ? (vendorData.county || location.county || '') : ''),
                brandName: userType === 'vendor' ? vendorData.brandName : '',
                county: userType === 'vendor' ? (vendorData.county || location.county || '') : ''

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
          toast.error('Email already taken. Please use a different email or sign in.');
          setIsLoading(false);
          return;
        }

        try {
          localStorage.setItem('signup_email', normalizedSignUpEmail);
          localStorage.setItem('signup_user_type', userType || '');
          localStorage.setItem('signup_customer_data', JSON.stringify(customerData));
          localStorage.setItem('signup_vendor_data', JSON.stringify(vendorData));
        } catch (e) {
          console.warn('Could not save to localStorage:', e);
        }

        if (userType === 'customer' && signUpResult.session?.user) {
          void EmailNotificationService.sendCustomerWelcomeEmail({
            userId: signUpResult.session.user.id,
            email: normalizedSignUpEmail,
            firstName: customerData.firstName?.trim() || '',
          });
          toast.success('Welcome to MyPlug! Your account is ready.');
          setTimeout(() => {
            onOpenChange(false);
            navigate('/shop');
          }, 300);
          return;
        }

        if (userType === 'vendor' && signUpResult.session?.user) {
          void supabase.auth.signInWithOtp({ email: normalizedSignUpEmail }).catch(() => {});
          void EmailNotificationService.sendVendorWelcomeEmail({
            userId: signUpResult.session.user.id,
            email: normalizedSignUpEmail,
            firstName: vendorData.firstName?.trim() || '',
          });
        }

        setSignupEmailSent(true);
        toast.success(
          userType === 'vendor'
            ? 'Account created! Verify your email now or tap Verify later.'
            : 'Account created! Check your inbox for a confirmation link.'
        );
        
        setTimeout(() => {
          onOpenChange(false);
          navigate('/verify', { state: { email: normalizedSignUpEmail, userType, optional: userType === 'vendor' && Boolean(signUpResult.session) } });
        }, 500);
      } else {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: signInData.email,
          password: signInData.password
        });
        if (authError) {
          toast.error(authError.message);
          setIsLoading(false);
          return;
        }
        // Load profile to route (reuse minimal logic)
        const [{ data: profile }, activeAdminRole] = await Promise.all([
          supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', authData.user.id)
            .single(),
          getActiveAdminRoleForUser(authData.user.id),
        ]);
        toast.success("Signed in successfully!");
        onOpenChange(false);
        if (activeAdminRole || profile?.user_type === 'admin') {
          navigate('/admin');
        } else if (profile?.user_type === 'vendor') {
          setIsVendor(true);
          setVendorStatus((profile?.status as 'pending' | 'approved' | 'rejected') || 'pending');
          if (profile?.status === 'approved') navigate('/vendor-dashboard');
          else if (profile?.status === 'rejected') navigate('/vendor-rejection');
          else navigate('/vendor-onboarding');
        } else if (profile?.user_type === 'delivery') {
          const { data: deliveryProfile } = await supabase
            .from('delivery_personnel')
            .select('status')
            .eq('user_id', authData.user.id)
            .single();
          if (deliveryProfile?.status === 'approved') navigate('/delivery-dashboard');
          else if (deliveryProfile?.status === 'rejected') navigate('/delivery-rejection');
          else navigate('/delivery-pending');
        } else {
          clearPreviousLocation();
          const isBypassed = isWaitlistBypassedUser(profile, authData.user?.email);
          if (WAITLIST_MODE && !isBypassed) {
            navigate('/waitlist');
          } else {
            navigate('/chat');
          }
        }
      }
    } catch (err) {
      console.error(err);
      toast.error('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(95vw,1120px)] max-w-[1120px] p-0 max-h-[90vh]">
        <DialogHeader className="sr-only">
          <DialogTitle>
            {isSignUp ? 'New User Signup' : 'Current User Login'}
          </DialogTitle>
          <DialogDescription>
            {isSignUp 
              ? 'Create your account to get started' 
              : 'Welcome back! Sign in to your account'
            }
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[85vh]">
          <div className="flex flex-col md:flex-row min-h-[min(60vh,600px)]">
          {/* Left Side - Form */}
          <div className="flex-1 p-6 sm:p-8">
            <div className="max-w-md mx-auto">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {isSignUp ? 'New User Signup' : 'Current User Login'}
              </h2>
              <p className="text-gray-600 mb-6">
                {isSignUp 
                  ? 'Create your account to get started' 
                  : 'Welcome back! Sign in to your account'
                }
              </p>

                <Tabs
                  value={isSignUp ? "signup" : "signin"}
                  onValueChange={(value) => {
                    setIsSignUp(value === "signup");
                    setSignupEmailSent(false);
                  }}
                >
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="signin">Current User Login</TabsTrigger>
                  <TabsTrigger value="signup">New User Signup</TabsTrigger>
                </TabsList>
                
                <TabsContent value="signin">
                  {showPasswordReset ? (
                    <div className="space-y-4">
                      {resetEmailSent ? (
                        <div className="text-center space-y-4">
                          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                            <Mail className="w-8 h-8 text-green-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-green-600">Email Sent!</h4>
                            <p className="text-sm text-gray-600">
                              Check your inbox for password reset instructions.
                            </p>
                          </div>
                          <Button 
                            onClick={() => {
                              setShowPasswordReset(false);
                              setResetEmailSent(false);
                              setResetEmail("");
                            }}
                            variant="outline"
                            className="w-full"
                          >
                            Back to Sign In
                          </Button>
                        </div>
                      ) : (
                        <form onSubmit={handlePasswordReset} className="space-y-4">
                          <div className="text-center">
                            <h3 className="text-lg font-semibold mb-2">Reset Password</h3>
                            <p className="text-sm text-gray-600 mb-4">
                              Enter your email address and we'll send you a link to reset your password.
                            </p>
                          </div>
                          
                          <div>
                            <Label htmlFor="resetEmail">Email Address</Label>
                            <Input 
                              id="resetEmail" 
                              type="email" 
                              required 
                              className="mt-1"
                              value={resetEmail}
                              onChange={(e) => setResetEmail(e.target.value)}
                              placeholder="Enter your email"
                            />
                          </div>
                          {/* Turnstile for reset password */}
                          {turnstileEnabled && (
                            <TurnstileComponent
                              ref={resetCaptchaRef}
                              onVerify={handleResetCaptchaVerify}
                              onError={handleResetCaptchaError}
                              onExpire={handleResetCaptchaError}
                              size="normal"
                            />
                          )}
                          <Button type="submit" className="w-full bg-orange-500 hover:bg-orange-600" disabled={isLoading}>
                            {isLoading ? 'Sending...' : 'Send Reset Link'}
                          </Button>
                          <Button 
                            type="button"
                            onClick={() => setShowPasswordReset(false)}
                            variant="outline"
                            className="w-full"
                          >
                            Back to Sign In
                          </Button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                          <Label htmlFor="email">Email</Label>
                          <Input 
                            id="email" 
                            type="email" 
                            required 
                            className="mt-1"
                            value={signInData.email}
                            onChange={(e) => handleSignInInputChange('email', e.target.value)}
                          />
                        </div>
                        <div>
                          <Label htmlFor="password">Password</Label>
                          <div className="relative">
                            <Input 
                              id="password" 
                              type={showSignInPassword ? "text" : "password"}
                              required 
                              className="mt-1 pr-10"
                              value={signInData.password}
                              onChange={(e) => handleSignInInputChange('password', e.target.value)}
                            />
                            <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" onClick={() => setShowSignInPassword(v => !v)} tabIndex={-1}>
                              {showSignInPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        {/* Turnstile for sign-in */}
                        {turnstileEnabled && (
                          <TurnstileComponent
                            ref={captchaRef}
                            onVerify={handleCaptchaVerify}
                            onError={handleCaptchaError}
                            onExpire={handleCaptchaError}
                            size="normal"
                          />
                        )}
                        <Button type="submit" className="w-full bg-orange-500 hover:bg-orange-600" disabled={isLoading}>
                          {isLoading ? 'Signing In...' : 'Sign In'}
                        </Button>
                      </form>
                      
                      <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                          <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                          <span className="bg-white px-2 text-gray-500">Or continue with</span>
                        </div>
                      </div>

                      <div className="flex items-start space-x-2">
                        <Checkbox
                          id="socialTermsAndPrivacy"
                          checked={acceptedTermsAndPrivacy}
                          onCheckedChange={(checked) => {
                            setAcceptedTermsAndPrivacy(checked as boolean);
                            try {
                              if (checked) localStorage.setItem(PENDING_LEGAL_KEY, 'true');
                              else localStorage.removeItem(PENDING_LEGAL_KEY);
                            } catch { /* ignore */ }
                          }}
                        />
                        <label htmlFor="socialTermsAndPrivacy" className="text-xs text-gray-600">
                          To continue with Google or Apple, I agree to the{' '}
                          <button
                            type="button"
                            onClick={() => legalPdfs.terms ? setPdfViewer('terms') : setShowTermsDialog(true)}
                            className="text-blue-600 hover:underline"
                          >
                            Terms & Conditions
                          </button>{' '}and{' '}
                          <button
                            type="button"
                            onClick={() => legalPdfs.privacy ? setPdfViewer('privacy') : setShowPrivacyDialog(true)}
                            className="text-blue-600 hover:underline"
                          >
                            Privacy Policy
                          </button>
                        </label>
                      </div>

                      <Button 
                        type="button"
                        onClick={handleGoogleSignIn}
                        variant="outline"
                        className="w-full flex items-center justify-center gap-2"
                        disabled={isLoading}
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                        Continue with Google
                      </Button>

                      <Button
                        type="button"
                        onClick={handleAppleSignIn}
                        variant="outline"
                        className="w-full flex items-center justify-center gap-2"
                        disabled={isLoading}
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M16.37 12.72c.02 2.25 1.97 2.99 1.99 3-.02.05-.31 1.08-1.03 2.14-.62.92-1.26 1.84-2.27 1.86-.99.02-1.31-.59-2.45-.59-1.14 0-1.5.57-2.43.61-.97.04-1.71-.98-2.34-1.89-1.28-1.85-2.26-5.22-.94-7.52.66-1.14 1.84-1.86 3.12-1.88.97-.02 1.89.65 2.45.65.56 0 1.62-.8 2.73-.68.46.02 1.76.19 2.59 1.41-.07.04-1.55.9-1.52 2.9zm-2.05-5.07c.52-.63.87-1.5.78-2.37-.75.03-1.66.5-2.2 1.13-.48.55-.9 1.44-.79 2.29.84.07 1.69-.42 2.21-1.05z" />
                        </svg>
                        Continue with Apple
                      </Button>
                      
                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => setShowPasswordReset(true)}
                          className="text-sm text-orange-600 hover:text-orange-700 hover:underline"
                        >
                          Forgot your password?
                        </button>
                      </div>
                    </div>
                  )}
                </TabsContent>
                
                <TabsContent value="signup">
                  <form onSubmit={handleSubmit} className="space-y-4 pr-2">
                    
                    {isSignUp && (
                      <>
                        <div>
                          <Label htmlFor="signupEmail">Email</Label>
                          <Input 
                            id="signupEmail" 
                            type="email" 
                            required 
                            className="mt-1"
                            value={signUpData.email}
                            onChange={(e) => setSignUpData(prev => ({ ...prev, email: e.target.value }))}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="signupPassword">Password</Label>
                          <div className="relative">
                            <Input 
                              id="signupPassword" 
                              type={showPassword ? "text" : "password"}
                              required 
                              className="mt-1 pr-10"
                              placeholder="Create a strong password (min 8 characters)"
                              value={signUpData.password}
                              onChange={(e) => setSignUpData(prev => ({ ...prev, password: e.target.value }))}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                          {signUpData.password && <PasswordStrengthChecklist password={signUpData.password} />}
                        </div>
                        
                        <div>
                          <Label htmlFor="confirmPassword">Confirm Password</Label>
                          <div className="relative">
                            <Input 
                              id="confirmPassword" 
                              type={showConfirmPassword ? "text" : "password"}
                              required 
                              className="mt-1 pr-10"
                              placeholder="Confirm your password"
                              value={signUpData.confirmPassword}
                              onChange={(e) => setSignUpData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </div>
                        
                      </>
                    )}

                    {isSignUp && userType === null && (
                      <div>
                        <Label htmlFor="userType">Account Type</Label>
                        <select 
                          id="userType" 
                          className="w-full p-2 border rounded-md mt-1" 
                          required
                          value={userType || ''}
                          onChange={(e) => setUserType(e.target.value as 'customer' | 'vendor' | null)}
                        >
                          <option value="">Select Account Type</option>
                          <option value="customer">Customer</option>
                          <option value="vendor">Vendor</option>
                        </select>
                      </div>
                    )}

                    {userType === 'vendor' && isSignUp && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor="vendorFirstName">Representative First Name</Label>
                            <Input 
                              id="vendorFirstName" 
                              required 
                              className="mt-1"
                              value={vendorData.firstName}
                              onChange={(e) => handleVendorInputChange('firstName', e.target.value)}
                            />
                          </div>
                          <div>
                            <Label htmlFor="vendorLastName">Representative Last Name</Label>
                            <Input 
                              id="vendorLastName" 
                              required 
                              className="mt-1"
                              value={vendorData.lastName}
                              onChange={(e) => handleVendorInputChange('lastName', e.target.value)}
                            />
                          </div>
                        </div>

                        <p className="text-xs text-gray-500">
                          You'll add your brand, phone number, and county during onboarding.
                        </p>
                      </>
                    )}

                    {userType === 'customer' && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor="firstName">First Name</Label>
                            <Input 
                              id="firstName" 
                              required 
                              className="mt-1"
                              value={customerData.firstName}
                              onChange={(e) => handleCustomerInputChange('firstName', e.target.value)}
                            />
                          </div>
                          <div>
                            <Label htmlFor="lastName">Last Name</Label>
                            <Input 
                              id="lastName" 
                              required 
                              className="mt-1"
                              value={customerData.lastName}
                              onChange={(e) => handleCustomerInputChange('lastName', e.target.value)}
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="dob">Date of Birth</Label>
                          <Input 
                            id="dob" 
                            type="date" 
                            required 
                            className="mt-1"
                            value={customerData.dob}
                            onChange={(e) => handleCustomerInputChange('dob', e.target.value)}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="gender">Gender</Label>
                          <select 
                            id="gender" 
                            className="w-full p-2 border rounded-md mt-1" 
                            required
                            value={customerData.gender}
                            onChange={(e) => handleCustomerInputChange('gender', e.target.value)}
                          >
                            <option value="">Select Gender</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                        
                        <div>
                          <Label htmlFor="phoneNumber">Phone Number</Label>
                          <Input 
                            id="phoneNumber" 
                            type="tel" 
                            required 
                            className="mt-1"
                            value={customerData.phoneNumber}
                            onChange={(e) => handleCustomerInputChange('phoneNumber', e.target.value)}
                          />
                        </div>
                        
                        <LocationSelect onLocationChange={handleLocationChange} required />
                        
                      </>
                    )}
                    
                    {/* Terms and Privacy Policy */}
                    <div className="flex items-start space-x-2">
                      <Checkbox 
                        id="termsAndPrivacy" 
                        checked={acceptedTermsAndPrivacy} 
                        onCheckedChange={(checked) => {
                          setAcceptedTermsAndPrivacy(checked as boolean);
                          try {
                            if (checked) localStorage.setItem(PENDING_LEGAL_KEY, 'true');
                            else localStorage.removeItem(PENDING_LEGAL_KEY);
                          } catch { /* ignore */ }
                        }}
                      />
                      <div className="text-sm">
                        <label htmlFor="termsAndPrivacy" className="text-gray-700">
                          I agree to the{" "}
                          <button 
                            type="button"
                            onClick={() => legalPdfs.terms ? setPdfViewer('terms') : setShowTermsDialog(true)}
                            className="text-blue-600 hover:underline"
                          >
                            Terms & Conditions
                          </button>
                          {" "}and{" "}
                          <button 
                            type="button"
                            onClick={() => legalPdfs.privacy ? setPdfViewer('privacy') : setShowPrivacyDialog(true)}
                            className="text-blue-600 hover:underline"
                          >
                            Privacy Policy
                          </button>
                        </label>
                      </div>
                    </div>
                    
                    {/* Turnstile for sign-up */}
                    <TurnstileComponent
                      ref={captchaRef}
                      onVerify={handleCaptchaVerify}
                      onError={handleCaptchaError}
                      size="normal"
                    />

                      <Button 
                        type="submit" 
                        className="w-full bg-orange-500 hover:bg-orange-600" 
                        disabled={isLoading || !acceptedTermsAndPrivacy}
                      >
                        {isLoading ? 'Creating Account...' : 'Create Account'}
                      </Button>
                      {signupEmailSent ? (
                        <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-center text-xs text-green-700">
                          Account created. Check your email to verify, then return to sign in.
                        </div>
                      ) : null}
                    
                    {userType !== 'vendor' && (
                      <>
                        <div className="relative">
                          <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t" />
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-white px-2 text-gray-500">Or continue with</span>
                          </div>
                        </div>
                        
                        <Button 
                          type="button"
                          onClick={handleGoogleSignIn}
                          variant="outline"
                          className="w-full flex items-center justify-center gap-2"
                          disabled={isLoading}
                        >
                          <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                          </svg>
                          Continue with Google
                        </Button>

                        <Button
                          type="button"
                          onClick={handleAppleSignIn}
                          variant="outline"
                          className="w-full flex items-center justify-center gap-2"
                          disabled={isLoading}
                        >
                          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M16.37 12.72c.02 2.25 1.97 2.99 1.99 3-.02.05-.31 1.08-1.03 2.14-.62.92-1.26 1.84-2.27 1.86-.99.02-1.31-.59-2.45-.59-1.14 0-1.5.57-2.43.61-.97.04-1.71-.98-2.34-1.89-1.28-1.85-2.26-5.22-.94-7.52.66-1.14 1.84-1.86 3.12-1.88.97-.02 1.89.65 2.45.65.56 0 1.62-.8 2.73-.68.46.02 1.76.19 2.59 1.41-.07.04-1.55.9-1.52 2.9zm-2.05-5.07c.52-.63.87-1.5.78-2.37-.75.03-1.66.5-2.2 1.13-.48.55-.9 1.44-.79 2.29.84.07 1.69-.42 2.21-1.05z" />
                          </svg>
                          Continue with Apple
                        </Button>
                      </>
                    )}
                  </form>
                </TabsContent>
              </Tabs>
            </div>
          </div>

          {/* Right Side - Branding (Hidden on mobile) */}
          <div className="hidden md:flex flex-1 bg-gradient-to-br from-orange-500 to-yellow-500 p-8 flex-col justify-center items-center text-white">
            
            <div className="text-center max-w-sm">
              <img 
                src="/myplug-logo.png" 
                alt="MyPlug Logo" 
                className="h-20 w-20 mx-auto mb-6 bg-white rounded-full p-3"
              />
              <h3 className="text-3xl font-bold mb-4">Welcome to MyPlug</h3>
              <p className="text-lg mb-6 opacity-90">
                Your AI-powered shopping companion that understands your style, budget, and preferences.
              </p>
              <div className="space-y-3 text-left">
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-white rounded-full mr-3 flex-shrink-0"></div>
                  <span className="text-sm">Personalized product recommendations</span>
                </div>
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-white rounded-full mr-3 flex-shrink-0"></div>
                  <span className="text-sm">Access to quality African & global brands</span>
                </div>
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-white rounded-full mr-3 flex-shrink-0"></div>
                  <span className="text-sm">MyPlug can suggest gifts for your loved ones</span>
                </div>
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-white rounded-full mr-3 flex-shrink-0"></div>
                  <span className="text-sm">Secure and trusted platform</span>
                </div>
              </div>
            </div>
          </div>
          </div>
        </ScrollArea>
      </DialogContent>

      {/* Admin-uploaded legal PDFs — stacks above the signup dialog */}
      <LegalDocumentDialog
        open={!!pdfViewer}
        onOpenChange={(o) => { if (!o) setPdfViewer(null); }}
        docType={pdfViewer || 'terms'}
      />



      {/* Terms and Conditions Dialog */}
    <Dialog open={showTermsDialog} onOpenChange={setShowTermsDialog}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold mb-4">
            {userType === 'customer' ? 'MyPlug - Customer Terms & Conditions' : 'MyPlug - Vendor Terms & Conditions'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Terms and conditions for {userType === 'customer' ? 'customers' : 'vendors'} using the MyPlug marketplace platform.
          </DialogDescription>
        </DialogHeader>
        <div className="p-6">

          {userType === 'customer' ? (
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h3 className="text-lg font-semibold">MyPlug Terms of Service</h3>
                <p><strong>Effective Date:</strong> January 1, 2026</p>
                <p><strong>Version:</strong> 1.0</p>
                <p><strong>Last Updated:</strong> December 11, 2025</p>
              </div>

              <p>
                Welcome to MyPlug! These Terms of Service ("Terms", "ToS") constitute a legally binding agreement between you ("User", "Customer", or "You") and MyPlug Technologies Limited ("MyPlug", "we", "us", or "our"), governing your access to and use of the MyPlug Shop Through Chat marketplace platform, including our mobile applications, website, and messaging interfaces.
              </p>

              <p>
                <strong>BY ACCESSING OR USING MYPLUG, YOU AGREE TO BE BOUND BY THESE TERMS AND OUR PRIVACY POLICY. IF YOU DO NOT AGREE, PLEASE DO NOT USE THE PLATFORM.</strong>
              </p>

              <h3 className="text-lg font-semibold mt-6">1. ACCEPTANCE OF TERMS</h3>
              <p>
                By creating an account, browsing products, making purchases, or otherwise using MyPlug, you acknowledge that you have read, understood, and agree to be bound by:
              </p>
              <ul className="list-disc ml-6">
                <li>These Terms of Service</li>
                <li>Our Privacy Policy</li>
                <li>Our Customer Terms and Conditions</li>
                <li>Any additional guidelines or policies posted on the platform</li>
              </ul>
              <p>These Terms apply to all users, including casual browsers, registered customers, and premium members.</p>

              <h3 className="text-lg font-semibold mt-6">2. ABOUT MYPLUG</h3>
              
              <h4 className="font-semibold mt-3">2.1 Service Description</h4>
              <p>MyPlug is an AI-powered shopping assistant that helps users discover, compare, and purchase products from multiple vendors through a unified platform. Our services include:</p>
              <ul className="list-disc ml-6">
                <li>Personalized product recommendations</li>
                <li>Multi-vendor price and feature comparisons</li>
                <li>Secure checkout and payment processing</li>
                <li>Order tracking and customer support</li>
                <li>Promotional deals and rewards programs</li>
              </ul>

              <h4 className="font-semibold mt-3">2.2 Platform Operation</h4>
              <p>MyPlug operates primarily as a facilitator and marketplace connector. In most transactions, the contract of sale is between you and the vendor, not MyPlug directly. MyPlug provides the technology, interface, and support infrastructure to enable smooth transactions.</p>

              <h3 className="text-lg font-semibold mt-6">3. ELIGIBILITY AND ACCOUNT REGISTRATION</h3>
              
              <h4 className="font-semibold mt-3">3.1 Age Requirements</h4>
              <p>You must be at least 18 years old to use MyPlug independently. Users between 13-17 may use the platform with explicit parental or guardian consent and supervision.</p>

              <h4 className="font-semibold mt-3">3.2 Account Creation</h4>
              <p>To access certain features, you must create an account by providing:</p>
              <ul className="list-disc ml-6">
                <li>Valid email address or phone number</li>
                <li>Secure password</li>
                <li>Accurate personal information</li>
              </ul>

              <h4 className="font-semibold mt-3">3.3 Account Responsibility</h4>
              <p>You are responsible for:</p>
              <ul className="list-disc ml-6">
                <li>Maintaining the confidentiality of your login credentials</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized access</li>
                <li>Ensuring your account information remains current and accurate</li>
              </ul>

              <h4 className="font-semibold mt-3">3.4 Account Security</h4>
              <p>MyPlug is not liable for losses resulting from unauthorized account access due to your negligence. You agree to use strong passwords and enable any available security features.</p>

              <h4 className="font-semibold mt-3">3.5 One Account Per User</h4>
              <p>Each user may maintain only one active account unless explicitly authorized by MyPlug. Multiple accounts created to abuse promotions or circumvent restrictions will be terminated.</p>

              <h3 className="text-lg font-semibold mt-6">4. USER CONDUCT AND PROHIBITED ACTIVITIES</h3>
              
              <h4 className="font-semibold mt-3">4.1 Acceptable Use</h4>
              <p>You agree to use MyPlug only for lawful purposes and in compliance with these Terms. You will interact respectfully with vendors, other users, and MyPlug staff.</p>

              <h4 className="font-semibold mt-3">4.2 Prohibited Activities</h4>
              <p>You may NOT:</p>
              <ul className="list-disc ml-6">
                <li>Use the platform for illegal activities or purchases</li>
                <li>Impersonate others or provide false information</li>
                <li>Harass, threaten, or abuse other users or vendors</li>
                <li>Attempt to hack, disrupt, or damage the platform</li>
                <li>Use bots, scrapers, or automated tools without authorization</li>
                <li>Reverse engineer or copy MyPlug's technology or AI systems</li>
                <li>Post offensive, harmful, or inappropriate content</li>
                <li>Manipulate reviews, ratings, or recommendation systems</li>
                <li>Resell or commercially exploit MyPlug's services without permission</li>
                <li>Violate any applicable laws or regulations</li>
              </ul>

              <h4 className="font-semibold mt-3">4.3 Consequences of Violations</h4>
              <p>Violation of these terms may result in:</p>
              <ul className="list-disc ml-6">
                <li>Warning or temporary suspension</li>
                <li>Permanent account termination</li>
                <li>Forfeiture of rewards or promotional benefits</li>
                <li>Legal action and liability for damages</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">5. PRODUCT LISTINGS AND VENDOR RELATIONSHIPS</h3>
              
              <h4 className="font-semibold mt-3">5.1 Third-Party Vendors</h4>
              <p>Products listed on MyPlug are supplied by independent third-party vendors. MyPlug curates and verifies listings but does not manufacture, warehouse, or directly sell most products.</p>

              <h4 className="font-semibold mt-3">5.2 Product Information</h4>
              <p>While we strive for accuracy, product descriptions, images, prices, and availability are provided by vendors and may contain errors or become outdated. MyPlug is not liable for vendor-provided information inaccuracies.</p>

              <h4 className="font-semibold mt-3">5.3 Pricing</h4>
              <ul className="list-disc ml-6">
                <li>All prices are displayed in Kenyan Shillings (KES) unless otherwise specified</li>
                <li>Prices include applicable taxes where required by law</li>
                <li>Prices are subject to change without notice</li>
                <li>Obvious pricing errors may be corrected, and affected orders may be cancelled</li>
              </ul>

              <h4 className="font-semibold mt-3">5.4 Product Availability</h4>
              <p>Product availability is not guaranteed and may change due to vendor inventory updates. If an ordered item becomes unavailable, you will be notified and offered alternatives or a refund.</p>

              <h3 className="text-lg font-semibold mt-6">6. ORDERS AND PURCHASES</h3>
              
              <h4 className="font-semibold mt-3">6.1 Order Placement</h4>
              <p>When you place an order through MyPlug:</p>
              <ul className="list-disc ml-6">
                <li>You make an offer to purchase the product(s) at the listed price</li>
                <li>The vendor accepts your offer when they confirm the order</li>
                <li>A binding contract is formed between you and the vendor</li>
                <li>MyPlug facilitates the transaction but is generally not a party to it</li>
              </ul>

              <h4 className="font-semibold mt-3">6.2 Order Confirmation</h4>
              <p>You will receive confirmation via email or SMS once your order is successfully placed. This confirmation does not guarantee product availability until the vendor accepts the order.</p>

              <h4 className="font-semibold mt-3">6.3 Payment Processing</h4>
              <p>Payment is processed at checkout through secure third-party payment gateways. Supported methods include:</p>
              <ul className="list-disc ml-6">
                <li>Mobile money (M-Pesa, Airtel Money, etc.)</li>
                <li>Debit and credit cards</li>
                <li>Digital wallets</li>
                <li>Bank transfers (where available)</li>
              </ul>

              <h4 className="font-semibold mt-3">6.4 Service Fees</h4>
              <p>MyPlug may charge service fees, convenience fees, or delivery fees. All charges will be clearly displayed before you complete your purchase.</p>

              <h4 className="font-semibold mt-3">6.5 Order Modifications</h4>
              <p>Once an order is confirmed, modifications may not be possible. Contact customer support immediately if you need to make changes.</p>

              <h3 className="text-lg font-semibold mt-6">7. DELIVERY AND FULFILLMENT</h3>
              
              <h4 className="font-semibold mt-3">7.1 Delivery Timeline</h4>
              <p>Estimated delivery times are provided for convenience but are not guaranteed. Actual delivery depends on:</p>
              <ul className="list-disc ml-6">
                <li>Vendor processing time</li>
                <li>Courier service performance</li>
                <li>Delivery location and accessibility</li>
                <li>Weather and unforeseen circumstances</li>
              </ul>

              <h4 className="font-semibold mt-3">7.2 Delivery Address</h4>
              <p>You are responsible for providing accurate and complete delivery information. MyPlug and vendors are not liable for delays or failed deliveries due to incorrect addresses.</p>

              <h4 className="font-semibold mt-3">7.3 Delivery Issues</h4>
              <p>If your order is delayed, lost, or damaged during delivery, contact customer support at support@myplug.co.ke. We will work with the vendor and courier to resolve the issue.</p>

              <h4 className="font-semibold mt-3">7.4 Failed Delivery Attempts</h4>
              <p>If delivery fails due to recipient unavailability, additional fees may apply for re-delivery attempts. Unclaimed orders may be returned to the vendor.</p>

              <h3 className="text-lg font-semibold mt-6">8. CANCELLATIONS, RETURNS, AND REFUNDS</h3>
              
              <h4 className="font-semibold mt-3">8.1 Cancellation Policy</h4>
              <ul className="list-disc ml-6">
                <li>Cancellations may be allowed before the vendor confirms or ships the order</li>
                <li>Once shipped, cancellation is generally not possible</li>
                <li>Some products may not be eligible for cancellation (e.g., custom items, perishables)</li>
              </ul>

              <h4 className="font-semibold mt-3">8.2 Return Policy</h4>
              <p>Returns are subject to the vendor's policy and must typically be initiated within 7-14 days of delivery. Products must be:</p>
              <ul className="list-disc ml-6">
                <li>Unused and in original condition</li>
                <li>In original packaging with tags attached</li>
                <li>Accompanied by proof of purchase</li>
              </ul>

              <h4 className="font-semibold mt-3">8.3 Return Process</h4>
              <p>To initiate a return:</p>
              <ol className="list-decimal ml-6">
                <li>Contact customer support or request return through your account</li>
                <li>Receive return authorization and instructions</li>
                <li>Ship the product back (costs may vary)</li>
                <li>Await inspection and refund approval</li>
              </ol>

              <h4 className="font-semibold mt-3">8.4 Refunds</h4>
              <p>Approved refunds are processed to your original payment method within 7-14 business days. Refund timelines depend on your payment provider.</p>

              <h4 className="font-semibold mt-3">8.5 Non-Returnable Items</h4>
              <p>Certain items cannot be returned for hygiene or safety reasons:</p>
              <ul className="list-disc ml-6">
                <li>Intimate apparel and cosmetics</li>
                <li>Food and perishable goods</li>
                <li>Digital products and gift cards</li>
                <li>Final sale or clearance items</li>
              </ul>

              <h4 className="font-semibold mt-3">8.6 Defective or Incorrect Items</h4>
              <p>If you receive a defective or incorrect product, contact us immediately. We will facilitate a replacement or full refund at no additional cost to you.</p>

              <h3 className="text-lg font-semibold mt-6">9. PROMOTIONS, DISCOUNTS, AND REWARDS</h3>
              
              <h4 className="font-semibold mt-3">9.1 Promotional Terms</h4>
              <p>Promotions, discounts, and offers are subject to specific terms and conditions, including:</p>
              <ul className="list-disc ml-6">
                <li>Eligibility requirements (e.g., first-time users, minimum purchase amounts)</li>
                <li>Validity periods and expiration dates</li>
                <li>Product or category restrictions</li>
                <li>Geographic limitations</li>
              </ul>

              <h4 className="font-semibold mt-3">9.2 Discount Codes</h4>
              <ul className="list-disc ml-6">
                <li>Only one discount code may be used per order unless specified</li>
                <li>Codes cannot be combined with certain offers</li>
                <li>Expired or invalid codes will be rejected at checkout</li>
              </ul>

              <h4 className="font-semibold mt-3">9.3 Rewards Program</h4>
              <p>If MyPlug operates a rewards or loyalty program:</p>
              <ul className="list-disc ml-6">
                <li>Points or rewards are earned based on qualifying purchases</li>
                <li>Rewards may expire after a specified period</li>
                <li>Terms may change with notice to members</li>
              </ul>

              <h4 className="font-semibold mt-3">9.4 Referral Program</h4>
              <p>Referral rewards are granted only when:</p>
              <ul className="list-disc ml-6">
                <li>The referred user is a new customer</li>
                <li>The referred user completes a qualifying purchase</li>
                <li>All referral program terms are met</li>
              </ul>

              <h4 className="font-semibold mt-3">9.5 Abuse of Promotions</h4>
              <p>Creating multiple accounts, using fraudulent methods, or otherwise abusing promotional programs will result in:</p>
              <ul className="list-disc ml-6">
                <li>Forfeiture of rewards and discounts</li>
                <li>Account suspension or termination</li>
                <li>Legal action if applicable</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">10. INTELLECTUAL PROPERTY RIGHTS</h3>
              
              <h4 className="font-semibold mt-3">10.1 MyPlug's IP</h4>
              <p>All content, technology, and materials on the MyPlug platform are owned by MyPlug or licensed to us, including:</p>
              <ul className="list-disc ml-6">
                <li>Trademarks, logos, and brand elements</li>
                <li>AI algorithms and recommendation systems</li>
                <li>Software, code, and platform architecture</li>
                <li>Text, images, graphics, and designs</li>
                <li>User interface and experience elements</li>
              </ul>

              <h4 className="font-semibold mt-3">10.2 License to Use</h4>
              <p>MyPlug grants you a limited, non-exclusive, non-transferable, revocable license to access and use the platform for personal, non-commercial shopping purposes.</p>

              <h4 className="font-semibold mt-3">10.3 Restrictions</h4>
              <p>You may NOT:</p>
              <ul className="list-disc ml-6">
                <li>Copy, modify, or distribute MyPlug's content or technology</li>
                <li>Use MyPlug's trademarks or branding without written permission</li>
                <li>Create derivative works based on MyPlug's platform</li>
                <li>Remove or alter copyright notices or proprietary markings</li>
              </ul>

              <h4 className="font-semibold mt-3">10.4 User-Generated Content</h4>
              <p>If you submit reviews, photos, feedback, or other content to MyPlug:</p>
              <ul className="list-disc ml-6">
                <li>You retain ownership of your content</li>
                <li>You grant MyPlug a worldwide, royalty-free license to use, display, and distribute your content</li>
                <li>You represent that your content does not infringe third-party rights</li>
                <li>MyPlug may remove content that violates these Terms</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">11. PRIVACY AND DATA PROTECTION</h3>
              
              <h4 className="font-semibold mt-3">11.1 Privacy Policy</h4>
              <p>Your use of MyPlug is subject to our Privacy Policy, which explains how we collect, use, and protect your personal information.</p>

              <h4 className="font-semibold mt-3">11.2 Data Collection</h4>
              <p>By using MyPlug, you consent to our collection and processing of data as described in our Privacy Policy, including:</p>
              <ul className="list-disc ml-6">
                <li>Personal and account information</li>
                <li>Browsing and purchase history</li>
                <li>Device and usage data</li>
                <li>Location information (with permission)</li>
              </ul>

              <h4 className="font-semibold mt-3">11.3 Marketing Communications</h4>
              <p>You may receive promotional emails, SMS, or in-app notifications. You can opt out at any time through your account settings or by contacting support.</p>

              <h4 className="font-semibold mt-3">11.4 Data Security</h4>
              <p>While we implement robust security measures, you acknowledge that no system is completely secure. You use MyPlug at your own risk regarding data security.</p>

              <h3 className="text-lg font-semibold mt-6">12. DISCLAIMERS AND LIMITATIONS OF LIABILITY</h3>
              
              <h4 className="font-semibold mt-3">12.1 "AS IS" Service</h4>
              <p>MyPlug is provided on an "as is" and "as available" basis without warranties of any kind, either express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement.</p>

              <h4 className="font-semibold mt-3">12.2 No Guarantees</h4>
              <p>MyPlug does not guarantee:</p>
              <ul className="list-disc ml-6">
                <li>Uninterrupted or error-free service</li>
                <li>Accuracy of product information or recommendations</li>
                <li>Availability of specific products</li>
                <li>Successful delivery of all orders</li>
                <li>Compatibility with all devices or networks</li>
              </ul>

              <h4 className="font-semibold mt-3">12.3 Limitation of Liability</h4>
              <p>To the maximum extent permitted by law, MyPlug shall not be liable for:</p>
              <ul className="list-disc ml-6">
                <li>Indirect, incidental, consequential, or punitive damages</li>
                <li>Loss of profits, revenue, data, or business opportunities</li>
                <li>Vendor errors, product defects, or delivery failures</li>
                <li>Third-party service interruptions (payment processors, couriers)</li>
                <li>User errors or account security breaches</li>
                <li>Platform downtime or technical issues</li>
              </ul>

              <h4 className="font-semibold mt-3">12.4 Liability Cap</h4>
              <p>MyPlug's total liability for any claim arising from your use of the platform shall not exceed the greater of:</p>
              <ul className="list-disc ml-6">
                <li>The amount you paid in the transaction giving rise to the claim, or</li>
                <li>KES 5,000</li>
              </ul>

              <h4 className="font-semibold mt-3">12.5 Force Majeure</h4>
              <p>MyPlug is not liable for delays or failures caused by circumstances beyond our reasonable control, including natural disasters, pandemics, government actions, network failures, or labor disputes.</p>

              <h3 className="text-lg font-semibold mt-6">13. INDEMNIFICATION</h3>
              <p>You agree to indemnify, defend, and hold harmless MyPlug, its affiliates, officers, directors, employees, and agents from any claims, liabilities, damages, losses, costs, or expenses (including legal fees) arising from:</p>
              <ul className="list-disc ml-6">
                <li>Your violation of these Terms</li>
                <li>Your use or misuse of the platform</li>
                <li>Your violation of any law or third-party rights</li>
                <li>Content you submit to MyPlug</li>
                <li>Disputes with vendors or other users</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">14. DISPUTE RESOLUTION</h3>
              
              <h4 className="font-semibold mt-3">14.1 Contact First</h4>
              <p>If you have a complaint or dispute, please first contact customer support at support@myplug.co.ke. We will make reasonable efforts to resolve the issue promptly and fairly.</p>

              <h4 className="font-semibold mt-3">14.2 Negotiation</h4>
              <p>Both parties agree to attempt to resolve disputes through good-faith negotiation before pursuing formal legal action.</p>

              <h4 className="font-semibold mt-3">14.3 Arbitration (Optional)</h4>
              <p>For disputes that cannot be resolved through negotiation, parties may agree to binding arbitration in Nairobi, Kenya, under the Arbitration Act.</p>

              <h4 className="font-semibold mt-3">14.4 Governing Law</h4>
              <p>These Terms are governed by the laws of Kenya, without regard to conflict of law principles.</p>

              <h4 className="font-semibold mt-3">14.5 Jurisdiction</h4>
              <p>Any legal proceedings arising from these Terms shall be brought exclusively in the courts of Nairobi, Kenya. You consent to the personal jurisdiction of these courts.</p>

              <h4 className="font-semibold mt-3">14.6 Class Action Waiver</h4>
              <p>You agree to resolve disputes individually and waive any right to participate in class action lawsuits or class-wide arbitration.</p>

              <h3 className="text-lg font-semibold mt-6">15. TERMINATION</h3>
              
              <h4 className="font-semibold mt-3">15.1 Termination by You</h4>
              <p>You may terminate your account at any time by:</p>
              <ul className="list-disc ml-6">
                <li>Deleting your account through account settings, or</li>
                <li>Contacting customer support at support@myplug.co.ke</li>
              </ul>

              <h4 className="font-semibold mt-3">15.2 Termination by MyPlug</h4>
              <p>MyPlug reserves the right to suspend or terminate your account immediately, with or without notice, if:</p>
              <ul className="list-disc ml-6">
                <li>You violate these Terms</li>
                <li>You engage in fraudulent activity</li>
                <li>You abuse promotions or rewards programs</li>
                <li>You harm other users, vendors, or MyPlug's reputation</li>
                <li>Legal or regulatory requirements necessitate termination</li>
              </ul>

              <h4 className="font-semibold mt-3">15.3 Effect of Termination</h4>
              <p>Upon termination:</p>
              <ul className="list-disc ml-6">
                <li>Your license to use MyPlug ends immediately</li>
                <li>You lose access to your account and saved information</li>
                <li>Pending orders may be cancelled</li>
                <li>Outstanding obligations (payments, returns) remain enforceable</li>
                <li>Sections that by nature should survive (liability, indemnification) continue in effect</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">16. MODIFICATIONS TO TERMS</h3>
              
              <h4 className="font-semibold mt-3">16.1 Right to Modify</h4>
              <p>MyPlug reserves the right to modify these Terms at any time. We will provide notice of material changes through:</p>
              <ul className="list-disc ml-6">
                <li>Email to your registered address</li>
                <li>Prominent notice on the platform</li>
                <li>In-app notifications</li>
              </ul>

              <h4 className="font-semibold mt-3">16.2 Acceptance of Changes</h4>
              <p>Your continued use of MyPlug after changes are posted constitutes acceptance of the modified Terms. If you do not agree with the changes, you must stop using the platform.</p>

              <h4 className="font-semibold mt-3">16.3 Version History</h4>
              <p>The effective date and version number at the top of these Terms indicate the most recent update. Previous versions may be requested by contacting support.</p>

              <h3 className="text-lg font-semibold mt-6">17. GENERAL PROVISIONS</h3>
              
              <h4 className="font-semibold mt-3">17.1 Entire Agreement</h4>
              <p>These Terms, together with our Privacy Policy and Customer Terms and Conditions, constitute the entire agreement between you and MyPlug regarding use of the platform.</p>

              <h4 className="font-semibold mt-3">17.2 Severability</h4>
              <p>If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions shall remain in full force and effect.</p>

              <h4 className="font-semibold mt-3">17.3 Waiver</h4>
              <p>MyPlug's failure to enforce any provision of these Terms does not constitute a waiver of that provision or any other provision.</p>

              <h4 className="font-semibold mt-3">17.4 Assignment</h4>
              <p>You may not assign or transfer these Terms or your account without MyPlug's written consent. MyPlug may assign these Terms to any successor or affiliate.</p>

              <h4 className="font-semibold mt-3">17.5 No Third-Party Benefits</h4>
              <p>These Terms do not create any third-party beneficiary rights except as expressly stated.</p>

              <h4 className="font-semibold mt-3">17.6 Language</h4>
              <p>These Terms are drafted in English. Any translations are provided for convenience only, and the English version shall prevail in case of conflict.</p>

              <h4 className="font-semibold mt-3">17.7 Contact for Legal Notices</h4>
              <p>Legal notices to MyPlug should be sent to:</p>
              <div className="ml-6 mt-2">
                <p><strong>MyPlug Technologies Limited</strong></p>
                <p>Email: <a href="mailto:legal@myplug.co.ke" className="text-blue-600 hover:underline">legal@myplug.co.ke</a></p>
                <p>Address: [Your Physical Address], Nairobi, Kenya</p>
              </div>

              <h3 className="text-lg font-semibold mt-6">18. CONTACT INFORMATION</h3>
              <p>For questions about these Terms of Service, please contact us:</p>
              <div className="ml-6 space-y-2 mt-2">
                <p><strong>Customer Support:</strong> <a href="mailto:support@myplug.co.ke" className="text-blue-600 hover:underline">support@myplug.co.ke</a></p>
                <p><strong>General Inquiries:</strong> <a href="mailto:hello@myplug.co.ke" className="text-blue-600 hover:underline">hello@myplug.co.ke</a></p>
                <p><strong>Privacy Matters:</strong> <a href="mailto:privacy@myplug.co.ke" className="text-blue-600 hover:underline">privacy@myplug.co.ke</a></p>
                <p><strong>Legal Matters:</strong> <a href="mailto:legal@myplug.co.ke" className="text-blue-600 hover:underline">legal@myplug.co.ke</a></p>
              </div>

              <p className="mt-6 font-semibold">
                <strong>BY USING MYPLUG, YOU ACKNOWLEDGE THAT YOU HAVE READ, UNDERSTOOD, AND AGREE TO BE BOUND BY THESE TERMS OF SERVICE.</strong>
              </p>

              <p className="mt-4">
                Thank you for choosing MyPlug!
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <p><strong>Effective Date:</strong> 7/17/2025</p>
                <p><strong>Version:</strong> 1.0</p>
              </div>

              <p>
                These Terms and Conditions ("Agreement") govern the participation of vendors ("Vendor", "You", or "Your") on the MyPlug platform ("MyPlug", "we", "us", or "our"), operated by MyPlug Technologies Limited, a company registered in Kenya. By listing your products or services on MyPlug or engaging with the MyPlug team, you agree to abide by these Terms in full.
              </p>

              <h3 className="text-lg font-semibold mt-6">1. DEFINITIONS</h3>
              <p>
                "MyPlug Platform" – The AI-powered mobile and web platform, application interface, API systems, databases, and related services used by customers for smart shopping assistance.
              </p>
              <p>
                "Vendor Account" – The registered profile MyPlug creates or grants access to for managing listings and commercial activity.
              </p>
              <p>
                "Product" – Any goods, services, or offers listed by a Vendor.
              </p>
              <p>
                "Customer" – End-users or shoppers who use MyPlug to browse, compare, and purchase Products.
              </p>
              <p>
                "Commission" – A percentage fee retained by MyPlug from sales, unless otherwise negotiated.
              </p>
              <p>
                "Listing" – A product's profile including description, pricing, images, stock info, and delivery options.
              </p>

              <h3 className="text-lg font-semibold mt-6">2. ELIGIBILITY & ONBOARDING</h3>
              <p><strong>2.1 Vendor Approval:</strong> Vendors must complete the MyPlug onboarding process and be approved by MyPlug before listing any Products.</p>
              <p><strong>2.2 Accurate Information:</strong> All information provided during onboarding (including business details, contact info, product categories, etc.) must be truthful and regularly updated.</p>
              <p><strong>2.3 Legal Status:</strong> Vendors must be legally registered businesses or individuals eligible to operate and sell products in their respective jurisdiction.</p>

              <h3 className="text-lg font-semibold mt-6">3. PRODUCT LISTINGS & CONTENT</h3>
              <p><strong>3.1 Responsibility:</strong> Vendors are solely responsible for ensuring all listed Products comply with applicable laws, are accurately described, safe, and meet quality standards.</p>
              <p><strong>3.2 Accuracy:</strong> Product names, descriptions, prices, images, shipping timelines, stock levels, and variations must be complete and truthful. Misleading content may result in removal.</p>
              <p><strong>3.3 Intellectual Property:</strong> Vendors must not use copyrighted content, trademarks, or logos without permission. You agree to indemnify MyPlug against claims related to IP violations.</p>
              <p><strong>3.4 Restricted Items:</strong> Vendors may not list illegal products, counterfeit goods, expired items, or anything MyPlug deems unsafe or unethical (e.g., weapons, hate merchandise, etc.).</p>

              <h3 className="text-lg font-semibold mt-6">4. ORDER FULFILMENT & CUSTOMER SERVICE</h3>
              <p><strong>4.1 Timeliness:</strong> Vendors must fulfill orders within the agreed timeline. Delays must be communicated to MyPlug and customers in real time.</p>
              <p><strong>4.2 Delivery:</strong> Where Vendors manage logistics, clear shipping policies and delivery schedules must be defined. Vendors are liable for damaged or undelivered goods if using third-party couriers.</p>
              <p><strong>4.3 Returns & Refunds:</strong> Vendors must adhere to MyPlug's refund/return policy or provide an equivalent policy approved during onboarding.</p>
              <p><strong>4.4 Customer Complaints:</strong> Vendors are expected to respond to any customer-related complaint or inquiry referred by MyPlug within 24–48 hours.</p>

              <h3 className="text-lg font-semibold mt-6">5. COMMISSIONS, PAYMENTS & FEES</h3>
              <p><strong>5.1 Commission Structure:</strong> MyPlug retains a commission on each sale, as agreed upon during onboarding or updated periodically with notice. This may vary by category or volume.</p>
              <p><strong>5.2 Payouts:</strong> Net revenue (after commissions and applicable charges) will be remitted to the Vendor on a [weekly/bi-weekly/monthly] basis, depending on the payout schedule.</p>
              <p><strong>5.3 Deductions:</strong> MyPlug reserves the right to deduct amounts for:</p>
              <ul className="list-disc ml-6">
                <li>Refunds or chargebacks</li>
                <li>Promotional discounts</li>
                <li>Platform service fees</li>
                <li>Regulatory deductions (e.g., taxes or levies)</li>
              </ul>
              <p><strong>5.4 Taxes:</strong> Vendors are responsible for declaring and remitting their own taxes (e.g., VAT, income tax) to the relevant authorities.</p>

              <h3 className="text-lg font-semibold mt-6">6. PROMOTIONS & MARKETING</h3>
              <p><strong>6.1 Platform Campaigns:</strong> MyPlug may run promotional campaigns involving Vendor products. Participation may be voluntary or opt-in unless included in partnership agreements.</p>
              <p><strong>6.2 Use of Vendor Content:</strong> Vendors authorize MyPlug to use their brand name, product images, and offers for platform promotion, newsletters, or AI-generated recommendations.</p>

              <h3 className="text-lg font-semibold mt-6">7. DATA USE & PRIVACY</h3>
              <p><strong>7.1 Confidentiality:</strong> Any commercial terms, internal data, or proprietary insights exchanged between the Vendor and MyPlug are strictly confidential.</p>
              <p><strong>7.2 Data Ownership:</strong> Customer data (emails, Browse behavior, purchase patterns) collected by MyPlug remains the property of MyPlug and may be used in accordance with its Privacy Policy.</p>
              <p><strong>7.3 AI Personalization:</strong> Vendors acknowledge that their product data may be used to train recommendation systems or improve AI user experience.</p>

              <h3 className="text-lg font-semibold mt-6">8. INTELLECTUAL PROPERTY (IP)</h3>
              <p><strong>8.1</strong> Vendors retain ownership of their own IP, including logos, product designs, and branded assets.</p>
              <p><strong>8.2</strong> Any technology, code, AI system, or platform developed by MyPlug (including interface logic, chatbot systems, or analytics dashboards) remains MyPlug's exclusive IP.</p>
              <p><strong>8.3</strong> Vendors may not reverse engineer, replicate, or commercialize MyPlug's platform or proprietary features.</p>

              <h3 className="text-lg font-semibold mt-6">9. SUSPENSION & TERMINATION</h3>
              <p><strong>9.1</strong> MyPlug reserves the right to suspend or terminate a Vendor account at any time, with or without notice, if the Vendor:</p>
              <ul className="list-disc ml-6">
                <li>Breaches these Terms</li>
                <li>Provides false or harmful listings</li>
                <li>Damages MyPlug's brand or user trust</li>
                <li>Violates laws or ethical guidelines</li>
              </ul>
              <p><strong>9.2</strong> Upon termination:</p>
              <ul className="list-disc ml-6">
                <li>All listings are removed from the platform;</li>
                <li>Outstanding dues will be settled after accounting for refunds, claims, and disputes.</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">10. LIABILITY & INDEMNITY</h3>
              <p><strong>10.1</strong> Vendors agree to indemnify and hold harmless MyPlug, its officers, and agents from any claims, damages, or liabilities resulting from:</p>
              <ul className="list-disc ml-6">
                <li>Product defects, misinformation, or regulatory violations</li>
                <li>Intellectual property disputes</li>
                <li>Loss or injury related to delivered goods</li>
              </ul>
              <p><strong>10.2</strong> MyPlug is not liable for:</p>
              <ul className="list-disc ml-6">
                <li>Vendor-side delivery failures</li>
                <li>Third-party payment gateway interruptions</li>
                <li>Technical downtime beyond its control</li>
              </ul>

              <h3 className="text-lg font-semibold mt-6">11. RELATIONSHIP</h3>
              <p>These Terms do not create any partnership, joint venture, or employment relationship. Vendors act as independent parties.</p>

              <h3 className="text-lg font-semibold mt-6">12. MODIFICATIONS</h3>
              <p>MyPlug may update these Terms from time to time. Vendors will be notified of major changes via email or platform notice. Continued use of the platform constitutes acceptance.</p>

              <h3 className="text-lg font-semibold mt-6">13. GOVERNING LAW & DISPUTES</h3>
              <p>These Terms are governed by the laws of Kenya. Any disputes shall be subject to the exclusive jurisdiction of the courts of Kenya.</p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button onClick={() => setShowTermsDialog(false)}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Privacy Policy Dialog */}
    <Dialog open={showPrivacyDialog} onOpenChange={setShowPrivacyDialog}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold mb-4">
            {userType === 'customer' ? 'Customer Privacy Policy' : 'Vendor Privacy Policy'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Privacy policy for {userType === 'customer' ? 'customers' : 'vendors'} using the MyPlug platform.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] p-6">
          <PrivacyPolicy userType={userType || 'customer'} />
        </ScrollArea>
        <div className="p-6 pt-0">
          <Button onClick={() => setShowPrivacyDialog(false)} className="w-full">Close</Button>
        </div>
      </DialogContent>
    </Dialog>
    </Dialog>
  );
};

export default AuthDialog;
