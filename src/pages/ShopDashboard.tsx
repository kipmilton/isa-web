// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Heart, ShoppingCart, Search, LogOut, Star, MessageCircle, User, Gift, Filter, TrendingUp, Plus, Minus, Eye, UserCheck, Menu, X, Truck, Settings, Wallet, CreditCard, Crown, Globe, MessageSquare, Package, Play } from "lucide-react";
import { ProductService } from "@/services/productService";
import { OrderService } from "@/services/orderService";
import { SubscriptionService } from "@/services/subscriptionService";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import CartModal from "@/components/CartModal";
import AccountSetupModal from "@/components/AccountSetupModal";
import NotificationBell from "@/components/ui/notification-bell";
import { useNavigate, Link } from "react-router-dom";
import ProductImageFallback from "@/components/ProductImageFallback";
import { useUISound } from "@/contexts/SoundContext";
import ShareButton from "@/components/sharing/ShareButton";
import EnhancedWishlistModal from "@/components/wishlist/EnhancedWishlistModal";
import SupportTicketDialog from "@/components/support/SupportTicketDialog";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { generateItemListSchema } from "@/utils/seo/schemaMarkup";

const categories = ["All", "Electronics", "Fashion", "Home", "Beauty", "Sports", "Books"];
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app";

const ShopDashboard = () => {
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const playOpenReviews = useUISound("open_reviews");
  const playSubmitReview = useUISound("submit_review");
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [showLikedItems, setShowLikedItems] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [productLoading, setProductLoading] = useState(false);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [likedItems, setLikedItems] = useState<any[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100000]);
  const [showProductReviews, setShowProductReviews] = useState<string | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const { toast } = useToast();
  const [showAccountSetup, setShowAccountSetup] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('KES');
  const [currentSubscription, setCurrentSubscription] = useState<any>(null);
  const [showUpgradeBanner, setShowUpgradeBanner] = useState(true);
  const [pendingCartProduct, setPendingCartProduct] = useState<any | null>(null);
  const [cartNameMode, setCartNameMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingCartName, setSelectedExistingCartName] = useState('');
  const [newCartName, setNewCartName] = useState('');
  const [pendingWishlistProduct, setPendingWishlistProduct] = useState<any | null>(null);
  const [wishlistGroups, setWishlistGroups] = useState<any[]>([]);
  const [wishlistGroupMode, setWishlistGroupMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingWishlistGroup, setSelectedExistingWishlistGroup] = useState('');
  const [newWishlistGroupName, setNewWishlistGroupName] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const getSession = async () => {
      try {
        // Use getSession (reads from cache) instead of getUser (network call)
        // This prevents long loading for guests
        const { data: { session } } = await supabase.auth.getSession();
        setUser(session?.user || null);
      } catch (error) {
        console.warn('ShopDashboard auth check failed:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    getSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Hide upgrade banner after 60 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowUpgradeBanner(false);
    }, 60000); // 60 seconds

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const loadUserProfile = async () => {
      if (user?.id) {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        
        if (!error && profile) {
          setUserProfile(profile);
          // Show account setup modal if user hasn't completed setup
          // Check if user is a customer and hasn't completed account setup
          if (profile.user_type === 'customer' && !profile.account_setup_completed) {
            // Double-check if they actually have all required data
            const hasCompleteData = profile.first_name && 
              profile.last_name && 
              profile.phone_number && 
              profile.date_of_birth && 
              profile.gender && 
              profile.location;
            
            if (!hasCompleteData) {
              setShowAccountSetup(true);
            } else {
              // They have all data but account_setup_completed is false, update it
              const { error: updateError } = await supabase
                .from('profiles')
                .update({ account_setup_completed: true })
                .eq('id', user.id);
              
              if (!updateError) {
                setUserProfile({ ...profile, account_setup_completed: true });
              }
            }
          }
        }
      }
    };
    loadUserProfile();
  }, [user]);

  // SEO for shop page
  useSEO({
    title: selectedCategory !== 'All' 
      ? PAGE_SEO.category(selectedCategory, products.length).title 
      : PAGE_SEO.shop.title,
    description: selectedCategory !== 'All' 
      ? PAGE_SEO.category(selectedCategory, products.length).description 
      : PAGE_SEO.shop.description,
    keywords: selectedCategory !== 'All' 
      ? PAGE_SEO.category(selectedCategory, products.length).keywords 
      : PAGE_SEO.shop.keywords,
    url: `https://www.myplug.co.ke/shop${selectedCategory !== 'All' ? `?category=${selectedCategory.toLowerCase()}` : ''}`,
    schema: products.length > 0 ? generateItemListSchema(products.slice(0, 10).map(p => ({
      id: p.id,
      name: p.name,
      price: p.price,
      image: p.main_image
    }))) : undefined
  });

  // Load products when component mounts and when filters change (allow guests to view products)
  useEffect(() => {
    // Products should be visible to guests as well
    loadProducts();

    // Only load user-specific data when authenticated
    if (user) {
      loadCart();
      loadWishlist();
      loadSubscription();
    }
  }, [user, selectedCategory, searchQuery, priceRange]);

  // Load user subscription
  const loadSubscription = async () => {
    if (!user?.id) return;
    try {
      const subscription = await SubscriptionService.getUserSubscription(user.id);
      setCurrentSubscription(subscription);
    } catch (error) {
      console.error('Error loading subscription:', error);
    }
  };

  const loadProducts = async () => {
    setProductLoading(true);
    let data = await ProductService.getProductsFiltered(selectedCategory, searchQuery);
    // Only show approved, active, unbanned products
    data = data.filter((product: any) => product.status === 'approved' && !product.banned && product.is_active !== false);
    
    // Apply price range filter
    data = data.filter((product: any) => 
      product.price >= priceRange[0] && product.price <= priceRange[1]
    );
    
    // Fetch real ratings and review counts for each product
    const productsWithRatings = await Promise.all(
      data.map(async (product: any) => {
        try {
          const reviews = await ProductService.getProductReviews(product.id);
          const rating = reviews.length > 0 
            ? (reviews.reduce((sum: number, review: any) => sum + review.rating, 0) / reviews.length)
            : 0;
          const reviewCount = reviews.length;
          
          return {
            ...product,
            rating,
            review_count: reviewCount
          };
        } catch (error) {
          console.warn(`Error fetching reviews for product ${product.id}:`, error);
          return {
            ...product,
            rating: 0,
            review_count: 0
          };
        }
      })
    );
    
    // Shuffle the products array to randomize the order
    const shuffledProducts = [...productsWithRatings].sort(() => Math.random() - 0.5);
    
    setProducts(shuffledProducts);
    setProductLoading(false);
  };

  const loadCart = async () => {
    if (!user?.id) return;
    const data = await OrderService.getCartItems(user.id);
    setCartItems(data);
  };

  const loadWishlist = async () => {
    if (!user?.id) return;
    const data = await OrderService.getWishlistItems(user.id);
    
    // Fetch product details for each liked item to get images
    const likedItemsWithProducts = await Promise.all(
      data.map(async (item: any) => {
        try {
          const { data: productData, error } = await supabase
            .from('products')
            .select('id, name, price, main_image, category, original_price')
            .eq('id', item.product_id)
            .single();
          
          if (!error && productData) {
            return {
              ...item,
              product: productData
            };
          }
          return item;
        } catch (error) {
          console.warn(`Error fetching product details for ${item.product_id}:`, error);
          return item;
        }
      })
    );
    
    setLikedItems(likedItemsWithProducts);
  };

  const loadWishlistGroups = async () => {
    if (!user?.id) return;
    try {
      const groups = await OrderService.getWishlistGroups(user.id);
      setWishlistGroups(groups);
    } catch (error) {
      console.error('Error loading wishlist groups:', error);
    }
  };

  const loadProductReviews = async (productId: string) => {
    try {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('*')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const userIds = [...new Set((data || []).map((r: any) => r.user_id || r.customer_id).filter(Boolean))];
      const reviewIds = (data || []).map((r: any) => r.id).filter(Boolean);

      let profilesMap: Record<string, any> = {};
      let repliesMap: Map<string, any> = new Map();

      const [profilesRes, repliesRes] = await Promise.all([
        userIds.length > 0
          ? supabase.from('profiles').select('id, first_name, last_name').in('id', userIds)
          : Promise.resolve({ data: [] }),
        reviewIds.length > 0
          ? (supabase as any).from('product_review_replies').select('id, review_id, vendor_id, body, is_flagged, created_at, updated_at').in('review_id', reviewIds)
          : Promise.resolve({ data: [] })
      ]);

      if (profilesRes.data) {
        profilesMap = Object.fromEntries(profilesRes.data.map((p: any) => [p.id, p]));
      }
      if (repliesRes.data) {
        repliesMap = new Map((repliesRes.data as any[]).map((reply: any) => [reply.review_id, reply]));
      }

      const formattedReviews = (data || []).map((r: any) => {
        const profile = profilesMap[r.user_id || r.customer_id] || { first_name: 'Customer', last_name: '' };
        return {
          ...r,
          comment: r.comment || r.review_text,
          profiles: {
            first_name: profile.first_name || 'Customer',
            last_name: profile.last_name || ''
          },
          vendor_reply: repliesMap.get(r.id) || null
        };
      });

      setProductReviews(formattedReviews);
    } catch (error) {
      console.error('Error loading reviews:', error);
    }
  };

  const submitReview = async (productId: string) => {
    if (!user?.id) return;
    
    try {
      const { error } = await supabase
        .from('product_reviews')
        .insert({
          product_id: productId,
          user_id: user.id,
          rating: reviewRating,
          comment: reviewText,
          title: `${reviewRating} star review`
        });

      if (error) throw error;

      toast({
        title: "Review submitted!",
        description: "Thank you for your feedback."
      });
      try { playSubmitReview(); } catch {}

      setReviewText("");
      setReviewRating(5);
      loadProductReviews(productId);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to submit review",
        variant: "destructive"
      });
    }
  };

  useEffect(() => {
    if (user?.id) {
      loadCart();
      loadWishlist();
      loadWishlistGroups();
    }
  }, [user]);

  useEffect(() => {
    loadProducts();
  }, [selectedCategory, searchQuery, priceRange]);

  const handleAddToCart = async (product: any) => {
    if (!user?.id) {
      navigate('/auth');
      return;
    }
    try {
      const existingCartItems = cartItems.filter((item: any) => item.product_id === product.id);

      if (existingCartItems.length > 0) {
        await Promise.all(existingCartItems.map((item: any) => OrderService.removeFromCart(item.id)));
        await loadCart();
        toast({ title: "Removed from cart", description: "Item has been removed from your shopping cart." });
        try { playAddToCart(); } catch {}
      } else {
        const existingCartNames = Array.from(
          new Set(
            cartItems
              .map((item: any) => item.cart_name)
              .filter((name: string | undefined | null) => !!name && name.trim())
          )
        );

        setPendingCartProduct(product);
        setCartNameMode(existingCartNames.length > 0 ? 'existing' : 'new');
        setSelectedExistingCartName(existingCartNames[0] || '');
        setNewCartName('');
      }
    } catch (e: any) {
      toast({ title: "Failed to update cart", description: e.message || "Please try again." });
    }
  };

  const existingCartNames = Array.from(
    new Set(
      cartItems
        .map((item: any) => item.cart_name)
        .filter((name: string | undefined | null) => !!name && name.trim())
    )
  );

  const handlePremiumComingSoon = () => {
    setMobileMenuOpen(false);
    toast({
      title: "Premium Coming Soon",
      description: "Customer premium upgrades are not available yet. This feature will launch soon."
    });
  };

  const handleConfirmAddToCart = async () => {
    if (!user?.id || !pendingCartProduct) return;

    const chosenCartName = (cartNameMode === 'existing' ? selectedExistingCartName : newCartName).trim();

    if (!chosenCartName) {
      toast({
        title: "Cart name required",
        description: "Choose an existing cart name or type a new one before adding this item.",
        variant: "destructive"
      });
      return;
    }

    try {
      await OrderService.addToCart(user.id, {
        product_id: pendingCartProduct.id,
        product_name: pendingCartProduct.name,
        product_category: pendingCartProduct.category,
        price: pendingCartProduct.price,
        cart_name: chosenCartName,
      });
      await loadCart();
      toast({
        title: "Added to cart!",
        description: `"${pendingCartProduct.name}" was added to "${chosenCartName}".`
      });
      try { playAddToCart(); } catch {}
      setPendingCartProduct(null);
      setSelectedExistingCartName('');
      setNewCartName('');
    } catch (e: any) {
      toast({ title: "Failed to update cart", description: e.message || "Please try again." });
    }
  };

  const handleToggleLike = async (product: any) => {
    if (!user?.id) {
      navigate('/auth');
      return;
    }
    const alreadyLiked = likedItems.some((item: any) => item.product_id === product.id);
    try {
      if (alreadyLiked) {
        await OrderService.removeFromWishlist(user.id, product.id);
      } else {
        setPendingWishlistProduct(product);
        setWishlistGroupMode(wishlistGroups.length > 0 ? 'existing' : 'new');
        setSelectedExistingWishlistGroup(wishlistGroups[0]?.id || '');
        setNewWishlistGroupName('');
        return;
      }
      await loadWishlist();
      try { playLike(); } catch {}
    } catch (e: any) {
      toast({ title: "Failed to update wishlist", description: e.message || "Please try again." });
    }
  };

  const handleConfirmWishlistGroup = async () => {
    if (!user?.id || !pendingWishlistProduct) return;

    try {
      let wishlistGroupId: string | null = null;
      let groupLabel = 'Ungrouped';

      if (wishlistGroupMode === 'existing') {
        const selectedGroup = wishlistGroups.find((group) => group.id === selectedExistingWishlistGroup);
        if (!selectedGroup) {
          toast({ title: "Select a group", description: "Choose an existing wishlist group first.", variant: "destructive" });
          return;
        }
        wishlistGroupId = selectedGroup.id;
        groupLabel = selectedGroup.name;
      } else {
        if (!newWishlistGroupName.trim()) {
          toast({ title: "Group name required", description: "Enter a wishlist group name before saving.", variant: "destructive" });
          return;
        }
        const createdGroup = await OrderService.createWishlistGroup(user.id, newWishlistGroupName);
        wishlistGroupId = createdGroup.id;
        groupLabel = createdGroup.name;
      }

      await OrderService.addToWishlist(user.id, {
        product_id: pendingWishlistProduct.id,
        product_name: pendingWishlistProduct.name,
        product_category: pendingWishlistProduct.category,
        wishlist_group_id: wishlistGroupId,
      });

      await loadWishlistGroups();
      await loadWishlist();
      try { playLike(); } catch {}
      toast({ title: "Added to wishlist", description: `"${pendingWishlistProduct.name}" was saved in "${groupLabel}".` });
      setPendingWishlistProduct(null);
      setSelectedExistingWishlistGroup('');
      setNewWishlistGroupName('');
    } catch (e: any) {
      toast({ title: "Failed to update wishlist", description: e.message || "Please try again." });
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast({ title: "Signed out", description: "You have been logged out." });
      navigate("/");
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to sign out',
        variant: 'destructive'
      });
    }
  };

  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const getConvertedPrice = (priceKES: number) => {
    return SubscriptionService.convertPrice(priceKES, 'KES', selectedCurrency);
  };

  const isGuest = !user;

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-xl">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md shadow-lg border-b border-orange-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
          <div className="flex items-center justify-between gap-2 h-14 sm:h-16">
            {/* Logo and Title */}
            <Link to="/" className="flex min-w-0 flex-1 items-center space-x-2 sm:space-x-4 hover:scale-105 transition-transform">
              <img 
                src="/MyPlug.png" 
                alt="MyPlug Logo" 
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full shadow-md"
              />
              <div className="min-w-0">
                <h1 className="truncate text-base sm:text-xl font-bold text-orange-600">MyPlug <span className="hidden sm:inline">Shop</span></h1>
                <p className="text-xs text-gray-500 hidden sm:block">Smart Shopping Assistant</p>
              </div>
            </Link>
            
            {/* Desktop Navigation Icons */}
              <div className="hidden md:flex items-center space-x-2 lg:space-x-3">
              {/* Currency Selector */}
              <div className="flex items-center space-x-2">
                <Globe className="w-4 h-4 text-gray-600" />
                <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                  <SelectTrigger className="w-20 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KES">KES</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {user ? (
                <Link to="/chat">

          <Button 
            // Use 'outline' variant for a clean, professional look
            variant="outline" 
            className="flex items-center space-x-2 
                      border-gray-300 text-gray-700 
                      hover:bg-orange-50 hover:border-orange-500 hover:text-orange-600 
                      transition-colors duration-200 
                      px-4 py-2 rounded-lg shadow-sm"
          >
            <MessageCircle className="w-4 h-4" /> {/* Slightly smaller icon */}
            <span className="text-sm font-semibold">Ask MyPlug</span>
          </Button>
        </Link>
              ) : (
                <a href="/chat">
                  <Button 
                    variant="outline" 
                    className="flex items-center space-x-2 
                      border-gray-300 text-gray-700 
                      hover:bg-orange-50 hover:border-orange-500 hover:text-orange-600 
                      transition-colors duration-200 
                      px-4 py-2 rounded-lg shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="text-sm font-semibold">Ask MyPlug</span>
                  </Button>
                </a>
              )}
              
              
              
              <Link to="/gift">
  <Button 
    // Use 'default' or a solid color for the primary action
    className="flex items-center space-x-2 
               bg-orange-500 text-white 
               hover:bg-orange-600 
               transition-colors duration-200 
               px-4 py-2 rounded-lg shadow-md"
  >
    <Gift className="w-4 h-4" /> {/* Slightly smaller icon */}
    <span className="text-sm font-semibold">Gift Someone</span>
  </Button>
</Link>
              
              {/* Notification Bell */}
              {user ? (
                <NotificationBell 
                  userId={user.id} 
                  className="text-orange-600 hover:bg-orange-50 hover:text-orange-700"
                />
              ) : null}
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowLikedItems(true)}
                className="text-red-500 hover:bg-red-50 hover:text-red-600 relative group"
              >
                <Heart className="w-5 h-5" />
                {likedItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-red-500">
                    {likedItems.length}
                  </Badge>
                )}
                <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Wishlist</span>
              </Button>
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowCart(true)}
                className="text-green-600 hover:bg-green-50 hover:text-green-700 relative group"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-green-500">
                    {cartItems.length}
                  </Badge>
                )}
                <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Cart</span>
              </Button>
              
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      className="flex items-center space-x-2 text-gray-700 hover:bg-gray-50" 
                    >
                      <Avatar className="w-8 h-8 border-2 border-orange-200">
                        <AvatarImage src={user?.avatar_url} />
                        <AvatarFallback className="bg-orange-100 text-orange-600">{user?.email?.charAt(0)?.toUpperCase() || 'U'}</AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium hidden lg:inline">{user?.email?.split('@')[0] || 'User'}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {/* Premium Status Indicator */}
                    {currentSubscription?.plan_type === 'premium' && (
                      <div className="px-2 py-1.5 text-xs bg-gradient-to-r from-yellow-400 to-orange-400 text-white font-medium rounded-t-md text-center">
                        ⭐ Premium Member
                      </div>
                    )}
                    <DropdownMenuItem onClick={() => navigate('/profile?tab=profile')}>
                      <User className="w-4 h-4 mr-2" />
                      View Profile
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/profile?tab=wallet')}>
                      <Wallet className="w-4 h-4 mr-2" />
                      My Wallet
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/my-orders')}>
                      <Package className="w-4 h-4 mr-2" />
                      My Orders
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => window.open(PLAY_STORE_URL, '_blank', 'noopener,noreferrer')}>
                      <Play className="w-4 h-4 mr-2" />
                      Get Android App
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/profile?tab=quiz')}>
                      <Star className="w-4 h-4 mr-2" />
                      Style Quiz
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/shipping')}>
                      <Truck className="w-4 h-4 mr-2" />
                      My Shipping
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handlePremiumComingSoon}>
                      <Crown className="w-4 h-4 mr-2" />
                      Premium Plans
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handlePremiumComingSoon}>
                      <Crown className="w-4 h-4 mr-2" />
                      Manage Subscription
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/profile?tab=settings')}>
                      <Settings className="w-4 h-4 mr-2" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-3">
                  <Button onClick={() => navigate('/auth')} className="px-4 py-2 bg-orange-500 text-white rounded">Sign In</Button>
                  <button onClick={() => navigate('/auth')} className="text-sm text-orange-600 hover:text-orange-700">Register</button>
                </div>
              )}
            </div>

            {/* Mobile Navigation */}
            <div className="md:hidden flex shrink-0 items-center justify-end gap-1">
              {/* Currency Selector for Mobile */}
              <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                <SelectTrigger className="h-9 w-[72px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="KES">KES</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>

              {/* Cart and Wishlist buttons for quick access */}
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => user ? setShowCart(true) : navigate('/auth')}
                className="relative h-9 w-9 shrink-0 text-green-600 hover:bg-green-50 hover:text-green-700"
                aria-label="Open cart"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-green-500">
                    {cartItems.length}
                  </Badge>
                )}
              </Button>
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => user ? setShowLikedItems(true) : navigate('/auth')}
                className="relative h-9 w-9 shrink-0 text-red-500 hover:bg-red-50 hover:text-red-600"
                aria-label="Open wishlist"
              >
                <Heart className="w-5 h-5" />
                {likedItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-red-500">
                    {likedItems.length}
                  </Badge>
                )}
              </Button>
              
              {/* Mobile Menu Button */}
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="h-9 w-9 shrink-0 text-gray-600 hover:bg-gray-50 hover:text-gray-800"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </div>

          {/* Mobile Menu Dropdown */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-gray-200 bg-white/95 backdrop-blur-md">
              <div className="py-4 space-y-3">
                {user ? (
                  <Link 
                    to="/chat"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                      <MessageCircle className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-medium">Ask MyPlug</span>
                  </Link>
                ) : (
                  <a
                    href="/chat"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                      <MessageCircle className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-medium">Ask MyPlug</span>
                  </a>
                )}
                
                <Link 
                  to="/gift"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                    <Gift className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">Gift Someone</span>
                </Link>
                
                {user ? (
                  <>
                    <button
                      onClick={() => { navigate('/profile?tab=profile'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <Avatar className="w-8 h-8 border-2 border-orange-200">
                        <AvatarImage src={user?.avatar_url} />
                        <AvatarFallback className="bg-orange-100 text-orange-600">{user?.email?.charAt(0)?.toUpperCase() || 'U'}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">View Profile</span>
                    </button>

                    <button
                      onClick={() => { navigate('/profile?tab=wallet'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-yellow-500 rounded-lg flex items-center justify-center">
                        <Wallet className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">My Wallet</span>
                    </button>

                    <button
                      onClick={() => { navigate('/profile?tab=quiz'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                        <Star className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">Style Quiz</span>
                    </button>

                    <button
                      onClick={() => { navigate('/shipping'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-green-600 rounded-lg flex items-center justify-center">
                        <Truck className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">My Shipping</span>
                    </button>

                    <button
                      onClick={handlePremiumComingSoon}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-yellow-500 rounded-lg flex items-center justify-center">
                        <Crown className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-medium">Manage Subscription</span>
                    </button>

                    <button
                      onClick={() => { navigate('/settings'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                        <Settings className="w-4 h-4 text-gray-600" />
                      </div>
                      <span className="font-medium">Settings</span>
                    </button>

                    <button
                      onClick={() => { handleLogout(); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                        <LogOut className="w-4 h-4 text-red-600" />
                      </div>
                      <span className="font-medium">Sign Out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => { navigate('/auth'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                        <User className="w-4 h-4 text-orange-600" />
                      </div>
                      <span className="font-medium">Sign In</span>
                    </button>

                    <button
                      onClick={() => { navigate('/auth'); setMobileMenuOpen(false); }}
                      className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                    >
                      <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
                        <UserCheck className="w-4 h-4 text-gray-600" />
                      </div>
                      <span className="font-medium">Register</span>
                    </button>
                  </>
                )}

                <button
                  onClick={() => { navigate('/profile?tab=wallet'); setMobileMenuOpen(false); }}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-yellow-500 rounded-lg flex items-center justify-center">
                    <Wallet className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">My Wallet</span>
                </button>

                <button
                  onClick={() => { navigate('/profile?tab=quiz'); setMobileMenuOpen(false); }}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                    <Star className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">Style Quiz</span>
                </button>

                <button
                  onClick={() => { navigate('/shipping'); setMobileMenuOpen(false); }}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-green-600 rounded-lg flex items-center justify-center">
                    <Truck className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">My Shipping</span>
                </button>

                <button
                  onClick={handlePremiumComingSoon}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-yellow-500 rounded-lg flex items-center justify-center">
                    <Crown className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium">Manage Subscription</span>
                </button>

                <button
                  onClick={() => { navigate('/settings'); setMobileMenuOpen(false); }}
                  className="flex items-center space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                    <Settings className="w-4 h-4 text-gray-600" />
                  </div>
                  <span className="font-medium">Settings</span>
                </button>

                <button
                  onClick={() => { handleLogout(); setMobileMenuOpen(false); }}
                  className="flex items-center space-x-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors w-full"
                >
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <LogOut className="w-4 h-4 text-red-600" />
                  </div>
                  <span className="font-medium">Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>
      
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-6 sm:py-8">
        {/* Account Setup Banner for Google Users */}
        {userProfile && userProfile.user_type === 'customer' && !(userProfile as any).account_setup_completed && (
          <div className="mb-6 bg-gradient-to-r from-orange-50 to-yellow-50 border border-orange-200 rounded-lg p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <UserCheck className="w-5 h-5 text-orange-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-orange-800 text-sm sm:text-base">Complete Your Profile Setup</h3>
                  <p className="text-xs sm:text-sm text-orange-700">
                    Help us provide more accurate and personalized product recommendations
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowAccountSetup(true)}
                className="bg-orange-500 hover:bg-orange-600 text-white flex-shrink-0 w-full sm:w-auto"
                size="sm"
              >
                Complete Setup
              </Button>
            </div>
          </div>
        )}

        {/* Subscription Banner */}
        {currentSubscription && (
          <div className="mb-6 bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <Crown className="w-5 h-5 text-purple-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-purple-800 text-sm sm:text-base">Premium Subscription Active</h3>
                  <p className="text-xs sm:text-sm text-purple-700">
                    Enjoy unlimited AskMyPlug assistance, ad-free browsing, and exclusive features
                  </p>
                </div>
              </div>
              <Button
                onClick={handlePremiumComingSoon}
                className="bg-purple-500 hover:bg-purple-600 text-white flex-shrink-0 w-full sm:w-auto"
                size="sm"
              >
                Manage
              </Button>
            </div>
          </div>
        )}



        {/* Categories and Search */}
        <div className="mb-6 sm:mb-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-800">Shop by Category</h3>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="text-gray-600"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
              </Button>
              {user && !currentSubscription && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="text-orange-600 border-orange-200 hover:bg-orange-50"
                  onClick={handlePremiumComingSoon}
                >
                  Try Premium
                </Button>
              )}
            </div>
          </div>
          
          {/* Price Range Filter */}
          {showFilters && (
            <Card className="p-4 bg-white/70 backdrop-blur-sm">
              <h4 className="font-medium mb-3">Price Range</h4>
              <div className="space-y-3">
                <Slider
                  value={priceRange}
                  onValueChange={(value) => setPriceRange(value as [number, number])}
                  max={100000}
                  min={0}
                  step={500}
                  className="w-full"
                />
                <div className="flex justify-between text-sm text-gray-600">
                  <span>KES {priceRange[0].toLocaleString()}</span>
                  <span>KES {priceRange[1].toLocaleString()}</span>
                </div>
              </div>
            </Card>
          )}
          
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {categories.map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "outline"}
                onClick={() => setSelectedCategory(category)}
                size="sm"
                className={`rounded-full text-xs sm:text-sm font-medium transition-all duration-200 ${
                  selectedCategory === category 
                    ? 'bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow-lg hover:shadow-xl scale-105' 
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50 hover:scale-105'
                }`}
              >
                {category}
              </Button>
            ))}
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2 bg-white rounded-full shadow-md p-2 w-full sm:max-w-md">
            <Search className="w-4 sm:w-5 h-4 sm:h-5 text-gray-400 ml-1 sm:ml-2 flex-shrink-0" />
            <Input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="border-0 bg-transparent focus:ring-0 text-xs sm:text-sm"
            />
            <Button size="sm" className="rounded-full bg-orange-500 hover:bg-orange-600 flex-shrink-0 px-2 sm:px-3">
              <Search className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        {/* Products Grid */}
        {productLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4"></div>
            <span className="text-gray-600 text-lg">Finding amazing products for you...</span>
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center mb-4">
              <Search className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-800 mb-2">No products found</h3>
            <p className="text-gray-600 mb-4">Try adjusting your search or browse different categories</p>
            <Button onClick={() => setSelectedCategory("All")} className="bg-orange-500 hover:bg-orange-600">
              Browse All Products
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-800">
                {selectedCategory === "All" ? "All Products" : selectedCategory} 
                <span className="text-gray-500 ml-2">({products.length} items)</span>
              </h3>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <TrendingUp className="w-4 h-4" />
                <span>Popular items first</span>
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
              {products.map(product => {
                const liked = likedItems.some((item: any) => item.product_id === product.id);
                const isInCart = cartItems.some((item: any) => item.product_id === product.id);
                return (
                  <Card key={product.id} className="group hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-white rounded-lg sm:rounded-xl overflow-hidden border-0 shadow-md">
                    <div className="relative h-64 sm:h-60 overflow-hidden bg-gray-100">
                      <ProductImageFallback
                        product={product}
                        className="h-full w-full object-cover object-center group-hover:scale-110 transition-transform duration-300 cursor-pointer"
                        alt={product.name}
                        onClick={() => {
                          if (!user) {
                            navigate('/auth');
                            return;
                          }
                          navigate(`/product/${product.id}`);
                        }}
                      />
                      
                      {/* Floating heart button */}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleToggleLike(product)}
                        className={`absolute top-3 right-3 w-8 h-8 rounded-full shadow-md transition-colors ${
                          liked ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-white/80 text-gray-600 hover:bg-white'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                      </Button>
                      
                      {/* View Reviews Button */}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setShowProductReviews(product.id);
                          loadProductReviews(product.id);
                          try { playOpenReviews(); } catch {}
                        }}
                        className="absolute top-3 left-3 w-8 h-8 rounded-full shadow-md bg-white/80 text-gray-600 hover:bg-white"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      
                      {/* Product badge */}
                      {product.is_featured && (
                        <Badge className="absolute bottom-3 left-3 bg-orange-500 text-white">
                          Featured
                        </Badge>
                      )}
                    </div>
                    
                    <CardContent className="p-3 sm:p-4 space-y-2 sm:space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <h3 
                            className="font-semibold text-sm sm:text-base text-gray-900 line-clamp-2 group-hover:text-orange-600 transition-colors cursor-pointer flex-1"
                            onClick={() => {
                              if (!user) {
                                navigate('/auth');
                                return;
                              }
                              navigate(`/product/${product.id}`);
                            }}
                          >
                            {product.name}
                          </h3>
                          <ShareButton
                            contentType="product"
                            contentId={product.id}
                            contentTitle={product.name}
                            contentImage={product.main_image}
                            variant="ghost"
                            size="sm"
                            showText={false}
                            className="ml-2"
                          />
                        </div>
                        <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
                          {product.category}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="text-xl sm:text-2xl font-bold text-gray-900">
                            {formatPrice(getConvertedPrice(product.price || 0), selectedCurrency)}
                          </div>
                          {product.original_price && product.original_price > product.price && (
                            <div className="text-xs sm:text-sm text-gray-500 line-through">
                              {formatPrice(getConvertedPrice(product.original_price), selectedCurrency)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-gray-600">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          <span>{product.rating > 0 ? product.rating.toFixed(1) : '0.0'}</span>
                          <span className="text-gray-400">({product.review_count || 0})</span>
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => handleAddToCart(product)}
                        className={`w-full font-medium text-sm sm:text-base rounded-lg transition-all duration-200 hover:shadow-md ${
                          isInCart
                            ? 'bg-green-600 hover:bg-green-700 text-white border border-green-700'
                            : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200'
                        }`}
                        variant="outline"
                      >
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        {isInCart ? 'Remove from Cart' : 'Add to Cart'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Product Reviews Modal */}
      {showProductReviews && (
        <Dialog open={!!showProductReviews} onOpenChange={() => setShowProductReviews(null)}>
          <DialogContent className="w-[min(95vw,800px)] max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Product Reviews & Ratings</DialogTitle>
              <DialogDescription className="sr-only">
                View and write reviews for this product.
              </DialogDescription>
            </DialogHeader>
            
            {user && (
              <div className="space-y-4 border-b pb-4 mb-4">
                <h4 className="font-semibold">Write a Review</h4>
                <div className="flex items-center gap-2">
                  <span className="text-sm">Rating:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(rating => (
                      <Button
                        key={rating}
                        variant="ghost"
                        size="sm"
                        onClick={() => setReviewRating(rating)}
                        className="p-1"
                      >
                        <Star className={`w-4 h-4 ${rating <= reviewRating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                      </Button>
                    ))}
                  </div>
                </div>
                <Textarea
                  placeholder="Share your thoughts about this product..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={3}
                />
                <Button 
                  onClick={() => submitReview(showProductReviews)}
                  disabled={!reviewText.trim()}
                  className="w-full"
                >
                  Submit Review
                </Button>
              </div>
            )}
            
            <div className="space-y-4">
              <h4 className="font-semibold">Customer Reviews ({productReviews.length})</h4>
              {productReviews.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No reviews yet. Be the first to review!</p>
              ) : (
                productReviews.map((review) => (
                  <div key={review.id} className="border border-gray-100 rounded-xl p-4 space-y-2.5 bg-white shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900">{review.profiles?.first_name || 'Anonymous'}</span>
                        <div className="flex gap-0.5">
                          {[1, 2, 3, 4, 5].map(rating => (
                            <Star key={rating} className={`w-3 h-3 ${rating <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} />
                          ))}
                        </div>
                      </div>
                      <span className="text-xs text-gray-400">
                        {review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}
                      </span>
                    </div>
                    {review.title && (
                      <h5 className="font-medium text-xs text-gray-800">{review.title}</h5>
                    )}
                    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{review.comment}</p>

                    {review.vendor_reply && (
                      <div className="mt-2.5 pt-2.5 border-t border-gray-100 pl-3 border-l-2 border-orange-500 bg-orange-50/40 rounded-r-lg p-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-orange-950 flex items-center gap-1">
                            Store Response
                          </span>
                          {review.vendor_reply.created_at && (
                            <span className="text-[10px] text-gray-400">
                              {new Date(review.vendor_reply.created_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-wrap">
                          {review.vendor_reply.body}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}



      {/* Cart Modal */}
      <CartModal
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        user={user}
        cartItems={cartItems}
        onRemoveFromCart={() => {}}
        onUpdateQuantity={() => {}}
      />

      {/* Enhanced Wishlist Modal */}
      <EnhancedWishlistModal
        open={showLikedItems}
        onOpenChange={setShowLikedItems}
        userId={user?.id}
        onAddToCart={handleAddToCart}
      />

      <Dialog open={!!pendingWishlistProduct} onOpenChange={(open) => {
        if (!open) {
          setPendingWishlistProduct(null);
          setSelectedExistingWishlistGroup('');
          setNewWishlistGroupName('');
        }
      }}>
        <DialogContent className="w-[min(95vw,440px)] max-w-md">
          <DialogHeader>
            <DialogTitle>Name this wishlist group</DialogTitle>
            <DialogDescription>
              Save this liked item into an existing wishlist group or create a new one like "Birthday Ideas".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {wishlistGroups.length > 0 && (
              <div className="space-y-3">
                <Label>Choose how to save this item</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={wishlistGroupMode === 'existing' ? 'default' : 'outline'}
                    onClick={() => setWishlistGroupMode('existing')}
                  >
                    Existing group
                  </Button>
                  <Button
                    type="button"
                    variant={wishlistGroupMode === 'new' ? 'default' : 'outline'}
                    onClick={() => setWishlistGroupMode('new')}
                  >
                    New group
                  </Button>
                </div>
              </div>
            )}

            {wishlistGroupMode === 'existing' && wishlistGroups.length > 0 ? (
              <div className="space-y-2">
                <Label>Select wishlist group</Label>
                <Select value={selectedExistingWishlistGroup} onValueChange={setSelectedExistingWishlistGroup}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an existing group" />
                  </SelectTrigger>
                  <SelectContent>
                    {wishlistGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="new-wishlist-group-name">New wishlist group name</Label>
                <Input
                  id="new-wishlist-group-name"
                  value={newWishlistGroupName}
                  onChange={(e) => setNewWishlistGroupName(e.target.value)}
                  placeholder='e.g. Birthday Ideas'
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPendingWishlistProduct(null);
                  setSelectedExistingWishlistGroup('');
                  setNewWishlistGroupName('');
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmWishlistGroup}>
                Save to Wishlist
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingCartProduct} onOpenChange={(open) => {
        if (!open) {
          setPendingCartProduct(null);
          setSelectedExistingCartName('');
          setNewCartName('');
        }
      }}>
        <DialogContent className="w-[min(95vw,440px)] max-w-md">
          <DialogHeader>
            <DialogTitle>Name this cart</DialogTitle>
            <DialogDescription>
              Add this item to an existing named cart or create a fresh one like "For Birthday".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {existingCartNames.length > 0 && (
              <div className="space-y-3">
                <Label>Choose how to save this item</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={cartNameMode === 'existing' ? 'default' : 'outline'}
                    onClick={() => setCartNameMode('existing')}
                  >
                    Existing cart
                  </Button>
                  <Button
                    type="button"
                    variant={cartNameMode === 'new' ? 'default' : 'outline'}
                    onClick={() => setCartNameMode('new')}
                  >
                    New cart
                  </Button>
                </div>
              </div>
            )}

            {cartNameMode === 'existing' && existingCartNames.length > 0 ? (
              <div className="space-y-2">
                <Label>Select cart name</Label>
                <Select value={selectedExistingCartName} onValueChange={setSelectedExistingCartName}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an existing cart" />
                  </SelectTrigger>
                  <SelectContent>
                    {existingCartNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="new-cart-name">New cart name</Label>
                <Input
                  id="new-cart-name"
                  value={newCartName}
                  onChange={(e) => setNewCartName(e.target.value)}
                  placeholder='e.g. For Birthday'
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPendingCartProduct(null);
                  setSelectedExistingCartName('');
                  setNewCartName('');
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmAddToCart}>
                Add to Cart
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Account Setup Modal */}
      <AccountSetupModal
        open={showAccountSetup}
        onOpenChange={setShowAccountSetup}
        user={user}
      />

      {/* Floating Action Buttons */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 flex flex-col gap-2 sm:gap-3 z-50">
        {/* Share Button - positioned above ticket button */}
        <div className="relative group">
          <ShareButton
            contentType="site"
            contentTitle="Explore the MyPlug Shop"
            showText={false}
            variant="ghost"
            size="lg"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-110 bg-gradient-to-r from-blue-500 to-purple-600 text-white border-0"
          />
        </div>
        
        {/* Support Ticket Button */}
        {user && (
          <div className="relative group">
            <SupportTicketDialog userId={user.id}>
              <Button 
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-110 bg-gradient-to-r from-orange-500 to-red-600 text-white border-0"
                size="icon"
              >
                <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
              </Button>
            </SupportTicketDialog>
          </div>
        )}
      </div>
    </div>
  );
};

export default ShopDashboard;
