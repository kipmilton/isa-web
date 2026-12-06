import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { TurnstileComponent } from "@/components/ui/turnstile";
import { loginRateLimiter } from "@/lib/rateLimiter";
import { setPreviousLocation, clearPreviousLocation } from "@/lib/navigationHistory";
import { getActiveAdminRoleForUser } from "@/lib/adminAccess";
import { toast } from "sonner";
import { X, ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import type { AuthModalContextType } from "@/contexts/AuthModalContext";
import { EmailNotificationService } from "@/services/emailNotificationService";

interface FloatingAuthModalProps {
  isOpen: boolean;
  context: AuthModalContextType;
  customSubtitle?: string;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const CONTEXT_SUBTITLES: Record<AuthModalContextType, string> = {
  chat: "Shop Through Chat and find products, compare prices, and checkout fast.",
  gift: "Get gift recommendations to surprise loved ones, let MyPlug handle the delivery across Kenya.",
  shop: "Sign in to save items to your cart and checkout in seconds.",
};

const FloatingAuthModal: React.FC<FloatingAuthModalProps> = ({
  isOpen,
  context,
  customSubtitle,
  onClose,
  onSuccess,
}) => {
  const navigate = useNavigate();

  const [step, setStep] = useState<"email" | "signin" | "signup">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockTimeRemaining, setBlockTimeRemaining] = useState("");

  const hasTurnstileKey = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

  // Reset form state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setStep("email");
      setPassword("");
      setPhoneNumber("");
      setShowPassword(false);
      setIsLoading(false);
      const { blocked } = loginRateLimiter.isBlocked();
      setIsBlocked(blocked);
      if (blocked) {
        setBlockTimeRemaining(loginRateLimiter.getFormattedBlockTime());
      }
    }
  }, [isOpen]);

  // Close on Escape key & lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtitle = customSubtitle || CONTEXT_SUBTITLES[context] || CONTEXT_SUBTITLES.shop;

  const getCurrentReturnPath = () => {
    const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (!path || path.startsWith("/auth") || path.startsWith("/signup")) {
      return context === "chat" ? "/chat" : context === "gift" ? "/gift" : "/shop";
    }
    return path;
  };

  const handleOAuth = async (provider: "google" | "apple") => {
    setIsLoading(true);
    try {
      const nextPath = getCurrentReturnPath();
      const isMobileBrowser = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      // Mobile browsers handle full-page OAuth redirects more smoothly than popups
      if (isMobileBrowser) {
        if (window.location.pathname && !window.location.pathname.startsWith("/auth") && !window.location.pathname.startsWith("/signup")) {
          setPreviousLocation(window.location.pathname, window.location.search, window.location.hash);
        }
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo },
        });
        if (error) {
          toast.error(error.message);
          setIsLoading(false);
        }
        return;
      }

      // Desktop popup: clear any stale saved redirect so AuthGuard never bounces the main tab away
      clearPreviousLocation();

      // Desktop: open centered OAuth popup window so the user stays on /chat, /gift, or /shop
      const popupRedirectTo = `${window.location.origin}/auth/callback?popup=1&next=${encodeURIComponent(nextPath)}`;
      const width = 500;
      const height = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      // Open the popup synchronously inside the click handler so browsers don't block it
      const popup = window.open(
        "about:blank",
        "myplug-oauth-popup",
        `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`
      );

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: popupRedirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        try { popup?.close(); } catch {}
        toast.error(error?.message || "Could not start sign-in. Please try again.");
        setIsLoading(false);
        return;
      }

      // If browser blocked the popup, fall back to normal full-page redirect
      if (!popup || popup.closed) {
        window.location.href = data.url;
        return;
      }

      popup.location.href = data.url;

      let settled = false;
      const cleanup = () => {
        window.removeEventListener("message", onMessage);
        authSub.subscription.unsubscribe();
        window.clearInterval(closedPoll);
      };

      const finishOAuthLogin = async (signedInUser?: User | null) => {
        if (settled) return;
        settled = true;
        cleanup();
        try { if (!popup.closed) popup.close(); } catch {}

        let activeUser = signedInUser;
        if (!activeUser) {
          const { data: sessionData } = await supabase.auth.getSession();
          activeUser = sessionData?.session?.user || null;
        }

        if (!activeUser) {
          setIsLoading(false);
          return;
        }

        clearPreviousLocation();
        window.dispatchEvent(new Event("myplug:profile-updated"));
        const redirected = await routeNonCustomerIfNeeded(activeUser);
        setIsLoading(false);
        if (redirected) return;

        toast.success("Signed in! You're all set.");
        onSuccess(activeUser);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data?.type === "myplug-oauth-success") {
          void finishOAuthLogin();
        } else if (event.data?.type === "myplug-oauth-error") {
          if (settled) return;
          settled = true;
          cleanup();
          toast.error(event.data?.message || "Sign-in failed. Please try again.");
          setIsLoading(false);
        }
      };

      window.addEventListener("message", onMessage);

      // Backup listener: Supabase syncs the new session via localStorage even if window.opener is severed
      const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
        if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
          void finishOAuthLogin(session.user);
        }
      });

      const closedPoll = window.setInterval(() => {
        if (popup.closed && !settled) {
          // Give session storage sync a brief beat before treating it as cancelled
          window.setTimeout(async () => {
            if (settled) return;
            const { data: sessionData } = await supabase.auth.getSession();
            if (sessionData?.session?.user) {
              void finishOAuthLogin(sessionData.session.user);
            } else {
              settled = true;
              cleanup();
              setIsLoading(false);
            }
          }, 400);
        }
      }, 500);
    } catch {
      toast.error(`${provider === "google" ? "Google" : "Apple"} sign-in failed. Please try again.`);
      setIsLoading(false);
    }
  };

  const handleEmailContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (isBlocked) {
      toast.error(`Too many attempts. Try again in ${blockTimeRemaining}`);
      return;
    }
    if (hasTurnstileKey && !captchaToken) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }
    setEmail(cleanEmail);
    setStep("signin");
  };

  const routeNonCustomerIfNeeded = async (signedInUser: User): Promise<boolean> => {
    try {
      const [{ data: profile }, activeAdminRole] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_type, status")
          .eq("id", signedInUser.id)
          .maybeSingle(),
        getActiveAdminRoleForUser(signedInUser.id),
      ]);

      if (activeAdminRole || profile?.user_type === "admin") {
        onClose();
        navigate("/admin", { replace: true });
        return true;
      }
      if (profile?.user_type === "vendor") {
        onClose();
        if (profile?.status === "approved") {
          navigate("/vendor-dashboard", { replace: true });
        } else if (profile?.status === "rejected") {
          navigate("/vendor-rejection", { replace: true });
        } else {
          navigate("/vendor-onboarding", { replace: true });
        }
        return true;
      }
      if (profile?.user_type === "delivery") {
        onClose();
        navigate("/delivery-dashboard", { replace: true });
        return true;
      }
    } catch (err) {
      console.error("Post-login role check error:", err);
    }
    return false;
  };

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
    if (hasTurnstileKey && !captchaToken) {
      toast.error("Please complete the Cloudflare security check.");
      return;
    }

    setIsLoading(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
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
      const redirected = await routeNonCustomerIfNeeded(authData.user);
      if (redirected) return;

      toast.success("Signed in! You're all set.");
      onSuccess(authData.user);
    } catch (err: any) {
      toast.error(err?.message || "Failed to sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your first and last name.");
      return;
    }
    const rawDigits = phoneNumber.trim().replace(/\D/g, "");
    if (rawDigits.length < 9) {
      toast.error("Please enter a valid phone number.");
      return;
    }
    const formattedPhone = phoneNumber.trim().startsWith("+")
      ? `+${rawDigits}`
      : rawDigits.startsWith("254")
      ? `+${rawDigits}`
      : rawDigits.startsWith("0")
      ? `+254${rawDigits.slice(1)}`
      : `+254${rawDigits}`;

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
      const nextPath = getCurrentReturnPath();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      const { data: signUpResult, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo,
          data: {
            user_type: "customer",
            signup_data: JSON.stringify({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phoneNumber: formattedPhone,
              brandName: "",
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
        toast.error("An account with this email already exists. Please sign in.");
        setStep("signin");
        setIsLoading(false);
        return;
      }

      if (signUpResult.session?.user) {
        await supabase.from("profiles").upsert(
          {
            id: signUpResult.session.user.id,
            email: cleanEmail,
            user_type: "customer",
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            phone_number: formattedPhone,
            status: "approved",
            account_setup_completed: true,
          },
          { onConflict: "id" }
        );
        void EmailNotificationService.sendCustomerWelcomeEmail({
          userId: signUpResult.session.user.id,
          email: cleanEmail,
          firstName: firstName.trim(),
        });
        toast.success("Welcome to MyPlug! Your account is ready.");
        onSuccess(signUpResult.session.user);
        return;
      }

      toast.success("Account created! Please check your email for the verification code.");
      onClose();
      navigate(`/verify?email=${encodeURIComponent(cleanEmail)}`, {
        state: { email: cleanEmail, userType: "customer" },
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to create account. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="floating-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[420px] rounded-[28px] bg-white px-7 py-6 sm:px-8 sm:py-7 shadow-[0_24px_70px_-12px_rgba(15,23,42,0.35)] border border-slate-100 animate-in zoom-in-95 duration-150 max-h-[94dvh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {/* Top-left back button on step 2 */}
        {step !== "email" && (
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setPassword("");
            }}
            aria-label="Back"
            className="absolute left-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        {/* Top-right circular close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="text-center mb-5 pt-0.5">
          <img
            src="/favicon.png"
            alt="MyPlug"
            className="h-8 w-8 object-contain mx-auto mb-2.5"
          />
          <h2
            id="floating-auth-title"
            className="text-[24px] font-semibold tracking-tight text-slate-900 leading-tight"
          >
            {step === "signup"
              ? "Create your account"
              : step === "signin"
              ? "Welcome back"
              : "Log in or sign up"}
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600 max-w-[330px] mx-auto">
            {subtitle}
          </p>
        </div>

        {/* STEP 1: Email first, then OR, then Google & Apple */}
        {step === "email" && (
          <div className="space-y-2.5">
            <form onSubmit={handleEmailContinue} className="space-y-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                autoComplete="email"
                required
                className="h-11 w-full rounded-full border border-slate-200 bg-white px-5 text-[14.5px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
              />

              {hasTurnstileKey && (
                <div className="flex justify-center">
                  <TurnstileComponent
                    onVerify={(token) => setCaptchaToken(token)}
                    onExpire={() => setCaptchaToken(null)}
                    onError={() => setCaptchaToken(null)}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || isBlocked}
                className="flex h-11 w-full items-center justify-center rounded-full bg-slate-950 px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
              >
                Continue
              </button>
            </form>

            {/* Divider */}
            <div className="relative py-1.5">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-wider">
                <span className="bg-white px-3 text-slate-400">OR</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOAuth("google")}
              disabled={isLoading}
              className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white px-5 text-[14.5px] font-medium text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={() => handleOAuth("apple")}
              disabled={isLoading}
              className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white px-5 text-[14.5px] font-medium text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
            >
              <svg className="h-5 w-5 fill-slate-900" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
              <span>Continue with Apple</span>
            </button>
          </div>
        )}

        {/* STEP 2A: Password Sign In */}
        {step === "signin" && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="flex items-center justify-between rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm">
              <span className="truncate text-slate-700 font-medium">{email}</span>
              <button
                type="button"
                onClick={() => setStep("email")}
                className="ml-2 shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                Change
              </button>
            </div>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                autoFocus
                required
                className="h-12 w-full rounded-full border border-slate-200 bg-white pl-5 pr-12 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex justify-end px-1">
              <Link
                to="/auth"
                onClick={onClose}
                className="text-xs font-medium text-slate-500 hover:text-orange-600 transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            {hasTurnstileKey && !captchaToken && (
              <div className="flex justify-center">
                <TurnstileComponent
                  onVerify={(token) => setCaptchaToken(token)}
                  onExpire={() => setCaptchaToken(null)}
                  onError={() => setCaptchaToken(null)}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || isBlocked}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{isLoading ? "Signing in..." : "Sign in"}</span>
            </button>

            <p className="text-center text-sm text-slate-600 pt-1">
              New to MyPlug?{" "}
              <button
                type="button"
                onClick={() => {
                  setPassword("");
                  setStep("signup");
                }}
                className="font-semibold text-orange-600 hover:text-orange-700"
              >
                Create an account
              </button>
            </p>
          </form>
        )}

        {/* STEP 2B: Quick Customer Sign Up */}
        {step === "signup" && (
          <form onSubmit={handleQuickSignUp} className="space-y-3.5">
            <div className="flex items-center justify-between rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm">
              <span className="truncate text-slate-700 font-medium">{email}</span>
              <button
                type="button"
                onClick={() => setStep("email")}
                className="ml-2 shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                Change
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
                autoComplete="given-name"
                autoFocus
                required
                className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
              />
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
                autoComplete="family-name"
                required
                className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
              />
            </div>

            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Phone number (e.g. 0712 345 678)"
              autoComplete="tel"
              required
              className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
            />

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password (min 8 chars)"
                autoComplete="new-password"
                minLength={8}
                required
                className="h-11 w-full rounded-full border border-slate-200 bg-white pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {hasTurnstileKey && !captchaToken && (
              <div className="flex justify-center">
                <TurnstileComponent
                  onVerify={(token) => setCaptchaToken(token)}
                  onExpire={() => setCaptchaToken(null)}
                  onError={() => setCaptchaToken(null)}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{isLoading ? "Creating account..." : "Create account"}</span>
            </button>

            <div className="text-center space-y-1 pt-1">
              <p className="text-sm text-slate-600">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setPassword("");
                    setStep("signin");
                  }}
                  className="font-semibold text-orange-600 hover:text-orange-700"
                >
                  Sign in
                </button>
              </p>
              <p className="text-xs text-slate-400">
                Joining as a vendor?{" "}
                <Link
                  to="/vendor-signup"
                  onClick={onClose}
                  className="underline hover:text-slate-600"
                >
                  Register as a vendor
                </Link>
              </p>
            </div>
          </form>
        )}

        {/* Legal footer */}
        <p className="mt-4 text-center text-[11.5px] text-slate-400 whitespace-nowrap">
          By continuing, you agree to our{" "}
          <Link
            to="/terms"
            onClick={onClose}
            className="underline text-slate-500 hover:text-slate-800 transition-colors"
          >
            Terms
          </Link>{" "}
          &amp;{" "}
          <Link
            to="/privacy"
            onClick={onClose}
            className="underline text-slate-500 hover:text-slate-800 transition-colors"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
};

export default FloatingAuthModal;
