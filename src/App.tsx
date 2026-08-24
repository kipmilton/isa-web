
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { VendorProvider } from "@/contexts/VendorContext";
import { ConfettiProvider } from "@/contexts/ConfettiContext";
import AuthGuard from "./components/auth/AuthGuard";
import LocationTracker from "./components/LocationTracker";
import { SoundProvider } from "@/contexts/SoundContext";
import AuthDialog from "./components/auth/AuthDialog";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { UserProfileProvider } from "@/contexts/UserProfileContext";
import Index from "./pages/Index";
import { PolicyModalProvider } from '@/contexts/PolicyModalContext';
import LegalConsentGate from '@/components/legal/LegalConsentGate';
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

const App = () => {
  const { showAuthModal, closeAuthModal } = useAuthModal();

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
                  <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/vendors" element={<Vendors />} />
                      <Route path="/vendor" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}
                            guestTeaser={{
                              pageTitle: 'Vendor Dashboard | MyPlug - Manage Your Online Store',
                              metaDescription: "Run your MyPlug store from one dashboard. Track real-time sales, manage inventory, respond to customers, and grow your business across Kenya.",
                              h1: 'Your Business, Fully in Control — The MyPlug Vendor Dashboard',
                              body: 'The MyPlug Vendor Dashboard is the central hub where merchants track sales in real time, manage product inventory, and communicate directly with customers — all from one place. Whether you\'re a first-time seller or scaling an established business, our tools are built to help you grow faster across Kenya. Join hundreds of active vendors already using MyPlug to run their shops smarter.',
                              ctaText: 'Sign In to Manage Your Store',
                              canonical: 'https://www.myplug.co.ke/vendor'
                            }}>
                            <VendorDashboard />
                          </AuthGuard>
                        </>
                      } />

                      <Route path="/chat" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']} 
                            guestTeaser={{
                              pageTitle: 'Ask MyPlug - Shop Through Chat | MyPlug.co.ke',
                              metaDescription: "Chat your way to your next purchase with Ask MyPlug. Describe what you need, get instant vendor suggestions, and checkout — all inside a conversation.",
                              h1: 'Meet MyPlug — The Smarter Way to Shop Through Chat',
                              body: 'Ask MyPlug is a conversational way of shopping that lets customers describe exactly what they\'re looking for and instantly receive matched products from local vendors. Instead of browsing endless pages, simply chat your request and get curated suggestions in seconds. When you\'re ready, checkout happens seamlessly inside the same conversation — no page-jumping required.',
                              ctaText: 'Sign In to Start shopping',
                              canonical: 'https://www.myplug.co.ke/chat'
                            }}>
                            <Chat />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />
                      <Route path="/gift" element={
                        <WaitlistGuard>
                          <AuthGuard requireAuth={true} allowedUserTypes={['customer']}
                            guestTeaser={{
                              pageTitle: 'Gift Ideas for Loved Ones | MyPlug Gifting',
                              metaDescription: "Find the perfect gift for someone special with MyPlug's smart gifting program. Get personalized suggestions based on their interests, age, and your budget.",
                              h1: 'The Thoughtful Way to Gift — Personalized Suggestions for Every Loved One',
                              body: "MyPlug's gifting program takes the guesswork out of finding the perfect present by suggesting curated gifts tailored to your recipient's personality and your budget. Whether it's a birthday, anniversary, or just because — our smart recommendations pull from hundreds of local vendors so every gift feels personal. Sign in to save wishlists, track gift orders, and send directly to your loved one's door.",
                              ctaText: 'Sign In to Find the Perfect Gift',
                              canonical: 'https://www.myplug.co.ke/gift'
                            }}>
                            <Gift />
                          </AuthGuard>
                        </WaitlistGuard>
                      } />

                      <Route path="/help-center" element={<HelpCenter />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/terms-of-service" element={<TermsPage />} />
                      <Route path="/app-support" element={<AppSupportPage />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/earth/*" element={<Earth />} />
                      <Route path="/vendor-dashboard" element={
                        <>
                          <AuthGuard requireAuth={true} allowedUserTypes={['vendor']} allowedVendorStatuses={['approved']}
                            guestTeaser={{
                              pageTitle: 'Vendor Dashboard | MyPlug - Manage Your Online Store',
                              metaDescription: "Run your MyPlug store from one dashboard. Track real-time sales, manage inventory, respond to customers, and grow your business across Kenya.",
                              h1: 'Your Business, Fully in Control — The MyPlug Vendor Dashboard',
                              body: 'The MyPlug Vendor Dashboard is the central hub where merchants track sales in real time, manage product inventory, and communicate directly with customers — all from one place. Whether you\'re a first-time seller or scaling an established business, our tools are built to help you grow faster across Kenya. Join hundreds of active vendors already using MyPlug to run their shops smarter.',
                              ctaText: 'Sign In to Manage Your Store',
                              canonical: 'https://www.myplug.co.ke/vendor-dashboard'
                            }}>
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
                      <Route path="/auth" element={<Auth />} />
                      <Route path="/auth/callback" element={<AuthCallback />} />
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
                    <AuthDialog open={showAuthModal} onOpenChange={closeAuthModal} />
                  </PolicyModalProvider>
              </TooltipProvider>
            </UserProfileProvider>
          </SoundProvider>
        </ConfettiProvider>
      </VendorProvider>
      <Analytics />
    </QueryClientProvider>
  );
};

export default App;
