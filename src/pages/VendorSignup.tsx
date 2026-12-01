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
import { usePolicyModal } from "@/contexts/PolicyModalContext";
import useSEO from "@/hooks/useSEO";
import { toast } from "sonner";
import { getFriendlyErrorMessage } from "@/lib/friendlyErrors";
import {
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Search,
  Menu,
  X,
  Gift,
  Mail,
  Phone,
  MapPin,
  Instagram,
  Facebook,
} from "lucide-react";

export default function VendorSignup() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useUserProfile();
  const { setIsVendor, setVendorStatus } = useVendor();
  const { openPolicy } = usePolicyModal();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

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
        toast.error(getFriendlyErrorMessage(signUpError, "We couldn't create your vendor account right now. Please try again.", "auth"));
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
      toast.error(getFriendlyErrorMessage(err, "We couldn't create your vendor account right now. Please try again.", "auth"));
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
          const friendlyAuth = getFriendlyErrorMessage(authError, "Incorrect email or password.", "auth");
          toast.error(`${friendlyAuth} (${remaining} attempt${remaining !== 1 ? "s" : ""} remaining)`);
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
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      {/* Homepage Top Navbar */}
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-[68px] max-w-[1780px] w-full items-center justify-between px-4 sm:px-8 lg:px-12 2xl:px-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src="/favicon.png"
              alt="MyPlug"
              className="h-9 sm:h-10 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="text-xl sm:text-2xl font-black tracking-tight text-[#111827] leading-none">
                My<span className="text-[#ffb000]">Plug</span>
              </span>
              <span className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-gray-500 tracking-wide">
                Shop Through Chat...
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-7 lg:flex">
            <Link
              to="/#how-it-works"
              className="text-[15px] font-semibold text-[#24324a] transition-colors hover:text-[#ff7600]"
            >
              How It Works
            </Link>

            <Link
              to="/#trending"
              className="text-[15px] font-semibold text-[#24324a] transition-colors hover:text-[#ff7600]"
            >
              Discover
            </Link>

            <button
              type="button"
              onClick={() => navigate("/gift")}
              className="text-[15px] font-semibold text-[#24324a] transition-colors hover:text-[#ff7600] bg-transparent border-none p-0 m-0 cursor-pointer"
            >
              Gift Ideas
            </button>

            <Link
              to="/vendors"
              className="text-[15px] font-semibold text-[#ff7600] transition-colors"
            >
              For Vendors
            </Link>

            <button
              type="button"
              onClick={() => navigate("/help-center")}
              className="text-[15px] font-semibold text-[#24324a] transition-colors hover:text-[#ff7600] bg-transparent border-none p-0 m-0 cursor-pointer"
            >
              Help
            </button>

            <Link
              to="/#contact"
              className="text-[15px] font-semibold text-[#24324a] transition-colors hover:text-[#ff7600]"
            >
              Contact Us
            </Link>

            <button
              type="button"
              onClick={() => navigate("/shop")}
              aria-label="Search products"
              className="rounded-full p-2 text-[#24324a] hover:bg-gray-100 hover:text-[#ff7600] transition-colors"
            >
              <Search size={20} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/chat")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#ff7600] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#ed6800] hover:shadow hover:-translate-y-0.5 active:translate-y-0"
            >
              Try MyPlug <ArrowRight size={16} />
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate("/shop")}
                className="rounded-lg border border-[#ff7600] px-5 py-2.5 text-sm font-bold text-[#ff7600] transition hover:bg-orange-50"
              >
                My Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/signin")}
                className="rounded-lg border border-[#ff7600] px-5 py-2.5 text-sm font-bold text-[#ff7600] transition hover:bg-orange-50"
              >
                Sign In
              </button>
            )}
          </nav>

          {/* Mobile menu button */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => navigate("/shop")}
              aria-label="Search products"
              className="rounded-full p-2 text-gray-700 hover:bg-orange-50"
            >
              <Search size={20} />
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="p-2 rounded-lg text-gray-700 hover:bg-orange-50 focus:outline-none"
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6 text-orange-600" />
              ) : (
                <Menu className="h-6 w-6 text-orange-600" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 w-full bg-white shadow-xl border-b border-gray-100 z-50">
            <div className="flex flex-col space-y-1 px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/chat");
                }}
                className="py-2.5 text-left font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100 bg-transparent w-full cursor-pointer flex items-center justify-between"
              >
                <span>Try MyPlug (Chat)</span>
                <ArrowRight size={16} className="text-[#ff7600]" />
              </button>
              <Link
                to="/#how-it-works"
                className="py-2.5 font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                How It Works
              </Link>
              <Link
                to="/#trending"
                className="py-2.5 font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                Discover &amp; Trending
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/gift");
                }}
                className="py-2.5 text-left font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100 bg-transparent w-full cursor-pointer flex items-center gap-2"
              >
                <Gift className="h-4 w-4 text-[#ff7600]" /> Gift Ideas
              </button>
              <Link
                to="/vendors"
                className="py-2.5 font-semibold text-[#ff7600] border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                For Vendors
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/help-center");
                }}
                className="py-2.5 text-left font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100 bg-transparent w-full cursor-pointer"
              >
                Help Center
              </button>
              <Link
                to="/#contact"
                className="py-2.5 font-semibold text-gray-800 hover:text-[#ff7600] border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                Contact Us
              </Link>
              <div className="pt-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate("/chat");
                  }}
                  className="w-full py-3 rounded-lg bg-[#ff7600] text-white font-bold text-center shadow-sm hover:bg-[#ed6800]"
                >
                  Start Shopping Through Chat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(user ? "/shop" : "/signin");
                  }}
                  className="w-full py-2.5 rounded-lg border border-[#ff7600] text-[#ff7600] font-bold text-center hover:bg-orange-50"
                >
                  {user ? "My Dashboard" : "Sign In"}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Vendor Registration / Sign In Container (Wider layout, minimal side gaps) */}
      <main className="flex-1 w-full px-3 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-start justify-center">
        <div className="w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-5 sm:p-8 lg:p-10 flex flex-col justify-between">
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
            <div className="mb-6">
              <div className="flex items-center gap-2.5 mb-2">
                <img src="/favicon.png" alt="MyPlug" className="h-7 w-7 object-contain" />
                <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  {mode === "signup" ? "Create your vendor account" : "Vendor sign in"}
                </span>
              </div>
              <p className="text-sm text-slate-500">
                {mode === "signup"
                  ? "Register your business with email to start onboarding your store on MyPlug."
                  : "Sign in with your business email and password to manage your store."}
              </p>
            </div>

            {/* Step Indicator on Sign Up */}
            {mode === "signup" && (
              <div className="grid grid-cols-3 gap-2.5 mb-6 text-xs font-semibold">
                <div className="rounded-xl bg-orange-50 border border-orange-200 px-3 py-2.5 text-orange-700">
                  1. Seller Account
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 text-slate-400">
                  2. Store Onboarding
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 text-slate-400">
                  3. Start Selling
                </div>
              </div>
            )}

            {/* SIGN UP FORM (EMAIL ONLY) */}
            {mode === "signup" ? (
              <form onSubmit={handleVendorSignUp} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      className="h-11 rounded-xl border-slate-200 text-sm"
                    />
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
                      className="h-11 rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      className="h-11 rounded-xl border-slate-200 text-sm"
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
                      className="h-11 rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="vendor-phone" className="text-xs font-medium text-slate-700">
                      Business Phone Number
                    </Label>
                    <div className="flex rounded-xl border border-slate-200 focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500/20 overflow-hidden bg-white h-11">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        aria-label="Country code"
                        className="bg-slate-50 border-r border-slate-200 text-xs font-semibold px-2.5 text-slate-700 focus:outline-none cursor-pointer"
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
                    {strength && (
                      <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${strength.bg} transition-all duration-300 ${strength.width}`} />
                      </div>
                    )}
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
              <form onSubmit={handleVendorSignIn} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                        to="/signin"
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

          <p className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
            By continuing, you agree to our{" "}
            <Link to="/terms" className="underline text-slate-500 hover:text-slate-800">
              Terms
            </Link>{" "}
            &amp;{" "}
            <Link to="/privacy" className="underline text-slate-500 hover:text-slate-800">
              Privacy Policy
            </Link>
            . Shopping as a customer?{" "}
            <Link to="/signin" className="font-semibold text-orange-600 hover:underline">
              Customer Sign In
            </Link>
          </p>
        </div>
      </main>

      {/* Homepage Footer */}
      <footer className="bg-gray-50 text-gray-800 py-12 border-t">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Brand */}
            <div>
              <div className="flex items-center mb-4">
                <img
                  src="/myplug-logo.png"
                  alt="MyPlug"
                  className="h-10 w-auto"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
                <span className="ml-2 text-xl font-bold">MyPlug</span>
              </div>
              <p className="text-gray-600 text-sm">
                Your one-stop shop for all your needs. Quality products, fast delivery, and excellent customer service.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="font-semibold text-lg mb-4 text-gray-900">Quick Links</h3>
              <ul className="space-y-2">
                <li>
                  <Link to="/shop" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Shop
                  </Link>
                </li>
                <li>
                  <Link to="/my-orders" className="text-gray-600 hover:text-orange-600 transition-colors">
                    My Orders
                  </Link>
                </li>
                <li>
                  <Link to="/chat" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Ask MyPlug
                  </Link>
                </li>
                <li>
                  <Link to="/gift" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Gift Someone
                  </Link>
                </li>
              </ul>
            </div>

            {/* Help & Support */}
            <div>
              <h3 className="font-semibold text-lg mb-4 text-gray-900">Help &amp; Support</h3>
              <ul className="space-y-2">
                <li>
                  <Link to="/help-center" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link to="/help-center?section=returns" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Returns &amp; Refunds
                  </Link>
                </li>
                <li>
                  <Link to="/help-center?section=faqs" className="text-gray-600 hover:text-orange-600 transition-colors">
                    FAQs
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openPolicy("terms")}
                    className="text-gray-600 hover:text-orange-600 transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h3 className="font-semibold text-lg mb-4 text-gray-900">Contact Us</h3>
              <ul className="space-y-3">
                <li className="flex items-center gap-2 text-gray-600">
                  <Mail className="w-4 h-4" />
                  <span>support@myplug.co.ke</span>
                </li>
                <li className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-4 h-4" />
                  <a href="tel:+254782009417" className="hover:text-gray-900 transition-colors">
                    +254 782 009417
                  </a>
                </li>
                <li className="flex items-center gap-2 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  <span>Nairobi, Kenya</span>
                </li>
              </ul>
              <div className="flex gap-4 mt-4">
                <a
                  href="https://www.instagram.com/myplug.co.ke/"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Instagram (@myplug.co.ke)"
                  className="text-gray-600 hover:text-orange-600 transition-colors"
                >
                  <Instagram className="w-5 h-5" />
                </a>
                <a
                  href="https://www.tiktok.com/@myplug.co.ke/"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="TikTok (@myplug.co.ke)"
                  className="text-gray-600 hover:text-orange-600 transition-colors"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 3 15.68 6.34 6.34 0 0 0 9.33 22a6.34 6.34 0 0 0 6.33-6.33V9.05a8.16 8.16 0 0 0 4.93 1.64V7.27a4.85 4.85 0 0 1-1-.58z" />
                  </svg>
                </a>
                <a
                  href="https://www.linkedin.com/company/myplug-technologies"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="LinkedIn"
                  className="text-gray-600 hover:text-orange-600 transition-colors"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                  </svg>
                </a>
                <a
                  href="https://facebook.com/myplug"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Facebook"
                  className="text-gray-600 hover:text-orange-600 transition-colors"
                >
                  <Facebook className="w-5 h-5" />
                </a>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-300 mt-8 pt-8 flex flex-col md:flex-row justify-between items-center">
            <p className="text-gray-600 text-sm">
              © {new Date().getFullYear()} MyPlug Technologies Ltd. All rights reserved.
            </p>
            <div className="flex gap-6 mt-4 md:mt-0">
              <button
                type="button"
                onClick={() => openPolicy("privacy")}
                className="text-gray-600 hover:text-orange-600 text-sm transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openPolicy("terms")}
                className="text-gray-600 hover:text-orange-600 text-sm transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Terms of Service
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
