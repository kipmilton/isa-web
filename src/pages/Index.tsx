import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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

const Index = () => {
  const { user, loading } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [authType, setAuthType] = useState<'customer' | 'vendor'>('customer');
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [showTryFreeDialog, setShowTryFreeDialog] = useState(false);
  const [showDeliverySignup, setShowDeliverySignup] = useState(false);
  const vendorsRef = useRef<HTMLElement>(null);
  const [showTerms, setShowTerms] = useState(false);
  const [authDefaultVendor, setAuthDefaultVendor] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trendingPosts, setTrendingPosts] = useState<TrendingPost[]>([]);
  const [trendingPostsLoading, setTrendingPostsLoading] = useState(true);
  const navigate = useNavigate();

  // Check for rejected vendors and delivery users on page load
  useEffect(() => {
    const checkUserStatus = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', session.user.id)
            .single();
          
          if (profile?.user_type === 'vendor' && profile.status === 'rejected') {
            navigate('/vendor-rejection');
          } else if (profile?.user_type === 'delivery') {
            console.log('Index - Delivery user detected, checking status...');
            // Check delivery personnel status
            const { data: deliveryProfile, error: deliveryError } = await supabase
              .from('delivery_personnel')
              .select('status')
              .eq('user_id', session.user.id)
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

    checkUserStatus();
    loadTrendingPosts();
  }, [navigate]);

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
    window.location.href = '/chat';
  };

  const handleSignIn = () => {
    setAuthType('customer');
    setShowAuth(true);
  };

  const handleVendorSignUp = () => {
    setAuthType('vendor');
    setShowAuth(true);
  };

  const handleVendorSignIn = () => {
    setAuthType('vendor');
    setShowAuth(true);
  };

  const handleDeliverySignup = () => {
    setShowDeliverySignup(true);
  };

  const handleShopOnWeb = () => {
    if (user) {
      navigate('/shop');
    } else {
      // Store the intended destination
      sessionStorage.setItem('intendedPath', '/shop');
      setAuthType('customer');
      setShowAuth(true);
    }
  };

  const handleTryISA = () => {
    if (user) {
      navigate('/chat');
    } else {
      // Store the intended destination
      sessionStorage.setItem('intendedPath', '/chat');
      setAuthType('customer');
      setShowAuth(true);
    }
  };

  const handleGiftSomeone = () => {
    if (user) {
      navigate('/gift');
    } else {
      // Store the intended destination
      sessionStorage.setItem('intendedPath', '/gift');
      setAuthType('customer');
      setShowAuth(true);
    }
  };

  const scrollToVendors = () => {
    vendorsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const reviews = [
    {
      name: "Sophia Kariuki",
      role: "Fashion Enthusiast",
      type: "customer",
      text: "MyPlug helped me find the perfect dress for my graduation at half the price I expected!",
      rating: 5
    },
    {
      name: "David Ochieng",
      role: "Small Business Owner",
      type: "vendor",
      text: "Since joining MyPlug, my sales have increased by 300%. The AI matching is incredible!",
      rating: 5
    },
    {
      name: "Grace Wanjiku",
      role: "University Student",
      type: "customer",
      text: "Finally, a shopping assistant that understands my budget and style. Love it!",
      rating: 5
    },
    {
      name: "Michael Kiprotich",
      role: "Local Designer",
      type: "vendor",
      text: "MyPlug connects me with customers who truly appreciate handmade African fashion.",
      rating: 5
    },
    {
      name: "Amina Hassan",
      role: "Working Mom",
      type: "customer",
      text: "Shopping with MyPlug is like having a personal stylist who knows exactly what I need.",
      rating: 5
    },
    {
      name: "John Muthomi",
      role: "Electronics Vendor",
      type: "vendor",
      text: "The quality of customers MyPlug brings is amazing. They know what they want!",
      rating: 5
    }
  ];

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
                onClick={handleTryISA}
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
              <Button 
                onClick={scrollToVendors} 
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
                onClick={() => { setMobileMenuOpen(false); handleTryISA(); }}
                className="py-2 text-left text-gray-700 hover:text-orange-600 border-b border-gray-100 bg-transparent border-none w-full cursor-pointer"
              >
                Ask MyPlug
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
            <img src="/myplug-loading.png" alt="MyPlug Logo" className="h-40 w-40" />
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6 animate-fade-in">
            Shop Smarter, Through Chat
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto animate-fade-in">
            Discover fashion, lifestyle & essentials curated just for you — powered by AI.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in">
            <Button 
              size="lg" 
              className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 hover-scale"
              onClick={handleTryISA}
            >
              Shop Through Chat
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="border-orange-500 text-orange-600 hover:bg-orange-50 px-8 py-3 hover-scale"
              onClick={handleShopOnWeb}
            >
              Shop On The Web
            </Button>
          </div>
          <p className="text-sm text-gray-500 mt-4 animate-fade-in">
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
          <h2 className="text-3xl font-bold text-white mb-4">Shop on the Go</h2>
          <p className="text-white/90 mb-6 max-w-xl mx-auto">
            Download our mobile app for iOS and Android. Get personalized recommendations anywhere, anytime.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button variant="outline" className="bg-white text-orange-600 hover:bg-gray-50 border-0 hover-scale flex items-center">
              <Apple className="h-6 w-6 mr-2" />
              Download on the App Store
            </Button>
            <Button variant="outline" className="bg-white text-orange-600 hover:bg-gray-50 border-0 hover-scale flex items-center">
              <Play className="h-6 w-6 mr-2" />
              Get it on Google Play Store
            </Button>
          </div>
        </div>
      </section>

      {/* How MyPlug Works */}
      <section id="how-it-works" className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl font-bold text-gray-900 text-center mb-16 animate-fade-in">
            How MyPlug Works for You
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="text-center group animate-fade-in">
              <div className="w-20 h-20 bg-gradient-to-br from-orange-100 to-orange-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <MessageCircle className="h-10 w-10 text-orange-600" />
              </div>
              <div className="relative">
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-orange-500 text-white rounded-full flex items-center justify-center text-lg font-bold">
                  1
                </div>
                <h3 className="text-2xl font-semibold text-gray-800 mb-4">Ask us anything</h3>
              </div>
              <p className="text-gray-600 text-lg leading-relaxed">
                WhatsApp-style chat interface. Tell us what you're looking for, your style, and budget.
              </p>
              <div className="mt-4 p-3 bg-orange-50 rounded-lg border border-orange-100">
                <p className="text-sm text-orange-700 italic">"Show me trendy dresses under KES 3,000"</p>
              </div>
            </div>
            <div className="text-center group animate-fade-in" style={{animationDelay: '0.2s'}}>
              <div className="w-20 h-20 bg-gradient-to-br from-green-100 to-green-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <Search className="h-10 w-10 text-green-600" />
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
              <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <ShoppingBag className="h-10 w-10 text-blue-600" />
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
                      <Link to={post.link_url}>
                        <Button variant="outline" className={buttonColors[colorIndex]}>
                          {post.button_text}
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

      {/* What People Say About MyPlug */}
      <section className="py-16 bg-gradient-to-r from-orange-50 to-yellow-50 overflow-hidden">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">
            What People Say About MyPlug
          </h2>
          <div className="relative">
            <div className="flex animate-scroll space-x-6" style={{
              animation: 'scroll 30s linear infinite',
              width: 'calc(300px * 12)'
            }}>
              {[...reviews, ...reviews].map((review, index) => (
                <div key={index} className="flex-shrink-0 w-80 bg-white rounded-lg p-6 shadow-md">
                  <div className="flex items-center mb-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${
                      review.type === 'customer' ? 'bg-blue-100' : 'bg-green-100'
                    }`}>
                      <span className={`text-sm font-bold ${
                        review.type === 'customer' ? 'text-blue-600' : 'text-green-600'
                      }`}>
                        {review.name.split(' ').map(n => n[0]).join('')}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-800 text-sm">{review.name}</h4>
                      <p className="text-gray-500 text-xs">{review.role}</p>
                    </div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                      review.type === 'customer' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'
                    }`}>
                      {review.type}
                    </div>
                  </div>
                  <div className="flex mb-2">
                    {[...Array(review.rating)].map((_, i) => (
                      <Star key={i} className="h-4 w-4 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <p className="text-gray-600 text-sm italic">"{review.text}"</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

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
                    AI Assistant
                  </Link>
                </li>
                <li>
                  <Link to="/gift" className="text-gray-600 hover:text-orange-600 transition-colors">
                    Gift Cards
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
                    onClick={() => setShowTerms(true)}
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
                  <span>+254 700 000 000</span>
                </li>
                <li className="flex items-center gap-2 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  <span>Nairobi, Kenya</span>
                </li>
              </ul>
              <div className="flex gap-4 mt-4">
                <a href="#" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <Facebook className="w-5 h-5" />
                </a>
                <a href="#" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <Twitter className="w-5 h-5" />
                </a>
                <a href="#" className="text-gray-600 hover:text-orange-600 transition-colors">
                  <Instagram className="w-5 h-5" />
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
                onClick={() => setShowTerms(true)}
                className="text-gray-600 hover:text-orange-600 text-sm transition-colors bg-transparent border-none p-0 m-0 cursor-pointer"
              >
                Privacy Policy
              </button>
              <button 
                onClick={() => setShowTerms(true)}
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

      <Dialog open={showTerms} onOpenChange={setShowTerms}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold mb-4">MyPlug - Terms & Conditions</DialogTitle>
            <DialogDescription className="sr-only">
              Terms and conditions for using the MyPlug platform.
            </DialogDescription>
          </DialogHeader>
          <div className="p-6">
                        <h3 className="text-lg font-semibold mt-6">Customer Terms</h3>
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h3 className="text-lg font-semibold">MyPlug Terms of Service</h3>
                <p><strong>Effective Date:</strong> January 1, 2026</p>
                <p><strong>Version:</strong> 1.0</p>
                <p><strong>Last Updated:</strong> December 11, 2025</p>
              </div>

              <p>
                Welcome to MyPlug! These Terms of Service ("Terms", "ToS") constitute a legally binding agreement between you ("User", "You", or "Your") and MyPlug Technologies Limited ("MyPlug", "we", "us", or "our"), governing your access to and use of the MyPlug AI Shopping Assistant platform, including our mobile applications, website, and messaging interfaces.
              </p>

              <p>
                <strong>BY ACCESSING OR USING MYPLUG, YOU AGREE TO BE BOUND BY THESE TERMS AND OUR PRIVACY POLICY. IF YOU DO NOT AGREE, PLEASE DO NOT USE THE PLATFORM.</strong>
              </p>

              <h3 className="text-lg font-semibold mt-6">1. ACCEPTANCE OF TERMS</h3>
              <p>By creating an account, browsing products, making purchases, or otherwise using MyPlug, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service, our Privacy Policy, and any additional guidelines or policies posted on the platform. These Terms apply to all users, including casual browsers and registered customers.</p>

              <h3 className="text-lg font-semibold mt-6">2. ABOUT MYPLUG</h3>
              <p>MyPlug is an AI-powered shopping assistant that helps users discover, compare, and purchase products from multiple vendors through a unified platform. We act primarily as a facilitator and marketplace connector. In most transactions, the contract of sale is between you and the vendor, not MyPlug.</p>

              <h3 className="text-lg font-semibold mt-6">3. ELIGIBILITY AND ACCOUNT REGISTRATION</h3>
              <p><strong>3.1 Age Requirements:</strong> You must be at least 18 years old to use MyPlug independently. Users between 13-17 may use with parental consent.</p>
              <p><strong>3.2 Account Responsibility:</strong> You are responsible for maintaining login confidentiality, all activities under your account, and notifying us of unauthorized access. You may maintain only one active account unless authorized.</p>
              <p><strong>3.3 Account Security:</strong> MyPlug is not liable for unauthorized access due to your negligence. Use strong passwords and enable security features.</p>

              <h3 className="text-lg font-semibold mt-6">4. USER CONDUCT AND PROHIBITED ACTIVITIES</h3>
              <p><strong>4.1 Acceptable Use:</strong> Use MyPlug only for lawful purposes in compliance with these Terms. You agree to interact respectfully with vendors, users, and MyPlug staff.</p>
              <p><strong>4.2 Prohibited Activities:</strong> You may NOT use the platform for illegal activities, impersonate others, harass users, attempt hacking, use unauthorized bots, reverse engineer our systems, post harmful content, manipulate reviews, resell services, or violate applicable laws.</p>
              <p><strong>4.3 Consequences:</strong> Violations may result in warning, suspension, termination, forfeiture of rewards, or legal action.</p>

              <h3 className="text-lg font-semibold mt-6">5. PRODUCT LISTINGS AND ORDERS</h3>
              <p><strong>5.1 Third-Party Vendors:</strong> Products are supplied by independent vendors. While we curate listings, vendors are responsible for accuracy and quality.</p>
              <p><strong>5.2 Pricing:</strong> All prices are in KES unless specified. Prices include applicable taxes. We reserve the right to correct obvious pricing errors.</p>
              <p><strong>5.3 Order Placement:</strong> When you place an order, you make an offer to purchase. The vendor accepts by confirming the order, forming a binding contract between you and the vendor. MyPlug facilitates but is generally not a party to the sale.</p>

              <h3 className="text-lg font-semibold mt-6">6. PAYMENT AND DELIVERY</h3>
              <p><strong>6.1 Payment Methods:</strong> We accept mobile money, debit/credit cards, digital wallets, and bank transfers through secure third-party gateways.</p>
              <p><strong>6.2 Service Fees:</strong> MyPlug may charge service, convenience, or delivery fees. All charges are clearly displayed before purchase.</p>
              <p><strong>6.3 Delivery Timeline:</strong> Estimated delivery times are provided for convenience but not guaranteed. Actual delivery depends on vendor processing, courier performance, location accessibility, and circumstances beyond our control.</p>
              <p><strong>6.4 Delivery Address:</strong> You are responsible for providing accurate delivery information. We are not liable for delays or failed deliveries due to incorrect addresses.</p>

              <h3 className="text-lg font-semibold mt-6">7. CANCELLATIONS, RETURNS, AND REFUNDS</h3>
              <p><strong>7.1 Cancellation:</strong> Cancellations may be allowed before the vendor confirms or ships the order. Once shipped, cancellation is generally not possible.</p>
              <p><strong>7.2 Returns:</strong> Returns must typically be initiated within 7-14 days of delivery. Products must be unused, in original condition, with original packaging and tags.</p>
              <p><strong>7.3 Refunds:</strong> Approved refunds are processed to your original payment method within 7-14 business days.</p>
              <p><strong>7.4 Defective Items:</strong> If you receive defective or incorrect products, contact us immediately. We will facilitate replacement or full refund at no cost.</p>

              <h3 className="text-lg font-semibold mt-6">8. INTELLECTUAL PROPERTY RIGHTS</h3>
              <p><strong>8.1 MyPlug's IP:</strong> All content, technology, and materials on our platform are owned by MyPlug, including trademarks, AI algorithms, software, and designs.</p>
              <p><strong>8.2 License to Use:</strong> We grant you a limited, non-exclusive license to access and use the platform for personal, non-commercial shopping.</p>
              <p><strong>8.3 Restrictions:</strong> You may not copy, modify, or distribute our content; use our trademarks without permission; create derivative works; or reverse engineer our systems.</p>
              <p><strong>8.4 User-Generated Content:</strong> When you submit reviews or content to MyPlug, you grant us a worldwide, royalty-free license to use, display, and distribute it.</p>

              <h3 className="text-lg font-semibold mt-6">9. PRIVACY AND DATA PROTECTION</h3>
              <p><strong>9.1 Privacy Policy:</strong> Your use is subject to our Privacy Policy, which explains how we collect, use, and protect your information.</p>
              <p><strong>9.2 Marketing Communications:</strong> You may receive promotional emails, SMS, or notifications. Opt out anytime through account settings.</p>
              <p><strong>9.3 Data Security:</strong> While we implement robust security measures, no system is completely secure. You use MyPlug at your own risk.</p>

              <h3 className="text-lg font-semibold mt-6">10. PROMOTIONS AND REWARDS</h3>
              <p><strong>10.1 Terms:</strong> Promotions are subject to specific conditions including eligibility, validity periods, and restrictions.</p>
              <p><strong>10.2 Discount Codes:</strong> Only one code per order unless specified. Codes cannot be combined with certain offers.</p>
              <p><strong>10.3 Abuse:</strong> Creating multiple accounts or abusing promotions results in forfeiture of rewards, suspension, or legal action.</p>

              <h3 className="text-lg font-semibold mt-6">11. DISCLAIMERS AND LIMITATION OF LIABILITY</h3>
              <p><strong>11.1 "AS IS" Service:</strong> MyPlug is provided "as is" without warranties of merchantability, fitness for purpose, or non-infringement.</p>
              <p><strong>11.2 No Guarantees:</strong> We do not guarantee uninterrupted service, accuracy of information, product availability, successful delivery, or device compatibility.</p>
              <p><strong>11.3 Limitation:</strong> MyPlug shall not be liable for indirect, incidental, or consequential damages; loss of profits or data; vendor errors; payment processor issues; or technical problems.</p>
              <p><strong>11.4 Liability Cap:</strong> Our total liability shall not exceed the amount you paid in the transaction or KES 5,000, whichever is greater.</p>

              <h3 className="text-lg font-semibold mt-6">12. DISPUTE RESOLUTION</h3>
              <p><strong>12.1 Contact First:</strong> Contact support@myplug.co.ke for complaints. We will resolve issues promptly and fairly.</p>
              <p><strong>12.2 Arbitration:</strong> Parties may agree to binding arbitration in Nairobi, Kenya, under the Arbitration Act.</p>
              <p><strong>12.3 Governing Law:</strong> These Terms are governed by Kenyan law. Legal proceedings must be brought in Kenyan courts.</p>
              <p><strong>12.4 Class Action Waiver:</strong> You agree to resolve disputes individually and waive class action rights.</p>

              <h3 className="text-lg font-semibold mt-6">13. TERMINATION</h3>
              <p><strong>13.1 By You:</strong> Terminate your account anytime through settings or by contacting support.</p>
              <p><strong>13.2 By MyPlug:</strong> We may suspend or terminate accounts immediately if you violate these Terms, engage in fraud, abuse promotions, harm the platform, or if law requires.</p>
              <p><strong>13.3 Effect:</strong> Upon termination, your license ends, you lose account access, pending orders may be cancelled, and outstanding obligations remain enforceable.</p>

              <h3 className="text-lg font-semibold mt-6">14. MODIFICATIONS TO TERMS</h3>
              <p><strong>14.1 Right to Modify:</strong> We may modify these Terms anytime. We will notify you via email, platform notice, or in-app notifications.</p>
              <p><strong>14.2 Acceptance:</strong> Continued use after changes constitutes acceptance. If you disagree, stop using the platform.</p>

              <h3 className="text-lg font-semibold mt-6">15. CONTACT INFORMATION</h3>
              <p><strong>Customer Support:</strong> <a href="mailto:support@myplug.co.ke" className="text-blue-600 hover:underline">support@myplug.co.ke</a></p>
              <p><strong>Privacy Matters:</strong> <a href="mailto:privacy@myplug.co.ke" className="text-blue-600 hover:underline">privacy@myplug.co.ke</a></p>
              <p><strong>Legal Matters:</strong> <a href="mailto:legal@myplug.co.ke" className="text-blue-600 hover:underline">legal@myplug.co.ke</a></p>

              <p className="mt-6 font-semibold">
                <strong>BY USING MYPLUG, YOU ACKNOWLEDGE THAT YOU HAVE READ, UNDERSTOOD, AND AGREE TO BE BOUND BY THESE TERMS OF SERVICE.</strong>
              </p>
            </div>
            <h3 className="text-lg font-semibold mt-6">Vendor Terms</h3>
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <p><strong>Effective Date:</strong> 7/17/2025</p>
                <p><strong>Version:</strong> 1.0</p>
              </div>
              <p>These Terms and Conditions ("Agreement") govern the participation of vendors ("Vendor", "You", or "Your") on the MyPlug AI Shopping Assistant platform ("MyPlug", "we", "us", or "our"), operated by MyPlug Technologies Limited, a company registered in Kenya. By listing your products or services on MyPlug or engaging with the MyPlug team, you agree to abide by these Terms in full.</p>
              <h3 className="text-lg font-semibold mt-6">1. DEFINITIONS</h3>
              <p>"MyPlug Platform" – The AI-powered mobile and web platform, application interface, API systems, databases, and related services used by customers for smart shopping assistance.</p>
              <p>"Vendor Account" – The registered profile MyPlug creates or grants access to for managing listings and commercial activity.</p>
              <p>"Product" – Any goods, services, or offers listed by a Vendor.</p>
              <p>"Customer" – End-users or shoppers who use MyPlug to browse, compare, and purchase Products.</p>
              <p>"Commission" – A percentage fee retained by MyPlug from sales, unless otherwise negotiated.</p>
              <p>"Listing" – A product's profile including description, pricing, images, stock info, and delivery options.</p>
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
          </div>
        </DialogContent>
      </Dialog>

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
