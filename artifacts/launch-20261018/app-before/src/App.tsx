import { useState, useEffect, useRef } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { ThemeProvider, useTheme } from "next-themes";

/** Briefly enables CSS color transitions around theme changes (no perpetual transition side-effects). */
function ThemeTransitionManager() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = resolvedTheme === "dark" ? "dark" : "light";
    root.classList.add("color-transitions");
    const t = window.setTimeout(() => root.classList.remove("color-transitions"), 300);
    return () => window.clearTimeout(t);
  }, [resolvedTheme]);
  return null;
}
import { ConfettiProvider } from "@/contexts/ConfettiContext";
import React, { Suspense } from "react";
import Index from "./pages/Index";
import AuthWrapper from "./components/AuthProvider";
import { useAuth } from "./hooks/useAuth";
import SplashScreen from "./components/SplashScreen";
import AndroidBrandSplash from "./components/AndroidBrandSplash";
import { pushNotificationService } from "./services/pushNotificationService";
import { supabase } from "@/integrations/supabase/client";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { sessionManager } from "@/utils/sessionManager";
import { resolveDeepLink } from "./services/pushDeepLinkService";
import { buildOfficialUrl, NATIVE_AUTH_CALLBACK_URL } from "./lib/appConfig";

import { OfflineToastViewport, dismissPersistentToasts, showToast } from "./components/Toast";
import { useNetworkStatus } from "./hooks/useNetworkStatus";
import { CachedProductService } from "./services/cachedProductService";
import NativeShell from "./components/NativeShell";
import { useDormantSession } from "./hooks/useDormantSession";
import { WAITLIST_MODE, isWaitlistBypassedUser } from "./config/waitlistMode";

// Lazy-loaded secondary pages
const MyOrdersPage = React.lazy(() => import("./pages/MyOrders"));
const ProductDetail = React.lazy(() => import("./components/ProductDetail"));
const AdminBlockedScreen = React.lazy(() => import("./components/AdminBlockedScreen"));
const SupportCenter = React.lazy(() => import("./components/SupportCenter"));
const VendorPayments = React.lazy(() => import("./components/VendorPayments"));
const VendorReturns = React.lazy(() => import("./components/vendor/sections/VendorReturns"));
const SettingsPage = React.lazy(() => import("./pages/SettingsPage"));
const VendorOrders = React.lazy(() => import("./components/VendorOrders"));
const VendorProductManagement = React.lazy(() => import("./components/VendorProductManagement"));
const SharedContent = React.lazy(() => import("./pages/SharedContent"));
const VendorDeactivatedScreen = React.lazy(() => import("./components/VendorDeactivatedScreen"));
const WaitlistPage = React.lazy(() => import("./pages/WaitlistPage"));
const WaitlistLanding = React.lazy(() => import("./pages/WaitlistLanding"));

const queryClient = new QueryClient();

interface AppContentProps {
  splashDestination?: 'dashboard' | null;
  isRefresh?: boolean;
  lastRoute?: string | null;
}

interface StartupState {
  hasCache: boolean;
  isOnline: boolean;
  hasStaleCache: boolean;
}

const NativeAppUrlHandler = () => {
  const navigate = useNavigate();

  useEffect(() => {
    let removeAppUrlListener: (() => void) | undefined;

    const setupNativeAppLinks = async () => {
      if (!Capacitor.isNativePlatform()) {
        return;
      }

      const listener = await CapApp.addListener('appUrlOpen', async ({ url }) => {
        console.log('App URL opened:', url);
        const isAuthCallback = url.includes('auth-callback') || url.startsWith(`${NATIVE_AUTH_CALLBACK_URL}`);

        if (isAuthCallback) {
          console.log('Detected auth callback URL:', url);
          // Always close the in-app browser first so the app regains focus
          try { await Browser.close(); } catch { /* already closed */ }

          // For OAuth callbacks, Supabase can accept either a code exchange or direct token payload.
          const urlObj = new URL(url);
          const hashParams = new URLSearchParams(urlObj.hash.slice(1));
          const queryParams = urlObj.searchParams;

          const code = queryParams.get('code') || hashParams.get('code');
          const accessToken = queryParams.get('access_token') || hashParams.get('access_token');
          const refreshToken = queryParams.get('refresh_token') || hashParams.get('refresh_token');

          let callbackError: string | null = null;
          if (accessToken && refreshToken) {
            console.log('Setting session from OAuth callback tokens');
            try {
              const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
              if (error) {
                console.error('Failed to set session from OAuth tokens:', error);
                callbackError = error.message;
              } else {
                console.log('Successfully set session from OAuth tokens');
              }
            } catch (err) {
              console.error('Error setting session from OAuth tokens:', err);
              callbackError = err instanceof Error ? err.message : 'Could not restore the sign-in session.';
            }
          } else if (code) {
            console.log('Found OAuth code, exchanging for session');
            try {
              const { error } = await supabase.auth.exchangeCodeForSession(code);
              if (error) {
                console.error('Failed to exchange OAuth code:', error);
                callbackError = error.message;
              } else {
                console.log('Successfully exchanged OAuth code for session');
              }
            } catch (err) {
              console.error('Error exchanging OAuth code:', err);
              callbackError = err instanceof Error ? err.message : 'Could not complete the sign-in exchange.';
            }
          } else {
            console.log('No OAuth code or tokens found in callback URL');
            callbackError = queryParams.get('error_description') || hashParams.get('error_description') || 'The sign-in provider did not return a session.';
          }

          if (callbackError) {
            window.dispatchEvent(new CustomEvent('myplug:oauth-error', { detail: callbackError }));
            return;
          }

          // The callback URL is a custom native scheme, so React Router does not
          // receive a route change. Wait until Supabase has committed the session
          // and the auth provider has started loading its profile, then land the
          // user on the appropriate authenticated screen.
          for (let attempt = 0; attempt < 20; attempt += 1) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
              navigate(session.user.user_metadata?.user_type === 'vendor' ? '/vendor/dashboard' : '/dashboard', { replace: true });
              return;
            }
            await new Promise((resolve) => window.setTimeout(resolve, 250));
          }

          window.dispatchEvent(new CustomEvent('myplug:oauth-error', {
            detail: 'Google returned to the app, but no signed-in session was found. Please try again.'
          }));
          return;
        }

        try {
          const incomingUrl = new URL(url);
          const officialUrl = new URL(buildOfficialUrl('/'));

          if (incomingUrl.hostname === officialUrl.hostname) {
            const nextPath = `${incomingUrl.pathname}${incomingUrl.search}${incomingUrl.hash}` || '/';
            navigate(nextPath);
          }
        } catch (error) {
          console.error('Failed to handle app link:', error);
        }
      });

      removeAppUrlListener = () => {
        listener.remove();
      };
    };

    setupNativeAppLinks();

    return () => {
      removeAppUrlListener?.();
    };
  }, [navigate]);

  return null;
};

const ProtectedRoute = ({ children, signInPath = "/" }: { children: JSX.Element; signInPath?: string }) => {
  const { user, loading, isProfileLoaded } = useAuth();
  const location = useLocation();

  if (loading || (user && !isProfileLoaded)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={signInPath} state={{ from: location }} replace />;
  }

  return children;
};

const VendorProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { user, loading, isProfileLoaded, isVendor } = useAuth();
  const location = useLocation();

  if (loading || (user && !isProfileLoaded)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  if (!isVendor) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const AuthCallbackPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : url.hash);
    const queryParams = url.searchParams;

    const accessToken = hashParams.get('access_token') || queryParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token') || queryParams.get('refresh_token');

    (async () => {
      if (accessToken && refreshToken) {
        try {
          await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            navigate('/dashboard', { replace: true });
          } else {
            navigate('/', { replace: true });
          }
          return;
        } catch (error) {
          console.error('Auth callback setSession failed', error);
        }
      }
      navigate('/', { replace: true });
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p>Completing authentication...</p>
    </div>
  );
};

const VendorProductManagementWrapper = () => {
  const { user } = useAuth();
  return <VendorProductManagement user={user} />;
};

const VendorOrdersWrapper = () => {
  const { user } = useAuth();
  return <VendorOrders vendorId={user?.id || ''} />;
};

const VendorSectionPage = ({ section }: { section: 'earnings' | 'returns' }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="min-h-screen p-4">
      <button className="mb-4 text-sm font-medium" onClick={() => navigate('/vendor/dashboard')}>Back to dashboard</button>
      {section === 'earnings'
        ? <VendorPayments vendorId={user?.id || ''} />
        : <VendorReturns vendorId={user?.id || ''} />}
    </main>
  );
};

const AppContent = ({ splashDestination, isRefresh, lastRoute }: AppContentProps) => {
  const { user, loading, userProfile, isProfileLoaded, isVendor, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useDormantSession();

  const bypassWaitlist = isWaitlistBypassedUser(userProfile, user?.email);

  useEffect(() => {
    if (loading || !user || !isProfileLoaded) return;
    if (WAITLIST_MODE) return; // landing handled by waitlist gate below
    
    // Reroute vendor directly to vendor dashboard
    if (isVendor && (location.pathname === '/' || location.pathname === '/dashboard' || location.pathname === '/shop' || window.location.hash === '' || window.location.hash === '#/' || window.location.hash === '#')) {
      navigate('/vendor/dashboard', { replace: true });
      return;
    }

    if (window.location.hash === '' || window.location.hash === '#/' || window.location.hash === '#') {
      navigate('/dashboard', { replace: true });
    }
  }, [user, loading, isProfileLoaded, isVendor, location.pathname, navigate]);

  // ── Global waitlist gating ─────────────────────────────────────────────
  const accessStatus = (userProfile as any)?.access_status;
  const userType = (userProfile as any)?.user_type;
  const profileWaitlisted =
    !loading && !!user && userType === 'customer' && accessStatus === 'waitlisted';

  const WAITLIST_ALLOWED_PATHS = ['/', '/signin', '/signup', '/auth-callback', '/waitlist'];
  const isAllowedDuringWaitlist =
    WAITLIST_ALLOWED_PATHS.includes(location.pathname) ||
    location.pathname.startsWith('/shared/');

  useEffect(() => {
    if (loading) return;

    if (WAITLIST_MODE && !bypassWaitlist) {
      if (user) {
        if (location.pathname !== '/waitlist') {
          navigate('/waitlist', { replace: true });
        }
      } else if (!isAllowedDuringWaitlist) {
        navigate('/', { replace: true });
      }
      return;
    }

    // Launch releases waitlist access even when a cached profile is still waitlisted.
    if (!WAITLIST_MODE && location.pathname === '/waitlist' && !!user) {
      navigate(isVendor ? '/vendor/dashboard' : '/dashboard', { replace: true });
    }
  }, [profileWaitlisted, location.pathname, loading, user, navigate, bypassWaitlist, isAllowedDuringWaitlist, isVendor]);

  useEffect(() => {
    if (user?.id) {
      pushNotificationService.initialize(user.id);
    } else {
      pushNotificationService.removeToken();
    }
  }, [user?.id]);

  // Handle push notification deep links
  useEffect(() => {
    const handlePushNotification = (event: CustomEvent) => {
      const data = event.detail;
      if (data?.screen) {
        navigate(resolveDeepLink(data).path);
      } else if (typeof data?.path === 'string' && data.path.startsWith('/') && !data.path.startsWith('//')) {
        navigate(data.path);
      }
    };

    window.addEventListener('pushNotificationTapped', handlePushNotification as EventListener);
    return () => {
      window.removeEventListener('pushNotificationTapped', handlePushNotification as EventListener);
    };
  }, [navigate]);

  // Block admin access - show error screen (except for admin-only routes we expose)
  if (!loading && isAdmin && !location.pathname.startsWith('/admin/')) {
    return <AdminBlockedScreen />;
  }

  const pageLoadingFallback = (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <NativeShell>
        <Suspense fallback={pageLoadingFallback}>
          <Routes>
            <Route
              path="/"
              element={
                WAITLIST_MODE && !user && !bypassWaitlist
                  ? <WaitlistLanding />
                  : <Index key={location.pathname} initialView="dashboard" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />
              }
            />
            <Route path="/signup" element={<Index key={location.pathname} initialView="auth-signup" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />} />
            <Route path="/auth-callback" element={<AuthCallbackPage />} />
            <Route path="/product/:productId" element={<ProductDetail />} />

            {/* Public, guest-accessible browsing routes */}
            <Route path="/shop" element={<Index key={location.pathname} initialView="dashboard" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />} />
            <Route path="/dashboard" element={<Index key={location.pathname} initialView="dashboard" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />} />
            <Route path="/signin" element={<Index key={location.pathname} initialView="auth-signin" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />} />
            <Route path="/chat" element={<ProtectedRoute signInPath="/signin"><Index key={location.pathname} initialView="askmyplug" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} /></ProtectedRoute>} />
            <Route path="/gifts" element={<ProtectedRoute signInPath="/signin"><Index key={location.pathname} initialView="gifts" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} /></ProtectedRoute>} />

            {/* Account-based features still require auth */}
            <Route path="/orders" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
            <Route path="/my-orders" element={<Navigate to="/orders" replace />} />
            <Route path="/profile" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

            <Route path="/vendor/dashboard" element={<VendorProtectedRoute><Index key={location.pathname} initialView="vendor-dashboard" splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} /></VendorProtectedRoute>} />
            <Route path="/vendor/products" element={<VendorProtectedRoute><VendorProductManagementWrapper /></VendorProtectedRoute>} />
            <Route path="/vendor/orders" element={<VendorProtectedRoute><VendorOrdersWrapper /></VendorProtectedRoute>} />

            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/support" element={<ProtectedRoute><SupportCenter /></ProtectedRoute>} />
            <Route path="/shared/:shareCode" element={<SharedContent />} />
            <Route path="/deactivated-account" element={<ProtectedRoute><VendorDeactivatedScreen /></ProtectedRoute>} />

            {/* Push notification destinations */}
            <Route path="/order/:orderId" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
            <Route path="/track-order/:orderId" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
            <Route path="/review/:orderId" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
            <Route path="/vendor/order/:orderId" element={<VendorProtectedRoute><VendorOrdersWrapper /></VendorProtectedRoute>} />
            <Route path="/vendor/earnings" element={<VendorProtectedRoute><VendorSectionPage section="earnings" /></VendorProtectedRoute>} />
            <Route path="/vendor/return/:returnId" element={<VendorProtectedRoute><VendorSectionPage section="returns" /></VendorProtectedRoute>} />
            <Route path="/vendor/returns" element={<VendorProtectedRoute><VendorSectionPage section="returns" /></VendorProtectedRoute>} />
            <Route path="/waitlist" element={<ProtectedRoute><WaitlistPage /></ProtectedRoute>} />
            <Route path="/support/:ticketId" element={<ProtectedRoute><SupportCenter /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </NativeShell>
    </div>
  );
};

function AndroidStartupOverlay({ sessionReady }: { sessionReady: boolean }) {
  const { loading } = useAuth();
  return <AndroidBrandSplash appReady={sessionReady && !loading} />;
}

function App({ startupState }: { startupState: StartupState }) {
  const isAndroid = Capacitor.getPlatform() === "android";
  const [sessionReady, setSessionReady] = useState(false);
  const [showSplash, setShowSplash] = useState(!isAndroid && document.documentElement.dataset.startupWelcome === "true");
  const [splashDestination, setSplashDestination] = useState<'dashboard' | null>(null);
  const [isRefresh, setIsRefresh] = useState(false);
  const [lastRoute, setLastRoute] = useState<string | null>(null);
  const { isOnline } = useNetworkStatus();
  const previousOnlineRef = useRef(startupState.isOnline);

  useEffect(() => {
    // Detect session and handle auth
    const initializeSession = async () => {
      const sessionState = sessionManager.initializeSessionDetection();
      setIsRefresh(sessionState.isRefresh);
      setLastRoute(sessionState.lastRoute);

      const { data: { session } } = await supabase.auth.getSession();
      const isLoggedIn = !!session;

      if (isLoggedIn && session?.user?.id) {
        sessionManager.saveSessionId(session.user.id);
      }

      if (sessionState.isRefresh && Capacitor.getPlatform() !== 'ios') {
        setSplashDestination(isLoggedIn ? 'dashboard' : null);
        setShowSplash(false);
        return;
      }

      if (isLoggedIn) {
        setSplashDestination('dashboard');
      } else {
        setSplashDestination(null);
      }
    };

    initializeSession().catch(error => console.warn("Startup session restoration failed", error)).finally(() => setSessionReady(true));
  }, []);

  useEffect(() => {
    if (startupState.hasCache && !startupState.isOnline) {
      showToast("You're offline. Kindly connect to a wifi", "warning", {
        persistent: true,
        id: 'offline-persistent',
      });

      if (startupState.hasStaleCache) {
        showToast("Content may be outdated. Connect to refresh.", "info", {
          duration: 4000,
          id: 'stale-cache',
        });
      }
    }
  }, [startupState.hasCache, startupState.hasStaleCache, startupState.isOnline]);

  useEffect(() => {
    const refreshInBackground = async () => {
      try {
        await CachedProductService.preloadEssentialData();
      } catch (error) {
        console.warn('Background refresh failed', error);
      }
    };

    if (isOnline) {
      dismissPersistentToasts();
      if (!previousOnlineRef.current) {
        showToast("You're back online.", "success", {
          duration: 3000,
          id: 'online-success',
        });
      }
      refreshInBackground();
    } else if (startupState.hasCache) {
      showToast("You're offline. Showing saved content.", "warning", {
        persistent: true,
        id: 'offline-persistent',
      });
    }
    previousOnlineRef.current = isOnline;
  }, [isOnline, startupState.hasCache]);


  const handleSplashComplete = (destination: 'dashboard') => {
    setSplashDestination(destination);
    setShowSplash(false);
  };

  if (showSplash) {
    // Get user name from localStorage if available
    const userName = localStorage.getItem('user_name') || localStorage.getItem('user_email') || 'there';
    return <SplashScreen onComplete={handleSplashComplete} userName={userName} />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="theme" themes={["light", "dark", "system"]}>
        <ThemeTransitionManager />
        <ConfettiProvider>
          <TooltipProvider>
            <Toaster />
            <OfflineToastViewport />
            <HashRouter>
              <AuthWrapper>
                {isAndroid && <AndroidStartupOverlay sessionReady={sessionReady} />}
                <NativeAppUrlHandler />
                <AppContent splashDestination={splashDestination} isRefresh={isRefresh} lastRoute={lastRoute} />
              </AuthWrapper>
            </HashRouter>
          </TooltipProvider>
        </ConfettiProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
