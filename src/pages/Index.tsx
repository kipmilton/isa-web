// @ts-nocheck
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePolicyModal } from '@/contexts/PolicyModalContext';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import TryFreeDialog from "@/components/TryFreeDialog";
import { Link, useNavigate } from "react-router-dom";
import { MessageCircle, Search, ShoppingBag, Smartphone, Apple, Play, Quote, Star, Gift, Home, Menu, X, Mail, Phone, MapPin, Facebook, Twitter, Instagram } from "lucide-react";
import AuthDialog from "@/components/auth/AuthDialog";
import DeliverySignupDialog from "@/components/auth/DeliverySignupDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { TrendingPostsService, TrendingPost } from "@/services/trendingPostsService";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { generateOrganizationSchema, generateWebsiteSchema, generateFAQSchema } from "@/utils/seo/schemaMarkup";
import UserReviews from "@/components/homepage/UserReviews";
import safeSessionStorage from "@/lib/safeSessionStorage";
import safeStorage from "@/lib/safeStorage";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app";
const APP_STORE_URL = "https://apps.apple.com/us/app/myplug-shop-through-chat/id6762205728";

const Index = () => {
  const { user, loading } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [authType, setAuthType] = useState<'customer' | 'vendor'>('customer');
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [showTryFreeDialog, setShowTryFreeDialog] = useState(false);
  const [showDeliverySignup, setShowDeliverySignup] = useState(false);
  const vendorsRef = useRef<HTMLElement>(null);
  // Terms handled via global policy modal
  const [authDefaultVendor, setAuthDefaultVendor] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trendingPosts, setTrendingPosts] = useState<TrendingPost[]>([]);
  const [trendingPostsLoading, setTrendingPostsLoading] = useState(true);
  const navigate = useNavigate();
  const { openPolicy } = usePolicyModal();

  // Check for rejected vendors and delivery users on page load
  useEffect(() => {
    const redirectAuthFlows = () => {
      if (typeof window === 'undefined') return false;
      const hash = window.location.hash?.replace(/^#/, '') || '';
      const hashParams = new URLSearchParams(hash);
      const searchParams = new URLSearchParams(window.location.search || '');

      const type = hashParams.get('type') || searchParams.get('type');
      const hasAccessToken = hashParams.has('access_token') || hashParams.has('refresh_token');
      const hasCode = searchParams.has('code');

      if (type === 'recovery' || (hasAccessToken && type === 'recovery')) {
        navigate(
          {
            pathname: '/auth/reset-password',
            search: window.location.search || '',
            hash: window.location.hash || ''
          },
          { replace: true }
        );
        return true;
      }

      if (type === 'signup' || type === 'email' || (hasCode && (type === 'signup' || type === 'email'))) {
        navigate(
          {
            pathname: '/auth/verify',
            search: window.location.search || '',
            hash: window.location.hash || ''
          },
          { replace: true }
        );
        return true;
      }

      return false;
    };

    const checkUserStatus = async () => {
      try {
        if (!safeStorage.isAvailable()) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', user.id)
            .single();
          
          if (profile?.user_type === 'vendor' && profile.status === 'rejected') {
            navigate('/vendor-rejection');
          } else if (profile?.user_type === 'delivery') {
            console.log('Index - Delivery user detected, checking status...');
            // Check delivery personnel status
            const { data: deliveryProfile, error: deliveryError } = await supabase
              .from('delivery_personnel')
              .select('status')
              .eq('user_id', user.id)
              .single();

            console.log('Index - Delivery profile:', deliveryProfile);
            console.log('Index - Delivery error:', deliveryError);

            if (!deliveryError && deliveryProfile) {
              console.log('Index - Delivery status:', deliveryProfile.status);
              if (deliveryProfile.status === 'approved') {
                console.log('Index - Redirecting to delivery dashboard');
                navigate('/delivery-dashboard');
              } else if (deliveryProfile.status === 'rejected') {
                console.log('Index - Redirecting to delivery rejection');
                navigate('/delivery-rejection');
              } else {
                console.log('Index - Redirecting to delivery pending');
                navigate('/delivery-pending');
              }
            } else {
              console.log('Index - Delivery profile not found, redirecting to pending');
              // Fallback to pending if delivery profile not found
              navigate('/delivery-pending');
            }
          }
        }
      } catch (error) {
        console.error('Error checking user status:', error);
      }
    };

    // Only run redirect flows and trending posts on initial mount
    if (!redirectAuthFlows()) {
      loadTrendingPosts();
    }
  }, []);

  // Check user status when user or loading state changes
  useEffect(() => {
    // Skip if still loading or no user
    if (loading) return;
    if (!user) return;

    const checkUserStatus = async () => {
      try {
        if (!safeStorage.isAvailable()) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('user_type, status')
          .eq('id', user.id)
          .single();
        
        if (profile?.user_type === 'vendor' && profile.status === 'rejected') {
          navigate('/vendor-rejection', { replace: true });
        } else if (profile?.user_type === 'delivery') {
          console.log('Index - Delivery user detected, checking status...');
          const { data: deliveryProfile, error: deliveryError } = await supabase
            .from('delivery_personnel')
            .select('status')
            .eq('user_id', user.id)
            .single();

          if (!deliveryError && deliveryProfile) {
            console.log('Index - Delivery status:', deliveryProfile.status);
            if (deliveryProfile.status === 'approved') {
              navigate('/delivery-dashboard', { replace: true });
            } else if (deliveryProfile.status === 'rejected') {
              navigate('/delivery-rejection', { replace: true });
            } else {
              navigate('/delivery-pending', { replace: true });
            }
          } else {
            navigate('/delivery-pending', { replace: true });
          }
        }
      } catch (error) {
        console.error('Error checking user status:', error);
      }
    };

    checkUserStatus();
  }, [user, loading, navigate]);

  const handleThemeToggle = () => {
    setIsDarkTheme(!isDarkTheme);
    document.documentElement.classList.toggle("dark");
  };

  const loadTrendingPosts = async () => {
    try {
      const { data, error } = await TrendingPostsService.getActivePosts();
      if (error) throw error;
      setTrendingPosts(data || []);
    } catch (error) {
      console.error('Error loading trending posts:', error);
    } finally {
      setTrendingPostsLoading(false);
    }
  };

  const handleTryFree = () => {
    // Guests should see the SEO-friendly Ask MyPlug teaser; signed-in users go to SPA chat
    window.location.href = '/ask-myplug';
  };

  const handleSignIn = () => {
    navigate('/auth');
  };

  const handleVendorSignUp = () => {
    navigate('/auth');
  };

  const handleVendorSignIn = () => {
    navigate('/auth');
  };

  const handleDeliverySignup = () => {
    setShowDeliverySignup(true);
  };

  const handleShopOnWeb = () => {
    // Allow guests to view the shop dashboard (with limited features) and signed-in users continue as before
    navigate('/shop');
  };

  const handleTryMyPlug = () => {
    if (user) {
      navigate('/chat');
    } else {
      // For guests, send to static Ask MyPlug teaser (server-served 200)
      window.location.href = '/chat';
    }
  };

  const handleGiftSomeone = () => {
    if (user) {
      navigate('/gift');
    } else {
      // Send guests to the static gift teaser
      window.location.href = '/gift';
    }
  };

  const handleOpenHelp = () => {
    navigate('/help-center');
  };

  const scrollToVendors = () => {
    vendorsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // SEO for homepage
  useSEO({
    title: PAGE_SEO.home.title,
    description: PAGE_SEO.home.description,
    keywords: PAGE_SEO.home.keywords,
    url: 'https://www.myplug.co.ke/',
    schema: [
      generateOrganizationSchema(),
      generateWebsiteSchema(),
      generateFAQSchema()
    ]
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white">
      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <img src="/isa-uploads/ea738f8c-13db-4727-a9cd-4e4770a84d3b.png" alt="MyPlug Logo" className="h-10 w-10" />
              <span className="text-2xl font-bold text-gray-800">MyPlug</span>
            </div>
            {/* Desktop Nav */}
            <div className="hidden md:flex items-center space-x-6">
              <button 
                onClick={handleTryMyPlug}
                className="text-gray-600 hover:text-orange-600 transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Ask MyPlug
              </button>
              <a href="#how-it-works" className="text-gray-600 hover:text-orange-600 transition-colors">How it Works</a>
              <a href="#trending" className="text-gray-600 hover:text-orange-600 transition-colors">Trending</a>
              <button 
                onClick={handleGiftSomeone}
                className="flex items-center text-gray-600 hover:text-orange-600 transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                <Gift className="h-4 w-4 mr-1" />
                Gift Someone
              </button>
              <button onClick={handleOpenHelp} className="text-gray-600 hover:text-orange-600 transition-colors bg-transparent border-none p-0 m-0 cursor-pointer">
                Help
              </button>
              <Button 
                onClick={() => navigate('/auth')} 
                variant="outline" 
                className="border-green-500 text-green-600 hover:bg-green-50"
              >
                Join as Vendor
              </Button>
              <Button onClick={handleSignIn} variant="outline" className="border-orange-500 text-orange-600 hover:bg-orange-50">
                Sign In
              </Button>
            </div>
            {/* Mobile Nav */}
            <div className="md:hidden flex items-center">
              <button
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="p-2 rounded-full hover:bg-orange-50 focus:outline-none focus:ring-2 focus:ring-orange-400"
              >
                {mobileMenuOpen ? (
                  <X className="h-6 w-6 text-orange-600" />
                ) : (
                  <Menu className="h-6 w-6 text-orange-600" />
                )}
              </button>
            </div>
          </div>
        </div>
        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden absolute top-full left-0 w-full bg-white shadow-lg border-b z-50 animate-fade-in">
            <div className="flex flex-col space-y-2 px-6 py-4">
              <button
                onClick={() => { setMobileMenuOpen(false); handleTryMyPlug(); }}
                className="py-2 text-left text-gray-700 hover:text-orange-600 border-b border-gray-100 bg-transparent border-none w-full cursor-pointer"
              >
                Ask MyPlug
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); handleOpenHelp(); }}
                className="py-2 text-left text-gray-700 hover:text-orange-600 border-b border-gray-100 bg-transparent border-none w-full cursor-pointer"
              >
                Help
              </button>
              <a
                href="#how-it-works"
                className="py-2 text-gray-700 hover:text-orange-600 border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                How it Works
              </a>
              <a
                href="#trending"
                className="py-2 text-gray-700 hover:text-orange-600 border-b border-gray-100"
                onClick={() => setMobileMenuOpen(false)}
              >
                Trending
              </a>
              <button
                onClick={() => { setMobileMenuOpen(false); handleGiftSomeone(); }}
                className="py-2 text-left flex items-center text-gray-700 hover:text-orange-600 border-b border-gray-100 bg-transparent border-none w-full cursor-pointer"
              >
                <Gift className="h-4 w-4 mr-1" /> Gift Someone
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); scrollToVendors(); }}
                className="py-2 text-left text-green-600 border-b border-gray-100 hover:bg-green-50 rounded"
              >
                Join as Vendor
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); handleSignIn(); }}
                className="py-2 text-left text-orange-600 border-b border-gray-100 hover:bg-orange-50 rounded"
              >
                Sign In
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center">
          <div className="flex justify-center mb-6 animate-fade-in">
            <img src="/myplug-loading.png" alt="MyPlug Logo" className="h-28 w-28 sm:h-40 sm:w-40" />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold text-gray-900 mb-6 animate-fade-in">
            Shop Smarter, Through Chat
          </h1>
          <p className="text-base sm:text-lg text-gray-600 mb-8 max-w-2xl mx-auto animate-fade-in">
            Discover fashion, lifestyle & essentials curated just for you — powered by AI.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in">
            <Button 
              size="lg" 
              className="bg-orange-500 hover:bg-orange-600 text-white px-6 sm:px-8 py-3 hover-scale"
              onClick={handleTryMyPlug}
            >
              Shop Through Chat
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="border-orange-500 text-orange-600 hover:bg-orange-50 px-6 sm:px-8 py-3 hover-scale"
              onClick={handleShopOnWeb}
            >
              Shop On The Web
            </Button>
          </div>
          <p className="text-sm sm:text-base text-gray-500 mt-4 animate-fade-in">
            Developed in Kenya. Designed for Trust. Built for Africa.
          </p>
        </div>
      </section>

      {/* Mobile App Promotion */}
      <section className="bg-gradient-to-r from-orange-500 to-yellow-500 py-12">
        <div className="container mx-auto px-4 text-center">
          <div className="flex justify-center mb-4 animate-scale-in">
            <Smartphone className="h-12 w-12 text-white" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">Shop on the Go</h2>
          <p className="text-sm sm:text-base text-white/90 mb-6 max-w-xl mx-auto">
            Download our mobile app for iOS and Android. Get personalized recommendations anywhere, anytime.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full bg-white text-orange-600 hover:bg-gray-50 border-0 hover-scale flex items-center justify-center gap-2 px-6 py-3">
                <Apple className="h-6 w-6" />
                Download on the App Store
              </Button>
            </a>
            <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full bg-white text-orange-600 hover:bg-gray-50 border-0 hover-scale flex items-center justify-center gap-2 px-6 py-3">
                <Play className="h-6 w-6" />
                Get it on Google Play
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* How MyPlug Works */}
      <section id="how-it-works" className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 text-center mb-16 animate-fade-in">
            How MyPlug Works for You
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="text-center group animate-fade-in">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-orange-100 to-orange-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <MessageCircle className="h-8 w-8 sm:h-10 sm:w-10 text-orange-600" />
              </div>
              <div className="relative">
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-orange-500 text-white rounded-full flex items-center justify-center text-lg font-bold">
                  1
                </div>
                <h3 className="text-xl sm:text-2xl font-semibold text-gray-800 mb-4">Ask us anything</h3>
              </div>
              <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
                WhatsApp-style chat interface. Tell us what you're looking for, your style, and budget.
              </p>
              <div className="mt-4 p-3 bg-orange-50 rounded-lg border border-orange-100">
                <p className="text-sm text-orange-700 italic">"Show me trendy dresses under KES 3,000"</p>
              </div>
            </div>
            <div className="text-center group animate-fade-in" style={{animationDelay: '0.2s'}}>
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-green-100 to-green-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <Search className="h-8 w-8 sm:h-10 sm:w-10 text-green-600" />
              </div>
              <div className="relative">
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center text-lg font-bold">
                  2
                </div>
                <h3 className="text-2xl font-semibold text-gray-800 mb-4">Get personalized results</h3>
              </div>
              <p className="text-gray-600 text-lg leading-relaxed">
                MyPlug finds the best products & deals based on your style, preferences, and budget.
              </p>
              <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-100">
                <p className="text-sm text-green-700 italic">✨ 5 perfect matches found!</p>
              </div>
            </div>
            <div className="text-center group animate-fade-in" style={{animationDelay: '0.4s'}}>
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <ShoppingBag className="h-8 w-8 sm:h-10 sm:w-10 text-blue-600" />
              </div>
              <div className="relative">
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-lg font-bold">
                  3
                </div>
                <h3 className="text-2xl font-semibold text-gray-800 mb-4">Buy easily</h3>
              </div>
              <p className="text-gray-600 text-lg leading-relaxed">
                Purchase directly from top brands & platforms with confidence and security.
              </p>
              <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
                <p className="text-sm text-blue-700 italic">🛒 Secure checkout in 2 clicks</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Founders' Words */}
      <section className="bg-gray-50 py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">
            A Word from Our Founders
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white rounded-lg p-6 shadow-md hover-scale">
              <Quote className="h-8 w-8 text-orange-500 mb-4" />
              <p className="text-gray-600 mb-4 italic">
                "We're building MyPlug to make quality products accessible to everyone in Africa. Our AI doesn't just recommend products—it understands your unique style and budget to find exactly what you need."
              </p>
              <div className="flex items-center">
                <div className="w-12 h-12 bg-orange-200 rounded-full flex items-center justify-center mr-4">
                  <span className="text-orange-700 font-bold">NK</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">Neema Kinoti</h4>
                  <p className="text-gray-500 text-sm">CEO & Co-founder</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg p-6 shadow-md hover-scale">
              <Quote className="h-8 w-8 text-orange-500 mb-4" />
              <p className="text-gray-600 mb-4 italic">
                "Technology should simplify life, not complicate it. We've designed MyPlug to be as intuitive as chatting with a friend who happens to know everything about shopping and style."
              </p>
              <div className="flex items-center">
                <div className="w-12 h-12 bg-orange-200 rounded-full flex items-center justify-center mr-4">
                  <span className="text-orange-700 font-bold">MK</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">Milton Kiprop</h4>
                  <p className="text-gray-500 text-sm">CTO & Co-founder</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products / Trending */}
      <section id="trending" className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">
            What's Trending
          </h2>
          {trendingPostsLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-lg">Loading trending posts...</div>
            </div>
          ) : trendingPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {trendingPosts.map((post, index) => {
                const gradientColors = [
                  'from-blue-50 to-blue-100',
                  'from-green-50 to-green-100', 
                  'from-orange-50 to-orange-100'
                ];
                const buttonColors = [
                  'border-blue-500 text-blue-600 hover:bg-blue-50',
                  'border-green-500 text-green-600 hover:bg-green-50',
                  'border-orange-500 text-orange-600 hover:bg-orange-50'
                ];
                const bgGradients = [
                  'from-blue-200 to-blue-300',
                  'from-green-200 to-green-300',
                  'from-orange-200 to-orange-300'
                ];
                
                const colorIndex = index % 3;
                  const imageUrl = post.image_url || post.image_file_path || '/placeholder.svg';
                  const forcedButtonText = index === 0
                    ? 'Start Shopping Through Chat'
                    : index === 1
                    ? 'Gift a Loved One!'
                    : index === 2
                    ? 'Lets Go Shopping!!!'
                    : post.button_text;
                  const forcedLinkUrl = index === 0
                    ? '/chat'
                    : index === 1
                    ? '/gift'
                    : index === 2
                    ? '/shop'
                    : post.link_url;
                
                return (
                  <div key={post.id} className={`bg-gradient-to-br ${gradientColors[colorIndex]} rounded-lg overflow-hidden hover:shadow-lg transition-shadow hover-scale`}>
                    <div className={`h-48 bg-gradient-to-br ${bgGradients[colorIndex]} flex items-center justify-center`}>
                      <img 
                        src={imageUrl}
                        alt={post.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = '/placeholder.svg';
                        }}
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="text-xl font-semibold text-gray-800 mb-2">{post.title}</h3>
                      <p className="text-gray-600 mb-4">{post.description}</p>
                        <Link to={forcedLinkUrl}>
                          <Button variant="outline" className={buttonColors[colorIndex]}>
                            {forcedButtonText}
                          </Button>
                        </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center text-gray-500">
              <p>No trending posts available at the moment.</p>
            </div>
          )}
        </div>
      </section>

      {/* What People Say About MyPlug - Now with user reviews */}
      <UserReviews />

      {/* Soft Brand Mention */}
      <section ref={vendorsRef} className="bg-gray-50 py-12">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-2xl font-semibold text-gray-800 mb-4">
            ✨ Trusted by select African Brands
          </h3>
          <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
            We're working with a curated group of ethical, sustainable and local vendors to bring you the best products at the best prices.
          </p>
          <div className="space-y-3">
            <div>
              <Button 
                onClick={handleVendorSignUp}
                variant="outline" 
                className="border-gray-400 text-gray-600 hover:bg-gray-100 hover-scale"
              >
                Want to become a vendor? Apply here
              </Button>
            </div>
          </div>
        </div>
      </section>

                  {/* Footer */}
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
                    (e.target as HTMLImageElement).style.display = 'none';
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
              <h3 className="font-semibold text-lg mb-4 text-gray-900">Help & Support</h3>
              <ul className="space-y-2">
                <li>
                  <Link to="/help-center" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link to="/help-center?section=returns" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Returns & Refunds
                  </Link>
                </li>
                <li>
                  <Link to="/help-center?section=faqs" className="text-gray-600 hover:text-orange-600 transition-colors">
                    FAQs
                  </Link>
                </li>
                <li>
                  <button 
                    onClick={() => openPolicy('terms')}
                    className="text-gray-600 hover:text-orange-600 transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
                  >
                    Terms & Conditions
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
                  <a href="tel:+254782009417" className="hover:text-gray-900 transition-colors">+254 782 009417</a>
                </li>
                <li className="flex items-center gap-2 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  <span>Nairobi, Kenya</span>
                </li>
              </ul>
              <div className="flex gap-4 mt-4">
                <a href="https://www.instagram.com/myplug.co.ke/" target="_blank" rel="noopener noreferrer" title="Instagram (@myplug.co.ke)" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <Instagram className="w-5 h-5" />
                </a>
                <a href="https://www.tiktok.com/@myplug.co.ke/" target="_blank" rel="noopener noreferrer" title="TikTok (@myplug.co.ke)" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 3 15.68 6.34 6.34 0 0 0 9.33 22a6.34 6.34 0 0 0 6.33-6.33V9.05a8.16 8.16 0 0 0 4.93 1.64V7.27a4.85 4.85 0 0 1-1-.58z"/>
                  </svg>
                </a>
                <a href="https://www.linkedin.com/company/myplug-technologies" target="_blank" rel="noopener noreferrer" title="LinkedIn" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
                  </svg>
                </a>
                <a href="https://facebook.com/myplug" target="_blank" rel="noopener noreferrer" title="Facebook" className="text-gray-600 hover:text-orange-600 transition-colors">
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
                onClick={() => openPolicy('privacy')}
                className="text-gray-600 hover:text-orange-600 text-sm transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Privacy Policy
              </button>
              <button 
                onClick={() => openPolicy('terms')}
                className="text-gray-600 hover:text-orange-600 text-sm transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Terms of Service
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Dialog */}
      <AuthDialog 
        open={showAuth} 
        onOpenChange={(open) => { setShowAuth(open); if (!open) setAuthDefaultVendor(false); }} 
      />

      {/* Delivery Signup Dialog */}
      <DeliverySignupDialog 
        open={showDeliverySignup} 
        onOpenChange={setShowDeliverySignup} 
      />

      <TryFreeDialog open={showTryFreeDialog} onOpenChange={setShowTryFreeDialog} />

      

      <style>{`
        @keyframes scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        
        .animate-scroll {
          animation: scroll 30s linear infinite;
        }

        .hover-scale {
          transition: transform 0.2s ease-in-out;
        }
        
        .hover-scale:hover {
          transform: scale(1.05);
        }

        .animate-fade-in {
          animation: fadeIn 0.6s ease-out;
        }

        .animate-scale-in {
          animation: scaleIn 0.4s ease-out;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default Index;
