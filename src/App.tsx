
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { VendorProvider } from "@/contexts/VendorContext";
import { ConfettiProvider } from "@/contexts/ConfettiContext";
import AuthGuard from "./components/auth/AuthGuard";
import LocationTracker from "./components/LocationTracker";
import { SoundProvider } from "@/contexts/SoundContext";
import { UserProfileProvider } from "@/contexts/UserProfileContext";
import Index from "./pages/Index";
import { PolicyModalProvider } from '@/contexts/PolicyModalContext';
import LegalConsentGate from '@/components/legal/LegalConsentGate';
import Vendors from "./pages/Vendors";
import VendorSignup from "./pages/VendorSignup";
import Chat from "./pages/Chat";
import Gift from "./pages/Gift";
import Admin from "./pages/Admin";
import Earth from "./pages/Earth";
import VendorDashboard from "./pages/VendorDashboard";
import VendorStatus from "./components/vendor/VendorStatus";
import VendorRejection from "./pages/VendorRejection";
import MyOrders from "./pages/MyOrders";
import NotFound from "./pages/NotFound";
import ShopDashboard from "./pages/ShopDashboard";
import ProductDetail from "./pages/ProductDetail";
import AuthCallback from "./pages/AuthCallback";
import DeliveryDashboard from "./pages/DeliveryDashboard";
import DeliveryPending from "./pages/DeliveryPending";
import DeliveryRejection from "./pages/DeliveryRejection";
import Shipping from "./pages/Shipping";
import Profile from "./pages/Profile";
import CustomerPremium from "./components/customer/CustomerPremium";
import VendorSubscription from "./components/vendor/VendorSubscription";
import { analytics, initializeAnalytics } from "@/services/analyticsService";
import VendorOnboarding from "./pages/VendorOnboarding";
import VendorOrderDetailPage from "./pages/VendorOrderDetail";
import SharedContentPage from "./pages/SharedContent";
import HelpCenter from "./pages/HelpCenter";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import TermsPage from "./pages/TermsPage";
import AppSupportPage from "./pages/AppSupportPage";
import EmailVerification from "./pages/EmailVerification";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import VerifyReset from "./pages/VerifyReset";
import SetNewPassword from "./pages/SetNewPassword";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailed from "./pages/PaymentFailed";
import Waitlist from "./pages/Waitlist";
import Signup from "./pages/Signup";
import Auth from "./pages/Auth";
import WaitlistGuard from "./components/auth/WaitlistGuard";
import CustomerPreviewNav from "./components/auth/CustomerPreviewNav";
import PromoLanding from "./pages/PromoLanding";
import MobileAppPrompt from "./components/MobileAppPrompt";

const queryClient = new QueryClient();

const GATracker = () => {
  const location = useLocation();
  useEffect(() => {
    initializeAnalytics();
    analytics.trackPageView(location.pathname);
    const onConsent = () => analytics.trackPageView(location.pathname);
    window.addEventListener('myplug:analytics-consent', onConsent);
    return () => window.removeEventListener('myplug:analytics-consent', onConsent);
  }, [location.pathname]);
  return null;
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <VendorProvider>
        <ConfettiProvider>
          <SoundProvider>
            <UserProfileProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <LocationTracker />
                <GATracker />
                <PolicyModalProvider>
                  <LegalConsentGate />
                  <CustomerPreviewNav />
                  <MobileAppPrompt />
                  <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/vendors" element={<Vendors />} />
                      <Route path="/vendor-signup" element={<VendorSignup />} />
                      <Route path="/vendor" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                            <VendorDashboard />
                          </AuthGuard>
                        </>
                      } />

                      <Route path="/chat" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={false} allowedUserTypes={['customer']}>
                            <Chat />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/gift" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={false} allowedUserTypes={['customer']}>
                            <Gift />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />

                      <Route path="/help-center" element={<HelpCenter />} />
                      <Route path="/privacy" element={<PrivacyPolicyPage />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/terms-of-service" element={<TermsPage />} />
                      <Route path="/app-support" element={<AppSupportPage />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/earth/*" element={<Earth />} />
                      <Route path="/vendor-dashboard" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                            <VendorDashboard />
                          </AuthGuard>
                        </>
                      } />
                      <Route path="/vendor-order/:orderId" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                            <VendorOrderDetailPage />
                          </AuthGuard>
                        </>
                      } />
                      <Route path="/vendor-status" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['pending']}>
                          <VendorStatus />
                        </AuthGuard>
                      } />
                      <Route path="/vendor-onboarding" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['pending']}>
                            <VendorOnboarding />
                          </AuthGuard>
                        </>
                      } />
                      <Route path="/vendor-rejection" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['rejected']}>
                          <VendorRejection />
                        </AuthGuard>
                      } />
                      <Route path="/vendor-subscription" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                            <VendorSubscription />
                          </AuthGuard>
                        </>
                      } />

                      <Route path="/shop" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={false} allowedUserTypes={['customer']}>
                            <ShopDashboard />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/products/*" element={
                        <AuthGuard requireAuth={false}><ProductDetail /></AuthGuard>
                      } />
                      <Route path="/product/:productId" element={
                        <AuthGuard requireAuth={false}>
                          <ProductDetail />
                        </AuthGuard>
                      } />
                      <Route path="/my-orders" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                            <MyOrders />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/signin" element={<Auth />} />
                      <Route path="/auth" element={<Navigate to="/signin" replace />} />
                      <Route path="/auth/callback" element={<AuthCallback />} />
                      <Route path="/callback" element={<AuthCallback />} />
                      <Route path="/auth/verify" element={<EmailVerification />} />
                      <Route path="/auth/reset-password" element={<ResetPassword />} />
                      <Route path="/verify" element={<VerifyEmail />} />
                      <Route path="/verify-reset" element={<VerifyReset />} />
                      <Route path="/set-new-password" element={<SetNewPassword />} />
                      <Route path="/signup" element={<Signup />} />
                      <Route path="/dashboard" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                            <ShopDashboard />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/delivery-dashboard" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['delivery']}>
                          <DeliveryDashboard />
                        </AuthGuard>
                      } />
                      <Route path="/delivery-pending" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['delivery']}>
                          <DeliveryPending />
                        </AuthGuard>
                      } />
                      <Route path="/delivery-rejection" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['delivery']}>
                          <DeliveryRejection />
                        </AuthGuard>
                      } />
                      <Route path="/shipping" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                            <Shipping />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/profile" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                            <Profile />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/premium" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                            <CustomerPremium />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/shared/:shareCode" element={<SharedContentPage />} />
                      <Route path="/promo/:campaign" element={<PromoLanding />} />
                      <Route path="/payment/callback" element={<PaymentSuccess />} />
                      <Route path="/payment/success" element={<PaymentSuccess />} />
                      <Route path="/payment/failed" element={<PaymentFailed />} />
                      <Route path="/waitlist" element={
                        <AuthGuard requireAuth={true} allowedUserTypes={['customer', 'vendor', 'admin', 'delivery']}>
                          <Waitlist />
                        </AuthGuard>
                      } />

                      {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </PolicyModalProvider>
              </TooltipProvider>
            </UserProfileProvider>
          </SoundProvider>
        </ConfettiProvider>
      </VendorProvider>
    </QueryClientProvider>
  );
};

export default App;
