import React, { useState, useEffect, useRef, Suspense } from "react";
import Preloader from "@/components/Preloader";
import Welcome from "@/components/Welcome";
import AuthWelcome from "@/components/AuthWelcome";
import AuthSignUp from "@/components/AuthSignUp";
import AuthSignIn from "@/components/AuthSignIn";

// Lazy-loaded heavy views for maximum performance
const Dashboard = React.lazy(() => import("@/components/Dashboard"));
const VendorDashboard = React.lazy(() => import("@/components/VendorDashboard"));
const VendorApplicationForm = React.lazy(() => import("@/components/VendorApplicationForm"));
const VendorTraining = React.lazy(() => import("@/components/VendorTraining"));
const PendingApproval = React.lazy(() => import("@/components/PendingApproval"));
const RejectedApplication = React.lazy(() => import("@/components/RejectedApplication"));
const AskMyPlug = React.lazy(() => import("@/components/AskMyPlug"));
const GiftsSection = React.lazy(() => import("@/components/GiftsSection"));
const ProfileCompletionModal = React.lazy(() => import("@/components/ProfileCompletionModal"));
const AdminRedirectMessage = React.lazy(() => import("@/components/AdminRedirectMessage"));
import LabelSelectionDialog from "@/components/LabelSelectionDialog";
const MyShipping = React.lazy(() => import("./MyShipping"));
const CartModal = React.lazy(() => import("@/components/CartModal"));
const ForgotPasswordOTP = React.lazy(() => import("@/components/ForgotPasswordOTP"));
import OTPVerification from "@/components/OTPVerification";
const SetPassword = React.lazy(() => import("@/components/SetPassword"));

// ThemeToggle removed: app forces light theme for now
import { UserProfileService } from "@/services/userProfileService";
import { OrderService } from "@/services/orderService";
import { LabelService } from '@/services/labelService';
import { soundService } from '@/services/soundService';
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { sessionManager } from "@/utils/sessionManager";
import { clearCachedRoleRoute, getCachedRoleRoute, setCachedRoleRoute } from "@/utils/roleCache";
import { useNavigate, useLocation } from "react-router-dom";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import OfflineSection from "@/components/OfflineSection";
import { showToast } from "@/components/Toast";

interface IndexProps {
  splashDestination?: 'dashboard' | null;
  isRefresh?: boolean;
  lastRoute?: string | null;
}

const Index = ({ splashDestination, isRefresh = false, lastRoute, initialView }: IndexProps & { initialView?: string }) => {
  type ViewType = 'preloader' | 'welcome' | 'auth-welcome' | 'auth-signup' | 'auth-signin' | 'verify-code' | 'set-password' | 'vendor-signup' | 'dashboard' | 'vendor-dashboard' | 'pending-approval' | 'rejected-application' | 'askmyplug' | 'gifts' | 'forgot-password' | 'forgot-password-otp' | 'vendor-application' | 'vendor-training' | 'my-shipping' | 'admin-redirect';
  type CachedResolvedView = Extract<ViewType, 'dashboard' | 'vendor-dashboard' | 'pending-approval' | 'rejected-application' | 'vendor-application' | 'vendor-training' | 'admin-redirect' | 'set-password'>;
  
  const navigate = useNavigate();
  const location = useLocation();
  const { isOnline } = useNetworkStatus();
  
  // Load last view from localStorage or use default
  const getInitialView = (): ViewType => {
    // If initialView prop is provided, use it
    if (initialView) {
      const validViews: ViewType[] = ['preloader', 'welcome', 'auth-welcome', 'auth-signup', 'auth-signin', 'verify-code', 'set-password', 'vendor-signup', 'dashboard', 'vendor-dashboard', 'pending-approval', 'rejected-application', 'askmyplug', 'gifts', 'forgot-password', 'forgot-password-otp', 'vendor-application', 'vendor-training', 'my-shipping', 'admin-redirect'];
      if (validViews.includes(initialView as ViewType)) {
        return initialView as ViewType;
      }
    }

    const isVendorStored = localStorage.getItem('myplug_is_vendor') === 'true';

    if (splashDestination === 'dashboard') {
      return isVendorStored ? 'vendor-dashboard' : 'dashboard';
    }

    // If it's a page refresh and user was on a specific route, restore it
    if (isRefresh && lastRoute) {
      const validViews: ViewType[] = ['preloader', 'welcome', 'auth-welcome', 'auth-signup', 'auth-signin', 'verify-code', 'set-password', 'vendor-signup', 'dashboard', 'vendor-dashboard', 'pending-approval', 'rejected-application', 'askmyplug', 'gifts', 'forgot-password', 'forgot-password-otp', 'vendor-application', 'vendor-training', 'my-shipping', 'admin-redirect'];
      if (validViews.includes(lastRoute as ViewType)) {
        return lastRoute as ViewType;
      }
    }

    const savedView = localStorage.getItem('myplug_current_view');
    const validViews: ViewType[] = ['preloader', 'welcome', 'auth-welcome', 'auth-signup', 'auth-signin', 'verify-code', 'set-password', 'vendor-signup', 'dashboard', 'vendor-dashboard', 'pending-approval', 'rejected-application', 'askmyplug', 'gifts', 'forgot-password', 'forgot-password-otp', 'vendor-application', 'vendor-training', 'my-shipping', 'admin-redirect'];
    if (savedView && ['auth-welcome', 'auth-signup', 'auth-signin', 'welcome'].includes(savedView)) {
      return isVendorStored ? 'vendor-dashboard' : 'dashboard';
    }
    if (savedView && validViews.includes(savedView as ViewType)) {
      if (savedView === 'dashboard' && isVendorStored) {
        return 'vendor-dashboard';
      }
      return savedView as ViewType;
    }
    return 'preloader';
  };

  const [currentView, setCurrentView] = useState<ViewType>(getInitialView());
  const [user, setUser] = useState<any>(null);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showProductDetail, setShowProductDetail] = useState(false);
  const [showChatCart, setShowChatCart] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isResolvingRoleRoute, setIsResolvingRoleRoute] = useState(false);
  const [roleVerificationFailed, setRoleVerificationFailed] = useState(false);

  // Update URL when currentView changes to main sections
  useEffect(() => {
    // Only update URL for main navigation sections, not auth flows or temporary states
    const urlMap: Record<string, string> = {
      'dashboard': '/dashboard',
      'askmyplug': '/chat',
      'gifts': '/gifts',
      'my-shipping': '/orders',
      'vendor-dashboard': '/vendor/dashboard'
    };

    if (urlMap[currentView] && location.pathname !== urlMap[currentView]) {
      navigate(urlMap[currentView], { replace: true });
    }
  }, [currentView, location.pathname, navigate]);

  // Save currentView to localStorage whenever it changes (except for initial views)
  useEffect(() => {
    // Don't save temporary/transitional views
    const viewsToPersist = ['dashboard', 'gifts', 'askmyplug', 'my-shipping', 'vendor-dashboard'];
    if (viewsToPersist.includes(currentView) && user) {
      localStorage.setItem('myplug_current_view', currentView);
      sessionManager.saveCurrentRoute(currentView);
      // Also save for vendor dashboard if applicable
      if (user.user_type === 'vendor' && currentView === 'vendor-dashboard') {
        localStorage.setItem('myplug_is_vendor', 'true');
      } else if (user.user_type !== 'vendor') {
        localStorage.removeItem('myplug_is_vendor');
      }
    }
  }, [currentView, user]);
  const [likedItems, setLikedItems] = useState<string[]>([]);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [labelDialogType, setLabelDialogType] = useState<'cart' | 'wishlist' | null>(null);
  const [labelDialogItem, setLabelDialogItem] = useState<any>(null);
  const [labelDialogOptions, setLabelDialogOptions] = useState<string[]>([]);
  const pendingItemActions = useRef(new Set<string>());
  const labelRequest = useRef(0);
  const [profileCompletionOpen, setProfileCompletionOpen] = useState(false);
  const [profileCompletionData, setProfileCompletionData] = useState<any>(null);
  const { user: authUser, loading: authLoading, userProfile, signInWithOtp, authBlockMessage, clearAuthBlockMessage } = useAuth();
  const { toast } = useToast();
  const [resetEmail, setResetEmail] = useState("");
  const [rejectionReason, setRejectionReason] = useState<string>('');

  // Track which user we're currently resolving to prevent duplicate fetches
  const resolvingUserIdRef = useRef<string | null>(null);
  const slowConnectionToastShownRef = useRef<string | null>(null);

  const buildDisplayName = (authUserData: any, profileData?: any, cachedName?: string) => {
    return cachedName
      || (profileData?.first_name && profileData?.last_name ? `${profileData.first_name} ${profileData.last_name}` : '')
      || authUserData?.user_metadata?.full_name
      || authUserData?.email?.split('@')[0]
      || 'there';
  };

  const applyCachedRoute = (cachedRoute: ReturnType<typeof getCachedRoleRoute>, authUserData: any) => {
    if (!cachedRoute?.resolvedView) return false;

    const formattedUser = {
      ...authUserData,
      email: cachedRoute.email || authUserData.email,
      name: buildDisplayName(authUserData, null, cachedRoute.name),
      userType: cachedRoute.userType || 'customer',
      user_type: cachedRoute.userType || 'customer',
      status: cachedRoute.status || 'approved',
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cachedRoute.email || authUserData.email || 'user'}`,
      rejection_reason: cachedRoute.rejectionReason || '',
    };

    setUser(formattedUser);
    setRejectionReason(cachedRoute.rejectionReason || '');
    setCurrentView(cachedRoute.resolvedView);
    setIsResolvingRoleRoute(false);
    setRoleVerificationFailed(false);
    return true;
  };

  const persistResolvedRoute = (authUserData: any, profileData: any, resolvedView: CachedResolvedView, extra?: { rejectionReason?: string }) => {
    setCachedRoleRoute(authUserData.id, {
      userType: profileData.user_type || 'customer',
      status: profileData.status || 'approved',
      resolvedView,
      name: buildDisplayName(authUserData, profileData),
      email: authUserData.email || profileData.email || '',
      rejectionReason: extra?.rejectionReason || profileData.rejection_reason || '',
    });
  };

  useEffect(() => {
    if (!authBlockMessage) return;

    setUser(null);
    setCurrentView('auth-signin');
    toast({
      title: 'Sign In Blocked',
      description: authBlockMessage,
      variant: 'destructive'
    });
    clearAuthBlockMessage();
  }, [authBlockMessage, clearAuthBlockMessage, toast]);

  useEffect(() => {
    if (authLoading || !authUser?.id) {
      setRoleVerificationFailed(false);
      return;
    }

    const cachedRoute = getCachedRoleRoute(authUser.id);
    if (userProfile || cachedRoute) {
      setRoleVerificationFailed(false);
      return;
    }

    setIsResolvingRoleRoute(true);
    const timeoutId = window.setTimeout(() => {
      if (slowConnectionToastShownRef.current !== authUser.id) {
        toast({
          title: 'Slow connection detected',
          description: 'Slow connection detected, loading your account...'
        });
        slowConnectionToastShownRef.current = authUser.id;
      }
      setRoleVerificationFailed(false);
      setIsResolvingRoleRoute(false);
    }, 3000);

    return () => window.clearTimeout(timeoutId);
  }, [authLoading, authUser?.id, userProfile, toast]);

  const checkVendorApplicationProgress = async (userId: string): Promise<CachedResolvedView> => {
    try {
      // Check if vendor has completed application form
      const { data: applicationStep } = await supabase
        .from('vendor_application_steps')
        .select('*')
        .eq('user_id', userId)
        .eq('step_name', 'application_form')
        .maybeSingle();

      // Check if vendor has completed training
      const { data: trainingStep } = await supabase
        .from('vendor_application_steps')
        .select('*')
        .eq('user_id', userId)
        .eq('step_name', 'training_completed')
        .maybeSingle();

      if (!applicationStep?.is_completed) {
        // Show vendor application form
        setCurrentView('vendor-application');
        return 'vendor-application';
      }

      if (!trainingStep?.is_completed) {
        // Show vendor training
        setCurrentView('vendor-training');
        return 'vendor-training';
      }

      // Both application and training completed, show pending approval
      setCurrentView('pending-approval');
      return 'pending-approval';
    } catch (error) {
      console.error('Error checking vendor application progress:', error);
      // If there's an error, default to pending approval
      setCurrentView('pending-approval');
      return 'pending-approval';
    }
  };

  // Save current view to localStorage whenever it changes
  useEffect(() => {
    const viewsToSave = ['dashboard', 'gifts', 'askmyplug', 'my-shipping', 'vendor-dashboard'];
    if (viewsToSave.includes(currentView)) {
      localStorage.setItem('myplug_current_view', currentView);
    }
  }, [currentView]);

  useEffect(() => {
    console.log('Index useEffect - currentView:', currentView, 'authLoading:', authLoading, 'authUser:', authUser);
    
    // Wait for auth to load before proceeding
      if (authLoading) {
      console.log('Auth is still loading, waiting...');
      const timeoutFallback = setTimeout(() => {
        console.log('Auth loading timeout - proceeding anyway');
        setIsResolvingRoleRoute(false);
      }, 10000);
      return () => clearTimeout(timeoutFallback);
    }

    // If user is already authenticated, use the cached userProfile from useAuth
    if (authUser) {
      if (isResolvingRoleRoute && resolvingUserIdRef.current === authUser.id) {
        console.log('Already resolving for user:', authUser.id);
        return;
      }
      
      resolvingUserIdRef.current = authUser.id;
      setIsResolvingRoleRoute(false);
      const cachedRoute = getCachedRoleRoute(authUser.id);

      // User MUST complete password reset before accessing any other views
      if (isResettingPassword) {
        if (currentView !== 'set-password') setCurrentView('set-password');
        if (userProfile) {
          persistResolvedRoute(authUser, userProfile, 'set-password');
        }
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }
      
      if (currentView === 'forgot-password-otp') {
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }
      
      // Check email verification
      const isEmailVerified = !!authUser.email_confirmed_at;
      if (!isEmailVerified && currentView !== 'verify-code') {
        setCurrentView('verify-code');
        setUser(authUser);
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      // Use the already-fetched userProfile from useAuth context (no extra DB query)
      const profile = userProfile;
      
      if (!profile) {
        const explicitPublicView =
          initialView && ['dashboard', 'askmyplug', 'gifts', 'vendor-dashboard'].includes(initialView)
            ? initialView
            : null;

        if (!explicitPublicView && cachedRoute && applyCachedRoute(cachedRoute, authUser)) {
          resolvingUserIdRef.current = null;
          return;
        }
        console.log('Profile not yet available from useAuth, waiting...');
        if (cachedRoute && applyCachedRoute(cachedRoute, authUser)) {
          resolvingUserIdRef.current = null;
          return;
        }
        setIsResolvingRoleRoute(true);
        if (!['preloader', 'forgot-password-otp', 'verify-code', 'set-password'].includes(currentView)) {
          setCurrentView('preloader');
        }
        resolvingUserIdRef.current = null;
        return;
      }

      setRoleVerificationFailed(false);

      // Format user data from cached profile
      const formattedUser = {
        ...authUser,
        ...profile,
        name: profile.first_name && profile.last_name 
          ? `${profile.first_name} ${profile.last_name}`
          : authUser.email?.split('@')[0] || 'User',
        avatar: profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${authUser.email || 'user'}`,
        userType: profile.user_type || 'customer',
        status: profile.status || 'approved'
      };
      setUser(formattedUser);

      // Check if user is admin
      if ((profile as any).role === 'admin' || (profile as any).user_type === 'admin') {
        persistResolvedRoute(authUser, profile, 'admin-redirect');
        if (currentView !== 'admin-redirect') setCurrentView('admin-redirect');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      // Check if user is vendor: directly redirect to vendor-dashboard
      if (profile.user_type === 'vendor') {
        setCurrentView('vendor-dashboard');
        persistResolvedRoute(authUser, profile, 'vendor-dashboard');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      // User is customer
      if (['vendor-dashboard', 'vendor-application', 'vendor-training', 'pending-approval', 'rejected-application'].includes(currentView)) {
        persistResolvedRoute(authUser, profile, 'dashboard');
        setCurrentView('dashboard');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      const hasPassword = (profile as any).has_password;
      if (hasPassword === false && currentView !== 'set-password') {
        persistResolvedRoute(authUser, profile, 'set-password');
        setCurrentView('set-password');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      if (currentView === 'set-password') {
        if (hasPassword === false) {
          persistResolvedRoute(authUser, profile, 'set-password');
          resolvingUserIdRef.current = null;
          setIsResolvingRoleRoute(false);
          return;
        }

        persistResolvedRoute(authUser, profile, 'dashboard');
        setCurrentView('dashboard');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      if (['askmyplug', 'gifts', 'my-shipping'].includes(currentView)) {
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }
      
      if (['preloader', 'welcome', 'auth-welcome', 'auth-signup', 'auth-signin'].includes(currentView)) {
        persistResolvedRoute(authUser, profile, 'dashboard');
        setCurrentView('dashboard');
        resolvingUserIdRef.current = null;
        setIsResolvingRoleRoute(false);
        return;
      }

      if (currentView !== 'dashboard') {
        setCurrentView('dashboard');
      }
      persistResolvedRoute(authUser, profile, 'dashboard');
      
      resolvingUserIdRef.current = null;
      setIsResolvingRoleRoute(false);
      return;
    }

    setIsResolvingRoleRoute(false);
    if (currentView === 'askmyplug' || currentView === 'gifts') {
      setCurrentView('auth-signin');
      navigate('/signin', { replace: true });
      return;
    }

    // Not authenticated. If the user came in via a guest-accessible route
    // (dashboard or authentication screens) we keep them there — they can browse as a guest.
    if (initialView && currentView === initialView) {
      return;
    }

    // Otherwise (bare root) fall through to the dashboard.
    if (currentView === 'preloader') {
      const timer = setTimeout(() => {
        setCurrentView('dashboard');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [authLoading, authUser, userProfile, currentView, isResettingPassword, initialView]);

  // The role/profile effect above also handles OAuth sign-ins. A separate
  // dashboard redirect here races its preloader and email-verification views
  // while the session is ready but the profile is still loading.

  // Handle splash screen destination
  useEffect(() => {
    if (splashDestination) {
      if (splashDestination === 'dashboard') {
        if (authUser) {
          if (!initialView || initialView === 'dashboard') {
            setCurrentView('dashboard');
          }
        } else if (!initialView) {
          // Only force auth-welcome on the bare root; guest-accessible routes
          // (dashboard/chat/gifts) keep their requested view.
            setCurrentView('dashboard');
        }
      }
    }
  }, [splashDestination, authUser, initialView]);

  // Automatically prompt profile completion for any logged-in user with incomplete profile
  useEffect(() => {
    if (!authLoading && authUser && userProfile) {
      // Prompt completion if user profile is incomplete
      if (userProfile.user_type === 'customer' && !isProfileComplete(userProfile)) {
        setProfileCompletionData({
          email: authUser.email,
          firstName: userProfile.first_name || "",
          lastName: userProfile.last_name || "",
          user_type: userProfile.user_type || "customer"
        });
        setProfileCompletionOpen(true);
      }
    }
  }, [authLoading, authUser, userProfile]);

  const handleGetStarted = () => {
    setCurrentView('dashboard');
  };

  const handleAuthSuccess = (userData: any) => {
    // Format user data for Dashboard / Vendor component
    const formattedUser = {
      ...userData,
      name: userData.first_name && userData.last_name 
        ? `${userData.first_name} ${userData.last_name}`
        : userData.email?.split('@')[0] || 'User',
      avatar: userData.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userData.email || 'user'}`,
      userType: userData.user_type || userData.userType || 'customer',
      user_type: userData.user_type || userData.userType || 'customer',
      status: userData.status || 'approved'
    };
    
    setUser(formattedUser);

    if (formattedUser.role === 'admin' || formattedUser.user_type === 'admin') {
      setCurrentView('admin-redirect');
      persistResolvedRoute(formattedUser, formattedUser, 'admin-redirect');
      return;
    }

    if (formattedUser.userType === 'vendor' || formattedUser.user_type === 'vendor') {
      setCurrentView('vendor-dashboard');
      persistResolvedRoute(formattedUser, formattedUser, 'vendor-dashboard');
    } else {
      setCurrentView('dashboard');
      persistResolvedRoute(formattedUser, formattedUser, 'dashboard');
    }
  };

  const handleLogout = async () => {
    const guestSafeViews: ViewType[] = ['dashboard'];
    const nextGuestView = guestSafeViews.includes(currentView) ? currentView : 'dashboard';
    try {
      if (authUser?.id) {
        clearCachedRoleRoute(authUser.id);
      }
      await supabase.auth.signOut();
      setUser(null);
      setCurrentView(nextGuestView);
    } catch (error) {
      console.error('Error during logout:', error);
      if (authUser?.id) {
        clearCachedRoleRoute(authUser.id);
      }
      setUser(null);
      setCurrentView(nextGuestView);
    }
  };

  const handleNavigateToAskMyPlug = () => {
    if (!authUser) { navigate('/signin'); return; }
    if (!isOnline) {
      showToast("Connect to the internet and try again.", "error", {
        duration: 5000,
        id: 'chat-offline-block',
      });
      setCurrentView('askmyplug');
      navigate('/chat', { replace: true });
      return;
    }
    setCurrentView('askmyplug');
    navigate('/chat', { replace: true });
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
    navigate('/dashboard', { replace: true });
  };

  const openLabelDialog = async (type: 'cart' | 'wishlist', product: any) => {
    if (!product) return;
    setLabelDialogType(type);
    setLabelDialogItem(product);
    const request = ++labelRequest.current;
    setLabelDialogOptions(type === 'cart' ? LabelService.getCartLabels() : []);
    setLabelDialogOpen(true);

    if (type === 'wishlist') {
      try {
        const userId = authUser?.id || user?.id;
        if (userId) {
          const groups = await OrderService.getWishlistGroups(userId);
          if (request === labelRequest.current) setLabelDialogOptions(groups.map((group) => group.name));
        } else {
          setLabelDialogOptions([]);
        }
      } catch (error) {
        console.error('Failed to load wishlist groups:', error);
        if (request === labelRequest.current) setLabelDialogOptions([]);
      }
    } else {
      setLabelDialogOptions(LabelService.getCartLabels());
    }

  };

  const handleConfirmLabel = async (label: string) => {
    const product = labelDialogItem;
    const type = labelDialogType;
    setLabelDialogOpen(false);
    setLabelDialogType(null);
    setLabelDialogItem(null);

    if (!type || !product || !label.trim()) {
      setLabelDialogType(null);
      setLabelDialogItem(null);
      return;
    }

    void soundService.unlockAudio().catch(() => {});

    const userId = authUser?.id || user?.id;
    if (!userId) {
      toast({ title: 'Not signed in', description: 'Please sign in to continue', variant: 'destructive' });
      setLabelDialogType(null);
      setLabelDialogItem(null);
      return;
    }

    const pid = product.id || product.product_id;
    const actionKey = `${type}:${pid}`;
    if (pendingItemActions.current.has(actionKey)) return;
    pendingItemActions.current.add(actionKey);
    if (type === 'wishlist') setLikedItems(items => items.includes(pid) ? items : [...items, pid]);
    try {
      if (type === 'cart') {
        LabelService.addCartLabel(label);
        const savedItem = await OrderService.addToCart(userId, {
          product_id: product.id || product.product_id,
          product_name: product.name,
          product_category: product.category || product.product_category || null,
          quantity: 1,
          price: product.price,
          selected_attributes: product.selected_attributes,
          selected_size: product.selected_size,
          selected_color: product.selected_color,
          selected_style: product.selected_style,
        });
        setCartItems(items => [...items.filter(item => item.product_id !== pid), savedItem]);
        void soundService.playAddToCartSound().catch(() => {});
        toast({ title: 'Added', description: `${product.name} added to cart under "${label}".` });
      } else {
        const group = await OrderService.findOrCreateWishlistGroup(userId, label);
        await OrderService.addToWishlist(userId, {
          product_id: product.id || product.product_id,
          product_name: product.name,
          product_category: product.category || product.product_category || null,
          wishlist_group_id: group.id,
        });
        void soundService.playLikeSound().catch(() => {});
        toast({ title: 'Liked!', description: `${product.name} added to wishlist "${label}".` });
      }

    } catch (err) {
      if (type === 'wishlist') setLikedItems(items => items.filter(id => id !== pid));
      console.error('Label confirmation error:', err);
      void soundService.playErrorSound().catch(() => {});
      toast({ title: 'Error', description: 'Failed to save your selection.', variant: 'destructive' });
    } finally {
      pendingItemActions.current.delete(actionKey);
    }
  };

  const handleAddToCart = async (product: any) => {
    void soundService.unlockAudio().catch(() => {});
    const userId = authUser?.id || user?.id;
    if (!userId) {
      toast({ title: 'Not signed in', description: 'Please sign in to add items to cart', variant: 'destructive' });
      return;
    }
    const actionKey = `cart:${product.id || product.product_id}`;
    if (pendingItemActions.current.has(actionKey)) return;
    const existing = cartItems.find(ci => (ci.product?.id || ci.product_id) === (product.id || product.product_id));
    if (!existing) {
      void openLabelDialog('cart', product);
      return;
    }
    pendingItemActions.current.add(actionKey);
    setCartItems(items => items.filter(item => item.id !== existing.id));
    try {
      await OrderService.removeFromCart(existing.id);
      void soundService.playRemoveFromCartSound().catch(() => {});
      toast({ title: 'Removed', description: `${product.name} removed from cart.` });
    } catch (err) {
      setCartItems(items => items.some(item => item.id === existing.id) ? items : [...items, existing]);
      console.error('Add to cart error:', err);
      soundService.playErrorSound();
      toast({ title: 'Error', description: 'Failed to update cart', variant: 'destructive' });
    } finally {
      pendingItemActions.current.delete(actionKey);
    }
  };

  const handleToggleLike = async (product: any) => {
    void soundService.unlockAudio().catch(() => {});
    const userId = authUser?.id || user?.id;
    if (!userId) {
      toast({ title: 'Not signed in', description: 'Please sign in to like items', variant: 'destructive' });
      return;
    }

    const pid = typeof product === 'string' ? product : (product?.id || product?.product_id || product?.productId || null);
    if (!pid) {
      console.error('Missing product id for like action', product);
      toast({ title: 'Error', description: 'Product id is missing', variant: 'destructive' });
      return;
    }

    const actionKey = `wishlist:${pid}`;
    if (pendingItemActions.current.has(actionKey)) return;
    if (!likedItems.includes(pid)) {
      void openLabelDialog('wishlist', product);
      return;
    }
    pendingItemActions.current.add(actionKey);
    setLikedItems(items => items.filter(id => id !== pid));
    try {
      await OrderService.removeFromWishlist(userId, pid);
      void soundService.playUnlikeSound().catch(() => {});
      toast({ title: 'Removed', description: `${product.name || 'Item'} removed from wishlist.` });
    } catch (err) {
      setLikedItems(items => items.includes(pid) ? items : [...items, pid]);
      console.error('Toggle like error:', err);
      soundService.playErrorSound();
      toast({ title: 'Error', description: 'Failed to update wishlist', variant: 'destructive' });
    } finally {
      pendingItemActions.current.delete(actionKey);
    }
  };

  const handleViewProduct = (product: any) => {
    setSelectedProduct(product);
    setShowProductDetail(true);
  };

  const handleUserUpdate = (updatedUser: any) => {
    setUser(updatedUser);
  };



  const handleProfileCompletion = async (formData: any) => {
    try {
      // Calculate age from date of birth
      let calculatedAge = null;
      if (formData.dateOfBirth) {
        const birthDate = new Date(formData.dateOfBirth);
        const today = new Date();
        calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          calculatedAge--;
        }
      }

      // Update profile with completed data
      const { error } = await supabase
        .from('profiles')
        .update({
          first_name: formData.firstName,
          last_name: formData.lastName,
          date_of_birth: formData.dateOfBirth,
          age: calculatedAge,
          gender: formData.gender,
          phone_number: formData.phoneNumber,
          location: `${formData.constituency}, ${formData.county}`,
          account_setup_completed: true
        })
        .eq('id', authUser?.id);

      if (error) {
        console.error('Error updating profile:', error);
        toast({
          title: "Error",
          description: "Failed to update profile. Please try again.",
          variant: "destructive"
        });
        return;
      }

      // Close modal and refresh user profile
      setProfileCompletionOpen(false);
      toast({
        title: "Profile Updated!",
        description: "Your profile has been completed successfully.",
      });

      // Refresh the user profile
      if (authUser?.id) {
        const updatedProfile = await UserProfileService.getUserProfile(authUser.id);
        if (updatedProfile) {
          const formattedUser = {
            ...updatedProfile,
            name: updatedProfile.first_name && updatedProfile.last_name 
              ? `${updatedProfile.first_name} ${updatedProfile.last_name}`
              : updatedProfile.email?.split('@')[0] || 'User',
            avatar: updatedProfile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${updatedProfile.email || 'user'}`,
            userType: updatedProfile.user_type || 'customer',
            status: updatedProfile.status || 'approved'
          };
          setUser(formattedUser);
        }
      }
    } catch (error) {
      console.error('Error completing profile:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleNavigateToGifts = () => {
    if (!authUser) { navigate('/signin'); return; }
    if (!isOnline) {
      showToast("Connect to the internet and try again.", "error", {
        duration: 5000,
        id: 'gifts-offline-block',
      });
      setCurrentView('gifts');
      navigate('/gifts', { replace: true });
      return;
    }
    setCurrentView('gifts');
    navigate('/gifts', { replace: true });
  };

  const handleSwitchToVendor = () => {
    if (user?.user_type === 'vendor' || user?.userType === 'vendor') {
      setCurrentView('vendor-dashboard');
      navigate('/vendor/dashboard', { replace: true });
      return;
    }
    toast({ title: 'Vendor dashboard unavailable', description: 'Your account must have the vendor role.' });
  };

  const handleSwitchToCustomer = () => {
    setCurrentView('dashboard');
    navigate('/dashboard', { replace: true });
  };


  const handleRefreshApprovalStatus = async () => {
    if (user?.id) {
      try {
        const profile = await UserProfileService.getUserProfile(user.id);
        if (profile) {
          const formattedUser = {
            ...profile,
            name: profile.first_name && profile.last_name 
              ? `${profile.first_name} ${profile.last_name}`
              : profile.email?.split('@')[0] || 'User',
            avatar: profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.email || 'user'}`,
            userType: profile.user_type || 'customer',
            status: profile.status || 'approved'
          };
          
          setUser(formattedUser);
          
          if (formattedUser.userType === 'vendor') {
            if (formattedUser.status === 'approved') {
              setCurrentView('vendor-dashboard');
              toast({
                title: 'Application Approved!',
                description: 'Welcome to the vendor dashboard!',
              });
            } else if (formattedUser.status === 'rejected') {
              setRejectionReason(profile.rejection_reason || '');
              setCurrentView('rejected-application');
            } else {
              // Still pending
              toast({
                title: 'Still Pending',
                description: 'Your application is still under review.',
              });
            }
          }
        }
      } catch (error) {
        console.error('Error refreshing approval status:', error);
        toast({
          title: 'Error',
          description: 'Failed to check approval status.',
          variant: 'destructive',
        });
      }
    }
  };

  const handleForgotPassword = () => {
    setCurrentView('forgot-password-otp');
  };

  const isProfileComplete = (profile: any) => {
    return profile && profile.first_name && profile.last_name && profile.location && profile.gender && profile.phone_number;
  };

  const onGoogleAuthSuccess = async (email: string) => {
    // Fetch user profile by email
    const profile = await UserProfileService.getUserProfileByEmail(email);
    if (!profile || !isProfileComplete(profile)) {
      // For new Google users, create a basic profile structure
      const basicProfile = profile || {
        email: email,
        first_name: '',
        last_name: '',
        user_type: 'customer'
      };
      setProfileCompletionData(basicProfile);
      setProfileCompletionOpen(true);
    } else {
      handleAuthSuccess(profile);
    }
  };

  const handleProfileComplete = async (data: any) => {
    try {
      // Update user profile with hierarchical location data
      if (profileCompletionData && profileCompletionData.id) {
        await UserProfileService.updateUserProfile(profileCompletionData.id, {
          first_name: data.firstName,
          last_name: data.lastName,
          location: `${data.constituency}, ${data.county}`, // Keep old format for compatibility
          gender: data.gender,
          phone_number: data.phoneNumber,
          // New hierarchical location fields
          county: data.county,
          constituency: data.constituency,
          ward: data.ward || null,
          whatsapp_number: data.phoneNumber // Use phone number as WhatsApp number initially
        });
        // Fetch updated profile
        const updated = await UserProfileService.getUserProfileByEmail(profileCompletionData.email);
        setProfileCompletionOpen(false);
        handleAuthSuccess(updated);
      } else {
        // For new users without a profile ID, create a formatted user object
        const newUser = {
          email: profileCompletionData.email,
          first_name: data.firstName,
          last_name: data.lastName,
          location: `${data.constituency}, ${data.county}`,
          gender: data.gender,
          phone_number: data.phoneNumber,
          user_type: 'customer',
          // New hierarchical location fields
          county: data.county,
          constituency: data.constituency,
          ward: data.ward || null,
          whatsapp_number: data.phoneNumber
        };
        setProfileCompletionOpen(false);
        handleAuthSuccess(newUser);
      }
    } catch (error) {
      console.error('Error completing profile:', error);
      // Fallback: create a basic user object
      const fallbackUser = {
        email: profileCompletionData.email,
        first_name: data.firstName,
        last_name: data.lastName,
        user_type: 'customer'
      };
      setProfileCompletionOpen(false);
      handleAuthSuccess(fallbackUser);
    }
  };

  // Load cart and wishlist when user is available
  useEffect(() => {
    const loadCartAndWishlist = async () => {
      const userId = authUser?.id || user?.id;
      if (!userId) return;
      try {
        const items = await OrderService.getCartItems(userId);
        setCartItems(items);
      } catch (err) {
        console.error('Failed to load cart items:', err);
      }
      try {
        const wishlist = await OrderService.getWishlistItems(userId);
        setLikedItems(wishlist.map((w: any) => w.product_id));
      } catch (err) {
        console.error('Failed to load wishlist items:', err);
      }
    };
    loadCartAndWishlist();
  }, [authUser, user]);

  const cachedRoleForRender = authUser?.id ? getCachedRoleRoute(authUser.id) : null;
  const welcomeBackName = authUser
    ? buildDisplayName(authUser, userProfile, cachedRoleForRender?.name)
    : 'there';

  const handleRetryRoleVerification = async () => {
    window.location.reload();
  };

  if (currentView === 'preloader' && authLoading && !initialView && !isRefresh) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
          <div className="text-center max-w-md">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500 mx-auto mb-4"></div>
            <h2 className="text-xl font-semibold mb-2">Welcome back{authUser ? `, ${welcomeBackName}` : ''}</h2>
            <p className="text-sm text-muted-foreground">
              Kindly wait as we redirect you{authUser?.email ? ` for ${authUser.email}` : ''}.
            </p>
          </div>
        </div>
      </>
    );
  }



  return (
    <>
      <div className="min-h-screen bg-background text-foreground relative">
        <Suspense fallback={<Preloader />}>
          {currentView === 'preloader' && <Preloader />}
          {currentView === 'welcome' && <Welcome onGetStarted={handleGetStarted} />}
          {currentView === 'auth-welcome' && (
            <AuthWelcome 
              onClose={() => setCurrentView('welcome')}
              onAuthSuccess={handleAuthSuccess}
              onNavigateToSignIn={() => setCurrentView('auth-signin')}
              onNavigateToSignUp={() => setCurrentView('auth-signup')}
              onNavigateToVendorSignUp={() => setCurrentView('auth-signup')}
              onGoogleAuthSuccess={onGoogleAuthSuccess}
            />
          )}
          {currentView === 'auth-signup' && (
            <AuthSignUp 
              onClose={() => setCurrentView('dashboard')}
              onAuthSuccess={handleAuthSuccess}
            />
          )}
          {currentView === 'auth-signin' && (
            <AuthSignIn 
              onClose={() => setCurrentView('dashboard')}
              onAuthSuccess={handleAuthSuccess}
              onForgotPassword={handleForgotPassword}
            />
          )}
          {currentView === 'dashboard' && (
            (user?.user_type === 'vendor' || user?.userType === 'vendor') ? (
              <VendorDashboard 
                user={user} 
                onLogout={handleLogout}
                onSwitchToCustomer={handleSwitchToCustomer}
              />
            ) : (
              <Dashboard 
                user={user} 
                onLogout={handleLogout} 
                onNavigateToAskMyPlug={handleNavigateToAskMyPlug}
                onNavigateToGifts={handleNavigateToGifts}
                onSwitchToVendor={handleSwitchToVendor}
                onUserUpdate={handleUserUpdate}
                onAddToCart={handleAddToCart}
                onToggleLike={handleToggleLike}
                onNavigateToSignIn={() => setCurrentView('auth-signin')}
                onNavigateToSignUp={() => setCurrentView('auth-signup')}
                cartItems={cartItems}
                likedItems={likedItems}
                onOpenCart={() => setShowChatCart(true)}
              />
            )
          )}
          {currentView === 'vendor-dashboard' && (
            user ? (
              <VendorDashboard 
                user={user} 
                onLogout={handleLogout}
                onSwitchToCustomer={handleSwitchToCustomer}
              />
            ) : (
              <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
                  <p className="text-gray-600">Loading vendor dashboard...</p>
                </div>
              </div>
            )
          )}
          {currentView === 'vendor-application' && (
            <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
              <VendorApplicationForm
                userId={user?.id || authUser?.id}
                onComplete={() => setCurrentView('vendor-training')}
              />
            </div>
          )}
          {currentView === 'vendor-training' && (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
              <VendorTraining
                userId={user?.id || authUser?.id}
                onComplete={() => setCurrentView('pending-approval')}
              />
            </div>
          )}
          {currentView === 'pending-approval' && (
            <PendingApproval 
              user={user} 
              onLogout={handleLogout}
              onRefresh={handleRefreshApprovalStatus}
            />
          )}
          {currentView === 'rejected-application' && (
            <RejectedApplication 
              user={user} 
              onLogout={handleLogout}
              rejectionReason={rejectionReason}
            />
          )}
          {currentView === 'askmyplug' && authUser && (
            isOnline ? (
              <AskMyPlug
                user={user}
                onBack={handleBackToDashboard}
                onAddToCart={handleAddToCart}
                onToggleLike={handleToggleLike}
                onViewProduct={handleViewProduct}
                likedItems={likedItems}
                cartItems={cartItems}
                onOpenCart={() => setShowChatCart(true)}
                maxChats={100}
                onUpgrade={() => {}}
                onNavigateToSignIn={() => setCurrentView('auth-signin')}
                onNavigateToSignUp={() => setCurrentView('auth-signup')}
              />
            ) : (
              <OfflineSection onRetry={handleNavigateToAskMyPlug} />
            )
          )}
          {currentView === 'gifts' && authUser && (
            isOnline ? (
              <GiftsSection
                user={user}
                onBack={handleBackToDashboard}
                onAddToCart={handleAddToCart}
                onToggleLike={handleToggleLike}
                onViewProduct={handleViewProduct}
                likedItems={likedItems}
                cartItems={cartItems}
                onNavigateToSignIn={() => setCurrentView('auth-signin')}
                onNavigateToSignUp={() => setCurrentView('auth-signup')}
              />
            ) : (
              <OfflineSection onRetry={handleNavigateToGifts} />
            )
          )}
          {currentView === 'my-shipping' && (
            <MyShipping />
          )}
          {currentView === 'admin-redirect' && (
            <AdminRedirectMessage onLogout={handleLogout} />
          )}
          
          {/* Profile Completion Modal */}
          {profileCompletionOpen && (
            <ProfileCompletionModal
              isOpen={profileCompletionOpen}
              initialData={profileCompletionData}
              onComplete={handleProfileCompletion}
              onClose={() => setProfileCompletionOpen(false)}
            />
          )}
          {currentView === 'forgot-password-otp' && (
            <ForgotPasswordOTP
              onBack={() => setCurrentView('auth-signin')}
              onResetSuccess={() => {
                console.log('OTP verified, locking password reset flow');
                setIsResettingPassword(true);
                setCurrentView('set-password');
              }}
            />
          )}
          {currentView === 'set-password' && (
            <SetPassword
              onPasswordSet={() => {
                console.log('Password set, unlocking and navigating to dashboard');
                setIsResettingPassword(false);
                setCurrentView('dashboard');
              }}
            />
          )}
          {currentView === 'verify-code' && (
            <OTPVerification
              email={authUser?.email || ''}
              onBack={handleLogout}
              onVerificationSuccess={() => {
                setCurrentView('dashboard');
              }}
              onResendCode={async () => {
                if (authUser?.email) {
                  const { error } = await signInWithOtp(authUser.email);
                  if (error) throw error;
                }
              }}
            />
          )}
          <CartModal
            isOpen={showChatCart}
            onClose={() => setShowChatCart(false)}
            user={user}
            cartItems={cartItems}
            onRemoveFromCart={async (cartItemId) => {
              await OrderService.removeFromCart(cartItemId);
              const userId = authUser?.id || user?.id;
              if (!userId) return;
              const items = await OrderService.getCartItems(userId);
              setCartItems(items);
            }}
            onUpdateQuantity={async (cartItemId, quantity) => {
              await OrderService.updateCartItem(cartItemId, quantity);
              const userId = authUser?.id || user?.id;
              if (!userId) return;
              const items = await OrderService.getCartItems(userId);
              setCartItems(items);
            }}
          />
          <LabelSelectionDialog
            isOpen={labelDialogOpen}
            actionType={labelDialogType || 'cart'}
            itemName={labelDialogItem?.name}
            existingLabels={labelDialogOptions}
            onClose={() => setLabelDialogOpen(false)}
            onConfirm={handleConfirmLabel}
          />
        </Suspense>
      </div>
    </>
  );
};

export default Index;
