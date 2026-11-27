import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TurnstileComponent } from "@/components/ui/turnstile";
import { loginRateLimiter } from "@/lib/rateLimiter";
import { getActiveAdminRoleForUser } from "@/lib/adminAccess";
import { useVendor } from "@/contexts/VendorContext";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/contexts/UserProfileContext";
import useSEO from "@/hooks/useSEO";
import { toast } from "sonner";
import {
  Store,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Truck,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

export default function VendorSignup() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useUserProfile();
  const { setIsVendor, setVendorStatus } = useVendor();

  useSEO({
    title: "Sell on MyPlug Kenya — Vendor Registration | MyPlug",
    description:
      "Create your MyPlug vendor account to sell fashion, electronics, beauty, and lifestyle products across Kenya with same-day delivery and chat-powered discovery.",
    keywords:
      "sell on MyPlug, MyPlug vendor registration, become a vendor Kenya, online marketplace Kenya",
    url: "https://www.myplug.co.ke/vendor-signup",
  });

  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [brandName, setBrandName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [countryCode, setCountryCode] = useState("+254");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockTimeRemaining, setBlockTimeRemaining] = useState("");

  const hasTurnstileKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  useEffect(() => {
    const { blocked } = loginRateLimiter.isBlocked();
    setIsBlocked(blocked);
    if (blocked) {
      setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
    }
  }, [mode]);

  // If already logged in as a vendor, redirect straight to the right vendor screen
  useEffect(() => {
    if (authLoading || profileLoading || !user || !profile) return;
    if (profile.user_type === "vendor") {
      if (profile.status === "approved") {
        navigate("/vendor-dashboard", { replace: true });
      } else if (profile.status === "rejected") {
        navigate("/vendor-rejection", { replace: true });
      } else {
        navigate("/vendor-onboarding", { replace: true });
      }
    }
  }, [authLoading, profileLoading, user, profile, navigate]);

  const getPasswordStrength = (pass: string) => {
    if (!pass) return null;
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    if (score <= 1) return { label: "Weak", color: "text-red-500", bg: "bg-red-500", width: "w-1/3" };
    if (score <= 3) return { label: "Medium", color: "text-amber-500", bg: "bg-amber-500", width: "w-2/3" };
    return { label: "Strong", color: "text-emerald-600", bg: "bg-emerald-500", width: "w-full" };
  };

  const handleVendorSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!brandName.trim()) {
      toast.error("Please enter your brand or business name.");
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your first and last name.");
      return;
    }
    const cleanPhone = phoneNumber.trim().replace(/\D/g, "");
    if (cleanPhone.length < 8) {
      toast.error("Please enter a valid business phone number.");
      return;
    }
    const normalizedDigits = cleanPhone.startsWith("0") ? cleanPhone.slice(1) : cleanPhone;
    const formattedPhone = `${countryCode}${normalizedDigits}`;

    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Please enter a valid business email address.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    if (hasTurnstileKey && !captchaToken) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    setIsLoading(true);
    try {
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/vendor-onboarding")}`;

      const { data: signUpResult, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo,
          data: {
            user_type: "vendor",
            signup_data: JSON.stringify({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phoneNumber: formattedPhone,
              brandName: brandName.trim(),
              county: "",
            }),
          },
        },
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
        toast.error("An account with this email already exists. Please sign in below.");
        setMode("signin");
        setPassword("");
        setIsLoading(false);
        return;
      }

      try {
        localStorage.setItem("signup_email", cleanEmail);
        localStorage.setItem("signup_user_type", "vendor");
        localStorage.setItem(
          "signup_vendor_data",
          JSON.stringify({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            brandName: brandName.trim(),
            phoneNumber: formattedPhone,
            county: "",
          })
        );
      } catch {
        // ignore storage errors
      }

      if (signUpResult.session?.user) {
        await supabase.from("profiles").upsert(
          {
            id: signUpResult.session.user.id,
            email: cleanEmail,
            user_type: "vendor",
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            phone_number: formattedPhone,
            company: brandName.trim(),
            brand_name: brandName.trim(),
            status: "pending",
          },
          { onConflict: "id" }
        );
        setIsVendor(true);
        setVendorStatus("pending");
        toast.success("Vendor account created! Let's complete your store onboarding.");
        navigate("/vendor-onboarding", { replace: true });
        return;
      }

      toast.success("Vendor account created! Please verify your email to begin onboarding.");
      navigate(`/verify?email=${encodeURIComponent(cleanEmail)}`, {
        state: { email: cleanEmail, userType: "vendor", optional: false },
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to create vendor account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVendorSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (!password) {
      toast.error("Please enter your password.");
      return;
    }
    if (isBlocked) {
      toast.error(`Too many failed attempts. Try again in ${blockTimeRemaining}`);
      return;
    }
    if (hasTurnstileKey && !captchaToken) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    setIsLoading(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authError || !authData.user) {
        const nowBlocked = loginRateLimiter.recordFailedAttempt();
        if (nowBlocked) {
          setIsBlocked(true);
          setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
          toast.error(`Too many failed attempts. Try again in ${loginRateLimiter.getFormattedBlockTime()}`);
        } else {
          const remaining = loginRateLimiter.getRemainingAttempts();
          toast.error(`${authError?.message || "Invalid credentials"}. ${remaining} attempt${remaining !== 1 ? "s" : ""} remaining.`);
        }
        setIsLoading(false);
        return;
      }

      loginRateLimiter.recordSuccess();

      const [{ data: userProfile }, activeAdminRole] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_type, status")
          .eq("id", authData.user.id)
          .maybeSingle(),
        getActiveAdminRoleForUser(authData.user.id),
      ]);

      toast.success("Signed in successfully!");

      if (activeAdminRole || userProfile?.user_type === "admin") {
        navigate("/admin", { replace: true });
      } else if (userProfile?.user_type === "vendor") {
        setIsVendor(true);
        setVendorStatus((userProfile?.status as any) || "pending");
        if (userProfile?.status === "approved") {
          navigate("/vendor-dashboard", { replace: true });
        } else if (userProfile?.status === "rejected") {
          navigate("/vendor-rejection", { replace: true });
        } else {
          navigate("/vendor-onboarding", { replace: true });
        }
      } else if (userProfile?.user_type === "delivery") {
        navigate("/delivery-dashboard", { replace: true });
      } else {
        navigate("/shop", { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const strength = getPasswordStrength(password);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-[520px] bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-6 sm:p-8 lg:p-9 flex flex-col justify-between">
          <div>
            {/* Top Bar */}
            <div className="flex items-center justify-between mb-5">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </Link>
            </div>

            {/* Brand & Heading */}
            <div className="mb-5">
              <div className="flex items-center gap-2.5 mb-2">
                <img src="/favicon.png" alt="MyPlug" className="h-7 w-7 object-contain" />
                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                  {mode === "signup" ? "Create your vendor account" : "Vendor sign in"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                {mode === "signup"
                  ? "Register your business with email to start onboarding your store on MyPlug."
                  : "Sign in with your business email and password to manage your store."}
              </p>
            </div>

            {/* Step Indicator on Sign Up */}
            {mode === "signup" && (
              <div className="grid grid-cols-3 gap-2 mb-5 text-[11px] font-semibold">
                <div className="rounded-xl bg-orange-50 border border-orange-200 px-2.5 py-2 text-orange-700">
                  1. Seller Account
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-2 text-slate-400">
                  2. Store Onboarding
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-2 text-slate-400">
                  3. Start Selling
                </div>
              </div>
            )}

            {/* SIGN UP FORM (EMAIL ONLY) */}
            {mode === "signup" ? (
              <form onSubmit={handleVendorSignUp} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="vendor-brand" className="text-xs font-medium text-slate-700">
                    Brand / Business Name
                  </Label>
                  <Input
                    id="vendor-brand"
                    required
                    placeholder="e.g. Nairobi Style Co."
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="h-10 rounded-xl border-slate-200 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="vendor-first" className="text-xs font-medium text-slate-700">
                      First Name
                    </Label>
                    <Input
                      id="vendor-first"
                      required
                      placeholder="Jane"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="h-10 rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="vendor-last" className="text-xs font-medium text-slate-700">
                      Last Name
                    </Label>
                    <Input
                      id="vendor-last"
                      required
                      placeholder="Kamau"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="h-10 rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="vendor-phone" className="text-xs font-medium text-slate-700">
                    Business Phone Number
                  </Label>
                  <div className="flex rounded-xl border border-slate-200 focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500/20 overflow-hidden bg-white h-10">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Country code"
                      className="bg-slate-50 border-r border-slate-200 text-xs font-semibold px-2 text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value="+254">+254</option>
                      <option value="+256">+256</option>
                      <option value="+255">+255</option>
                      <option value="+250">+250</option>
                    </select>
                    <Input
                      id="vendor-phone"
                      type="tel"
                      required
                      placeholder="712 345 678"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
                      className="h-full border-none focus-visible:ring-0 text-sm rounded-none px-3 flex-1 shadow-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="vendor-email" className="text-xs font-medium text-slate-700">
                    Business Email
                  </Label>
                  <Input
                    id="vendor-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@yourbusiness.co.ke"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 rounded-xl border-slate-200 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="vendor-password" className="text-xs font-medium text-slate-700">
                      Password
                    </Label>
                    {strength && (
                      <span className={`text-[11px] font-bold ${strength.color}`}>{strength.label}</span>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="vendor-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Create a password (8+ characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-10 pr-10 rounded-xl border-slate-200 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {strength && (
                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${strength.bg} transition-all duration-300 ${strength.width}`} />
                    </div>
                  )}
                </div>

                {hasTurnstileKey && (
                  <div className="flex justify-center pt-1">
                    <TurnstileComponent
                      onVerify={(token) => setCaptchaToken(token)}
                      onExpire={() => setCaptchaToken(null)}
                      onError={() => setCaptchaToken(null)}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 rounded-full bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-sm"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Vendor Account...
                    </>
                  ) : (
                    "Create Vendor Account & Continue"
                  )}
                </Button>

                <p className="text-center text-xs sm:text-sm text-slate-600 pt-2">
                  Already have a vendor account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setPassword("");
                      setMode("signin");
                    }}
                    className="font-bold text-orange-600 hover:text-orange-700 hover:underline"
                  >
                    Sign in
                  </button>
                </p>
              </form>
            ) : (
              /* VENDOR SIGN IN FORM */
              <form onSubmit={handleVendorSignIn} className="space-y-3.5">
                <div className="space-y-1">
                  <Label htmlFor="vendor-signin-email" className="text-xs font-medium text-slate-700">
                    Business Email
                  </Label>
                  <Input
                    id="vendor-signin-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@yourbusiness.co.ke"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 rounded-xl border-slate-200 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="vendor-signin-password" className="text-xs font-medium text-slate-700">
                      Password
                    </Label>
                    <Link
                      to="/auth"
                      className="text-xs font-medium text-slate-500 hover:text-orange-600"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="vendor-signin-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 pr-10 rounded-xl border-slate-200 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {hasTurnstileKey && (
                  <div className="flex justify-center pt-1">
                    <TurnstileComponent
                      onVerify={(token) => setCaptchaToken(token)}
                      onExpire={() => setCaptchaToken(null)}
                      onError={() => setCaptchaToken(null)}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isLoading || isBlocked}
                  className="w-full h-11 rounded-full bg-slate-950 hover:bg-slate-800 text-white font-bold text-sm shadow-sm"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In to Seller Center"
                  )}
                </Button>

                <p className="text-center text-xs sm:text-sm text-slate-600 pt-2">
                  New to selling on MyPlug?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setPassword("");
                      setMode("signup");
                    }}
                    className="font-bold text-orange-600 hover:text-orange-700 hover:underline"
                  >
                    Create a vendor account
                  </button>
                </p>
              </form>
            )}
          </div>

          <p className="mt-5 pt-3 border-t border-slate-100 text-center text-[11px] text-slate-400">
            By continuing, you agree to our{" "}
            <Link to="/terms" className="underline text-slate-500 hover:text-slate-800">
              Terms
            </Link>{" "}
            &amp;{" "}
            <Link to="/privacy" className="underline text-slate-500 hover:text-slate-800">
              Privacy Policy
            </Link>
            . Shopping as a customer?{" "}
            <Link to="/auth" className="font-semibold text-orange-600 hover:underline">
              Customer Sign In
            </Link>
          </p>
      </div>
    </div>
  );
}
