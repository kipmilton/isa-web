
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { VendorProvider } from "@/contexts/VendorContext";
import { ConfettiProvider } from "@/contexts/ConfettiContext";
import AuthGuard from "./components/auth/AuthGuard";
import { SoundProvider } from "@/contexts/SoundContext";
import Index from "./pages/Index";
import { PolicyModalProvider } from '@/contexts/PolicyModalContext';
import Vendors from "./pages/Vendors";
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
import { Analytics } from "@vercel/analytics/react";
import VendorOnboarding from "./pages/VendorOnboarding";
import VendorOrderDetailPage from "./pages/VendorOrderDetail";
import SharedContentPage from "./pages/SharedContent";
import HelpCenter from "./pages/HelpCenter";
import EmailVerification from "./pages/EmailVerification";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import VerifyReset from "./pages/VerifyReset";
import SetNewPassword from "./pages/SetNewPassword";

const queryClient = new QueryClient();

const GATracker = () => {
  const location = useLocation();
  useEffect(() => {
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("config", "G-T2X6NTDCL6", {
        page_path: location.pathname + location.search,
      });
    }
  }, [location.pathname, location.search]);
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <VendorProvider>
      <ConfettiProvider>
        <SoundProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
          <GATracker />
          <PolicyModalProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/gift" element={<Gift />} />
            <Route path="/help-center" element={<HelpCenter />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/earth/*" element={<Earth />} />
            <Route path="/vendor-dashboard" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                <VendorDashboard />
              </AuthGuard>
            } />
            <Route path="/vendor-order/:orderId" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                <VendorOrderDetailPage />
              </AuthGuard>
            } />
            <Route path="/vendor-status" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['pending']}>
                <VendorStatus />
              </AuthGuard>
            } />
            <Route path="/vendor-onboarding" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['pending']}>
                <VendorOnboarding />
              </AuthGuard>
            } />
            <Route path="/vendor-rejection" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['rejected']}>
                <VendorRejection />
              </AuthGuard>
            } />
            <Route path="/vendor-subscription" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}>
                <VendorSubscription />
              </AuthGuard>
            } />
            <Route path="/shop" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <ShopDashboard />
              </AuthGuard>
            } />
            <Route path="/product/:productId" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <ProductDetail />
              </AuthGuard>
            } />
            <Route path="/my-orders" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <MyOrders />
              </AuthGuard>
            } />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/verify" element={<EmailVerification />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
            <Route path="/verify" element={<VerifyEmail />} />
            <Route path="/verify-reset" element={<VerifyReset />} />
            <Route path="/set-new-password" element={<SetNewPassword />} />
            <Route path="/dashboard" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <ShopDashboard />
              </AuthGuard>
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
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <Shipping />
              </AuthGuard>
            } />
            <Route path="/profile" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <Profile />
              </AuthGuard>
            } />
            <Route path="/premium" element={
              <AuthGuard requireAuth={true} allowedUserTypes={['customer']}>
                <CustomerPremium />
              </AuthGuard>
            } />
            <Route path="/shared/:shareCode" element={<SharedContentPage />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </PolicyModalProvider>
        </BrowserRouter>
        </TooltipProvider>
        </SoundProvider>
      </ConfettiProvider>
    </VendorProvider>
    <Analytics />
  </QueryClientProvider>
);

export default App;
