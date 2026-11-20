// @ts-nocheck
import TrackedProduct from "@/components/TrackedProduct";
import RecommendationRail from "@/components/RecommendationRail";
import { analytics } from "@/services/analyticsService";
import { getProductPath } from '@/utils/productUrl';
import NameCollectionDialog from "@/components/shop/NameCollectionDialog";
import "@/styles/storefront.css";
import { useState, useEffect, useRef, useMemo } from "react";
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
import { Heart, ShoppingCart, Search, LogOut, Star, MessageCircle, User, Gift, Filter, TrendingUp, Plus, Minus, Eye, UserCheck, Menu, X, Truck, Settings, Wallet, CreditCard, Crown, Globe, MessageSquare, Package, Play, Shirt, Laptop, Waves, Baby, Home, Store, ChevronLeft, ChevronRight, CheckCircle2, Sparkles, Zap, ShieldCheck, ArrowRight } from "lucide-react";
import { ProductService } from "@/services/productService";
import { OrderService } from "@/services/orderService";
import { SubscriptionService } from "@/services/subscriptionService";
import { PromotionService, Promotion, DEFAULT_PROMOTIONS } from "@/services/promotionService";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import CartModal from "@/components/CartModal";
import AccountSetupModal from "@/components/AccountSetupModal";
import NotificationBell from "@/components/ui/notification-bell";
import { useNavigate, Link } from "react-router-dom";
import ProductImageFallback from "@/components/ProductImageFallback";
import { ProductConditionBadge } from "@/utils/productCondition";
import { alternateProductsByVendor } from "@/utils/alternateProductsByVendor";
import { useUISound } from "@/contexts/SoundContext";
import ShareButton from "@/components/sharing/ShareButton";
import EnhancedWishlistModal from "@/components/wishlist/EnhancedWishlistModal";
import SupportTicketDialog from "@/components/support/SupportTicketDialog";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { generateItemListSchema } from "@/utils/seo/schemaMarkup";

const SHOWCASE_CATEGORIES = [
  {
    name: "Electronics",
    headline: "Smart Tech & Electronics",
    tagline: "Computing, audio, smart accessories & verified tech gear",
    badge: "Trending Tech",
    icon: Laptop,
    surface: "#edf1f6",
    ink: "#32465f",
  },
  {
    name: "Fashion",
    headline: "Wardrobe & Everyday Fits",
    tagline: "Curated apparel, shoes & trending fits for every occasion",
    badge: "Popular Fashion",
    icon: Shirt,
    surface: "#f3eee8",
    ink: "#705442",
  },
  {
    name: "Beauty & Personal Care",
    headline: "Glow & Self-Care Routine",
    tagline: "Skincare, cosmetics, perfumes & grooming essentials",
    badge: "Beauty & Wellness",
    icon: Heart,
    surface: "#f5edf0",
    ink: "#86516a",
  },
  {
    name: "Swimwear",
    headline: "Resort & Beachwear Styles",
    tagline: "Modern sets, modest swimwear, trunks & pool accessories",
    badge: "Resort Pick",
    icon: Waves,
    surface: "#e9f2f2",
    ink: "#326769",
  },
  {
    name: "Home & Living",
    headline: "Comfortable Modern Spaces",
    tagline: "Kitchenware, decor, organizers & cozy living essentials",
    badge: "Cozy Home",
    icon: Home,
    surface: "#edf0e7",
    ink: "#586447",
  },
  {
    name: "Baby & Kids",
    headline: "Little Ones & Family Finds",
    tagline: "Gentle clothing, toys, baby care & nursery essentials",
    badge: "Kids & Family",
    icon: Baby,
    surface: "#f3efdf",
    ink: "#776539",
  },
];

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.myplugshopke.app";

const ShopDashboard = () => {
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const playOpenReviews = useUISound("open_reviews");
  const playSubmitReview = useUISound("submit_review");
  const [user, setUser] = useState<any>(null);
  const [greetingHour, setGreetingHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = window.setInterval(() => setGreetingHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [loading, setLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [showLikedItems, setShowLikedItems] = useState(false);
  useEffect(() => { if (showCart) analytics.trackNavigation("/shop/cart"); else if (showLikedItems) analytics.trackNavigation("/shop/wishlist"); }, [showCart, showLikedItems]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchPopupOpen, setIsSearchPopupOpen] = useState(false);
  const productsSearchInputRef = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState<any[]>([]);
  const productGeneration = useRef(0);
  const [productError, setProductError] = useState(false);
  const [sortOrder, setSortOrder] = useState("recommended");
  const [productLoading, setProductLoading] = useState(false);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [likedItems, setLikedItems] = useState<any[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000000]);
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

  // Promotions Banner state
  const [promotions, setPromotions] = useState<Promotion[]>(DEFAULT_PROMOTIONS);
  const [promoIndex, setPromoIndex] = useState(0);

  useEffect(() => {
    PromotionService.getActivePromotions().then(data => {
      if (data && data.length > 0) {
        setPromotions(data);
      }
    }).catch(err => {
      console.warn("Could not load promotions:", err);
    });
  }, []);

  useEffect(() => {
    if (promotions.length <= 1) return;
    const interval = setInterval(() => {
      setPromoIndex(prev => (prev + 1) % promotions.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [promotions.length]);

  // Category Showcase state (Amazon-inspired horizontal category & products carousel)
  const [showcaseCategoryIndex, setShowcaseCategoryIndex] = useState(0);
  const categoryProductsRowRef = useRef<HTMLDivElement>(null);
  // Reset row scroll position when category changes
  useEffect(() => {
    if (categoryProductsRowRef.current) {
      categoryProductsRowRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [showcaseCategoryIndex]);

  const activeShowcase = SHOWCASE_CATEGORIES[showcaseCategoryIndex];

  // Filter products for the active showcase category & alternate vendors in round-robin order
  const activeShowcaseProducts = useMemo(() => {
    const target = activeShowcase.name.toLowerCase().trim();
    const filtered = products.filter((p: any) => {
      const cat = (p.category || '').toLowerCase().trim();
      const mainCat = (p.main_category || '').toLowerCase().trim();
      if (target === 'beauty & personal care') {
        return cat === 'beauty & personal care' || cat === 'health & beauty' || cat === 'beauty' || cat.includes('beauty') || mainCat.includes('beauty');
      }
      if (target === 'electronics') {
        return cat === 'electronics' || cat.includes('electronic') || mainCat === 'electronics' || mainCat.includes('electronic') || ['accessories', 'airpods', 'mac', 'iphone', 'display'].includes(cat);
      }
      return cat === target || cat.includes(target) || mainCat === target || mainCat.includes(target);
    });

    return alternateProductsByVendor(filtered);
  }, [products, activeShowcase]);

  const handleSelectAndScrollCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    const el = document.getElementById('products-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrevShowcaseCategory = () => {
    const index = (showcaseCategoryIndex - 1 + SHOWCASE_CATEGORIES.length) % SHOWCASE_CATEGORIES.length;
    setShowcaseCategoryIndex(index);
    setSelectedCategory(SHOWCASE_CATEGORIES[index].name);
  };

  const handleNextShowcaseCategory = () => {
    const index = (showcaseCategoryIndex + 1) % SHOWCASE_CATEGORIES.length;
    setShowcaseCategoryIndex(index);
    setSelectedCategory(SHOWCASE_CATEGORIES[index].name);
  };

  const scrollProductsRow = (direction: 'left' | 'right') => {
    if (categoryProductsRowRef.current) {
      const offset = direction === 'left' ? -320 : 320;
      categoryProductsRowRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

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
          .from('profiles').select('*').eq('id', user.id).maybeSingle();
        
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

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadProducts(); }, 900);
    return () => { window.clearTimeout(timer); productGeneration.current += 1; };
  }, [selectedCategory, searchQuery, priceRange]);

  useEffect(() => {
    if (user) { loadCart(); loadWishlist(); loadSubscription(); }
    else { setCartItems([]); setLikedItems([]); }
  }, [user]);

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
    const generation = ++productGeneration.current;
    setProductLoading(true);
    setProductError(false);
    try {
    const effectiveCategory = searchQuery.trim() !== '' ? 'All' : selectedCategory;
    let data = await ProductService.getProductsFiltered(effectiveCategory, searchQuery);
    // Only show approved, active, unbanned products
    data = data.filter((product: any) => product.status === 'approved' && !product.banned && product.is_active !== false);
    
    // Apply price range filter if customized
    if (priceRange[0] > 0 || priceRange[1] < 1000000) {
      data = data.filter((product: any) => 
        product.price >= priceRange[0] && product.price <= priceRange[1]
      );
    }
    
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
    
    if (generation === productGeneration.current) {
      setProducts(productsWithRatings);
      if (searchQuery.trim()) analytics.trackSearch(searchQuery, effectiveCategory, data.length);
      else if (selectedCategory !== 'All') analytics.trackSearch('', selectedCategory, data.length);
      if (priceRange[0] > 0 || priceRange[1] < 1000000) analytics.trackFilterApplied(effectiveCategory, data.length);
    }
    } catch {
      if (generation === productGeneration.current) setProductError(true);
    } finally {
      if (generation === productGeneration.current) setProductLoading(false);
    }
  };

  const sortedProducts = useMemo(() => {
    const list = [...products];
    if (sortOrder === 'price-low') return list.sort((a, b) => Number(a.price) - Number(b.price));
    if (sortOrder === 'price-high') return list.sort((a, b) => Number(b.price) - Number(a.price));
    const baseSorted = list.sort((a, b) => {
      return (b.rating || 0) - (a.rating || 0) || (b.review_count || 0) - (a.review_count || 0) || a.name.localeCompare(b.name);
    });
    return alternateProductsByVendor(baseSorted);
  }, [products, sortOrder]);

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
          ? (supabase as any).rpc('get_reviewer_profiles', { p_user_ids: userIds })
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
        .upsert({
          product_id: productId,
          user_id: user.id,
          rating: reviewRating,
          comment: reviewText,
          title: `${reviewRating} star review`,
          source_order_id: null
        } as any, { onConflict: 'product_id,user_id' });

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

  const handleToggleNavSearch = () => {
    setIsSearchPopupOpen(prev => {
      const willOpen = !prev;
      if (willOpen) {
        // Automatically scroll down past categories section straight to main all products
        const el = document.getElementById('products-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setTimeout(() => {
          productsSearchInputRef.current?.focus();
        }, 250);
      }
      return willOpen;
    });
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
  const profileName = userProfile?.id === user?.id ? userProfile?.first_name : '';
  const rawName = String(profileName || user?.user_metadata?.first_name || user?.user_metadata?.full_name?.split(' ')[0] || '').trim();
  const firstName = rawName ? rawName.charAt(0).toLocaleUpperCase() + rawName.slice(1) : '';
  const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 17 ? 'Good afternoon' : 'Good evening';
  const avatarUrl = (userProfile?.id === user?.id && userProfile?.avatar_url) || user?.user_metadata?.avatar_url;
  const avatarInitial = firstName.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || 'U';

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-xl">Loading...</div>;
  }

  return (
    <div className="storefront shop-page min-h-screen bg-[#faf9f6]">
      {/* Header */}
      <header className="shop-navbar bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
          <div className="flex items-center justify-between gap-3 h-16 lg:h-20">
            {/* Logo and Title */}
            <Link to="/" className="flex min-w-0 flex-1 items-center space-x-2 sm:space-x-4 hover:opacity-90 transition-transform">
              <img 
                src="/myplug-uploads/icon-orange-transparent.png"
                alt="MyPlug Logo" 
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain"
              />
              <div className="min-w-0">
                <h1 className="truncate text-base sm:text-xl font-bold text-orange-600">MyPlug <span className="hidden sm:inline">Shop</span></h1>
                <p className="text-[10px] sm:text-xs text-slate-500">Shop Through Chat</p>
              </div>
            </Link>
            
            {/* Discovery actions, then personal shopping tools. */}
            <nav aria-label="Shop navigation" className="hidden lg:flex items-center gap-2 xl:gap-3">
              {/* Search button before 'Shop through chat' button - opens search popup at top of products and scrolls down */}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleToggleNavSearch}
                className={`shop-nav-icon relative h-10 w-10 rounded-full transition-colors ${
                  isSearchPopupOpen ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-100'
                }`}
                aria-label="Search all products"
                aria-expanded={isSearchPopupOpen}
                title="Search all products"
              >
                <Search className="w-5 h-5" />
                {searchQuery && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-slate-900" />
                )}
              </Button>

              <Button asChild className="h-10 rounded-full bg-[#263c35] px-4 text-white shadow-none hover:bg-[#344f45]">
                <Link to="/chat"><MessageCircle className="mr-2 h-4 w-4" />Shop through chat</Link>
              </Button>
              <Button asChild variant="ghost" className="h-10 rounded-full px-4 text-slate-700 hover:bg-slate-100">
                <Link to="/gift"><Gift className="mr-2 h-4 w-4" />Find a gift</Link>
              </Button>
              <div className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
              <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                <SelectTrigger aria-label="Display currency" className="h-9 w-[76px] rounded-full border-0 bg-slate-50 text-xs shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="KES">KES</SelectItem><SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem><SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
              {/* Notification Bell */}
              {user ? (
                <NotificationBell 
                  userId={user.id} 
                  className="shop-nav-icon text-slate-600 hover:bg-slate-100"
                />
              ) : null}
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowLikedItems(true)}
                aria-label={`Open wishlist, ${likedItems.length} items`}
                title="Wishlist"
                className="shop-nav-icon text-slate-600 hover:bg-slate-100 relative"
              >
                <Heart className="w-5 h-5" />
                {likedItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-red-500">
                    {likedItems.length}
                  </Badge>
                )}
              </Button>
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowCart(true)}
                aria-label={`Open cart, ${cartItems.length} items`}
                title="Cart"
                className="shop-nav-icon text-slate-600 hover:bg-slate-100 relative"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartItems.length > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 rounded-full p-0 text-xs bg-green-500">
                    {cartItems.length}
                  </Badge>
                )}
              </Button>
              
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      aria-label="Open account menu"
                      className="ml-1 flex h-12 items-center gap-2 rounded-full pl-2 pr-3 text-slate-700 hover:bg-slate-50"
                    >
                      <Avatar className="w-9 h-9 border border-slate-200">
                        <AvatarImage src={avatarUrl} />
                        <AvatarFallback className="bg-[#edf0e7] text-[#586447]">{avatarInitial}</AvatarFallback>
                      </Avatar>
                      <span className="block text-left leading-tight">
                        <span className="block text-[11px] font-normal text-slate-500">{greeting}{firstName ? ',' : ''}</span>
                        <span className="block max-w-[120px] truncate text-sm font-semibold">{firstName || 'My account'}</span>
                      </span>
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
            </nav>

            {/* Mobile Navigation */}
            <div className="lg:hidden flex shrink-0 items-center justify-end gap-1">
              {user && <NotificationBell userId={user.id} className="shop-nav-icon text-slate-600" />}
              {/* Cart and Wishlist buttons for quick access */}
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => user ? setShowCart(true) : navigate('/auth')}
                className="shop-nav-icon relative h-9 w-9 shrink-0 text-slate-600 hover:bg-slate-100"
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
                className="shop-nav-icon relative h-9 w-9 shrink-0 text-slate-600 hover:bg-slate-100"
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
                aria-expanded={mobileMenuOpen}
                aria-controls="shop-mobile-menu"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </div>

          <div className="lg:hidden flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-2.5">
            <p className="min-w-0 max-w-full truncate text-xs font-medium text-slate-600">{user ? greeting + (firstName ? ', ' + firstName : '') : 'Welcome to MyPlug'}</p>
            <nav aria-label="Shopping shortcuts" className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleToggleNavSearch}
                className={`relative flex items-center justify-center rounded-full h-8 w-8 transition-colors ${
                  isSearchPopupOpen ? 'bg-slate-100 text-slate-900 border border-slate-300' : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
                aria-label="Search all products"
                title="Search all products"
              >
                <Search className="h-3.5 w-3.5" />
                {searchQuery && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-slate-900" />
                )}
              </button>
              <Link to="/chat" className="flex items-center gap-1.5 rounded-full bg-[#263c35] px-3 py-2 text-xs font-medium text-white"><MessageCircle className="h-3.5 w-3.5" />Chat to shop</Link>
              <Link to="/gift" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"><Gift className="h-3.5 w-3.5" />Find a gift</Link>
            </nav>
          </div>
          {/* Mobile Menu Dropdown */}
          {mobileMenuOpen && (
            <div id="shop-mobile-menu" className="lg:hidden border-t border-slate-100 bg-white">
              <div className="py-4 space-y-3">
                <div className="flex items-center justify-between px-4"><span className="text-sm text-slate-500">Display currency</span>              {/* Currency Selector for Mobile */}
              <Select value={selectedCurrency} onValueChange={setSelectedCurrency}>
                <SelectTrigger aria-label="Display currency" className="h-9 w-[72px] text-xs">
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
                      <Avatar className="w-9 h-9 border border-slate-200">
                        <AvatarImage src={avatarUrl} />
                        <AvatarFallback className="bg-[#edf0e7] text-[#586447]">{avatarInitial}</AvatarFallback>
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
      <RecommendationRail onSelect={product => navigate(getProductPath(product))} />
      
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



        {/* Category navigation and collection preview */}
        <div className="mb-8 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-7">
          {/* Top Category Tabs Bar with Category Carousel Controls */}
          <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 mb-5 pb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 max-w-full">
              <button
                type="button"
                aria-pressed={selectedCategory === 'All'}
                onClick={() => setSelectedCategory('All')}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${selectedCategory === 'All' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
              >All categories</button>
              {SHOWCASE_CATEGORIES.map((cat, idx) => {
                const IconComponent = cat.icon;
                const isActive = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => { setShowcaseCategoryIndex(idx); setSelectedCategory(cat.name); }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white border border-slate-900"
                        : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
                    }`}
                  >
                    <IconComponent className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-500"}`} />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Next / Previous Category Arrow Steppers */}
            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <button
                onClick={handlePrevShowcaseCategory}
                className="w-8 h-8 rounded-full bg-white hover:bg-orange-50 border border-slate-200 text-slate-700 hover:text-orange-600 flex items-center justify-center shadow-xs transition"
                aria-label="Previous Category"
                title="Previous Category"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-500 px-1">
                {showcaseCategoryIndex + 1} / {SHOWCASE_CATEGORIES.length}
              </span>
              <button
                onClick={handleNextShowcaseCategory}
                className="w-8 h-8 rounded-full bg-white hover:bg-orange-50 border border-slate-200 text-slate-700 hover:text-orange-600 flex items-center justify-center shadow-xs transition"
                aria-label="Next Category"
                title="Next Category"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Showcase Grid: Left Spotlight Card + Right Products Row */}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Each collection has its own muted palette and category illustration. */}
            <section
              className="lg:col-span-4 rounded-2xl p-5 sm:p-6 flex flex-col min-h-[340px]"
              style={{ backgroundColor: activeShowcase.surface, color: activeShowcase.ink }}
              aria-label={activeShowcase.name + ' collection'}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em]">
                <span>The {activeShowcase.name === 'Beauty & Personal Care' ? 'beauty' : activeShowcase.name.toLowerCase()} edit</span>
                <span className="tabular-nums opacity-60">0{showcaseCategoryIndex + 1}</span>
              </div>
              <div className="flex items-center justify-center py-7" aria-hidden="true">
                <div className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-current/10 bg-white/60 shadow-sm">
                  <activeShowcase.icon className="h-12 w-12" strokeWidth={1.25} />
                </div>
              </div>
              <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">{activeShowcase.name}</h3>
              <p className="mt-3 text-sm leading-relaxed opacity-80">{activeShowcase.tagline}</p>
              <div className="mt-auto pt-6">
                <p className="mb-3 text-xs opacity-70">{activeShowcaseProducts.length} items to discover</p>
                <button
                  type="button"
                  onClick={() => handleSelectAndScrollCategory(activeShowcase.name)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/90 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white"
                >
                  <span>Explore collection</span>
                  <ArrowRight className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-1" />
                </button>
              </div>
            </section>

            {/* Right: Products Row for this Category */}
            <div className="lg:col-span-8 flex flex-col justify-between min-w-0">
              {/* Row Subheader with row scroll buttons */}
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Popular in {activeShowcase.name}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  <span className="text-xs font-semibold text-orange-600 hidden sm:inline">
                    Authentic Kenyan Sellers
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => scrollProductsRow('left')}
                    className="w-7 h-7 rounded-full bg-white hover:bg-orange-50 border border-slate-200 text-slate-600 hover:text-orange-600 flex items-center justify-center transition shadow-xs"
                    aria-label="Scroll products left"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => scrollProductsRow('right')}
                    className="w-7 h-7 rounded-full bg-white hover:bg-orange-50 border border-slate-200 text-slate-600 hover:text-orange-600 flex items-center justify-center transition shadow-xs"
                    aria-label="Scroll products right"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Horizontal Scrollable Product Track */}
              <div
                ref={categoryProductsRowRef}
                className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar scroll-smooth py-1 px-0.5"
              >
                {activeShowcaseProducts.length > 0 ? (
                  activeShowcaseProducts.slice(0, 8).map((prod: any) => {
                    const discount = prod.original_price && prod.original_price > prod.price
                      ? Math.round(((prod.original_price - prod.price) / prod.original_price) * 100)
                      : null;
                    const liked = likedItems.some(i => i.product_id === prod.id);
                    const inCart = cartItems.some(i => i.product_id === prod.id);

                    return (
                      <div
                        key={prod.id}
                        onClick={() => { analytics.trackProductClick(prod.id); navigate(getProductPath(prod)); }}
                        className="w-44 sm:w-48 shrink-0 bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer group"
                      >
                        {/* Image Container */}
                        <div className="relative aspect-square w-full bg-slate-50 overflow-hidden">
                          <ProductImageFallback
                            product={prod}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            alt={prod.name}
                          />

                          {/* Discount / Verified badge */}
                          {discount ? (
                            <span className="absolute top-2 left-2 bg-rose-500 text-white font-black text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                              -{discount}%
                            </span>
                          ) : (
                            <span className="absolute top-2 left-2 bg-emerald-500 text-white font-bold text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                              Verified
                            </span>
                          )}

                          {/* Wishlist Heart */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleLike(prod);
                            }}
                            className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md shadow-xs transition-transform active:scale-90 ${
                              liked
                                ? "bg-rose-50 text-rose-500 hover:bg-rose-100"
                                : "bg-white/90 text-slate-500 hover:text-rose-500 hover:bg-white"
                            }`}
                            aria-label="Wishlist"
                          >
                            <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current text-rose-500" : ""}`} />
                          </button>
                        </div>

                        {/* Product Info */}
                        <div className="p-3 flex flex-col flex-1 justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-orange-600 block truncate">
                                {prod.category}
                              </span>
                              <ProductConditionBadge product={prod} size="xs" />
                            </div>
                            <h5 className="font-bold text-xs text-slate-800 line-clamp-2 leading-snug group-hover:text-orange-600 transition-colors">
                              {prod.name}
                            </h5>
                          </div>

                          <div className="pt-1">
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-black text-sm text-slate-900">
                                {formatPrice(getConvertedPrice(prod.price || 0), selectedCurrency)}
                              </span>
                              {prod.original_price && prod.original_price > prod.price && (
                                <span className="text-[10px] text-slate-400 line-through">
                                  {formatPrice(getConvertedPrice(prod.original_price), selectedCurrency)}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToCart(prod);
                              }}
                              className={`mt-2 w-full py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                                inCart
                                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                  : "bg-orange-50 text-orange-600 hover:bg-orange-500 hover:text-white border border-orange-200"
                              }`}
                            >
                              <ShoppingCart className="w-3 h-3" />
                              <span>{inCart ? "In Cart ✓" : "Add to Cart"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="w-full py-8 text-center bg-white/70 rounded-2xl border border-dashed border-orange-200 p-6 flex flex-col items-center justify-center gap-2">
                    <Package className="w-8 h-8 text-orange-400" />
                    <p className="text-xs font-bold text-slate-700">Explore items across all categories below</p>
                    <p className="text-[11px] text-slate-500 max-w-sm">
                      Vendors frequently upload new stock. Check out all products currently listed.
                    </p>
                    <Button
                      size="sm"
                      onClick={() => handleSelectAndScrollCategory("All")}
                      className="mt-2 bg-orange-500 hover:bg-orange-600 text-white text-xs rounded-full font-bold"
                    >
                      Browse All Products
                    </Button>
                  </div>
                )}

                {/* 'View All in Category' Card at end of row */}
                {activeShowcaseProducts.length > 0 && (
                  <div
                    onClick={() => handleSelectAndScrollCategory(activeShowcase.name)}
                    className="w-36 sm:w-40 shrink-0 bg-white/90 hover:bg-orange-50 rounded-2xl border border-dashed border-orange-300 hover:border-orange-500 shadow-xs flex flex-col items-center justify-center p-4 text-center cursor-pointer transition-all group"
                  >
                    <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center mb-2 group-hover:scale-110 group-hover:bg-orange-500 group-hover:text-white transition-all">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-xs text-slate-800 group-hover:text-orange-600">
                      View All
                    </span>
                    <span className="text-[10px] text-slate-500 mt-0.5">
                      {activeShowcase.name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Categories Bar & Search Toolbar */}
        <div id="products-section" className="scroll-mt-20 lg:scroll-mt-24 mb-6 sm:mb-8 space-y-4">
          {/* Pop-out Search Card at the top of products section (below categories) */}
          {isSearchPopupOpen && (
            <div 
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 animate-in fade-in slide-in-from-top-3 duration-200"
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center">
                    <Search className="w-3.5 h-3.5 text-slate-600" />
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                      Search All Products
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Returns results across all categories
                    </span>
                  </div>
                </div>
                <button 
                  type="button" 
                  onClick={() => setIsSearchPopupOpen(false)}
                  className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-full transition-colors"
                  aria-label="Close search pop-out"
                  title="Close search"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:border-slate-400 focus-within:bg-white transition-all shadow-xs">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <Input
                  ref={productsSearchInputRef}
                  type="text"
                  aria-label="Search all products"
                  placeholder="Type keywords to filter all products in real time..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsSearchPopupOpen(false);
                    }
                  }}
                  className="border-0 bg-transparent p-0 h-8 text-sm focus-visible:ring-0 shadow-none text-slate-800 placeholder:text-slate-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      productsSearchInputRef.current?.focus();
                    }}
                    className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-200/50"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 px-1">
                <span>
                  {searchQuery.trim() ? (
                    <>Filtering products for <span className="font-semibold text-slate-800">{searchQuery.trim()}</span></>
                  ) : (
                    "Live keywords filtering across all products"
                  )}
                </span>
                <span className="font-semibold text-slate-600 tabular-nums">
                  {productLoading ? 'Searching...' : `${products.length} found`}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Find your everyday favourites</h3>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-white rounded-full shadow-sm border border-slate-200 px-3 py-1.5 w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <Input
                  type="text"
                  aria-label="Search all products" placeholder="Search all products..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="border-0 bg-transparent p-0 h-8 focus-visible:ring-0 text-xs sm:text-sm shadow-none"
                />
                {searchQuery && (
                  <button aria-label="Clear search" onClick={() => setSearchQuery("")} className="text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <Button 
                variant="outline" 
                size="sm" 
                className={`rounded-full border-slate-200 h-10 text-xs font-semibold ${showFilters ? 'bg-orange-50 border-orange-300 text-orange-600' : 'text-slate-600'}`}
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="w-3.5 h-3.5 mr-1.5" />
                Filters
              </Button>
            </div>
          </div>

          {/* Price Range Filter Drawer */}
          {showFilters && (
            <Card className="p-4 bg-white/90 backdrop-blur-sm rounded-2xl border-slate-200 shadow-sm animate-fade-in">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Price Range Filter</h4>
              <div className="space-y-3 max-w-md">
                <Slider
                  value={priceRange}
                  onValueChange={(value) => setPriceRange(value as [number, number])}
                  max={1000000}
                  min={0}
                  step={1000}
                  className="w-full"
                />
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>KES {priceRange[0].toLocaleString()}</span>
                  <span>KES {priceRange[1] >= 1000000 ? '1,000,000+' : priceRange[1].toLocaleString()}</span>
                </div>
              </div>
            </Card>
          )}

        </div>

        {/* Products Grid */}
        {productLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4"></div>
            <span className="text-gray-600 text-lg">Loading the collection...</span>
          </div>
        ) : productError ? (
          <div role="alert" className="rounded-2xl border bg-white p-12 text-center">
            <h3 className="text-lg font-semibold">Could not load the collection</h3>
            <p className="mt-2 mb-5 text-slate-500">Please try again in a moment.</p>
            <Button onClick={() => loadProducts()}>Try again</Button>
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center mb-4">
              <Search className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-800 mb-2">No products found</h3>
            <p className="text-gray-600 mb-4">
              {searchQuery.trim()
                ? `No products found matching ${searchQuery.trim()}. Try a different search term.`
                : "Try adjusting your search or browse different categories"}
            </p>
            <Button onClick={() => { setSelectedCategory("All"); setSearchQuery(""); setPriceRange([0, 1000000]); }} className="bg-orange-500 hover:bg-orange-600">
              Browse All Products
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h3 className="text-lg font-semibold text-gray-800">
                {searchQuery.trim() ? (
                  <>
                    Search results for <span className="text-slate-900">{searchQuery.trim()}</span>
                  </>
                ) : (
                  selectedCategory === "All" ? "All Products" : selectedCategory
                )} 
                <span className="text-gray-500 ml-2">({products.length} {products.length === 1 ? 'item' : 'items'})</span>
              </h3>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Select value={sortOrder} onValueChange={setSortOrder}>
                  <SelectTrigger aria-label="Sort products" className="w-44 bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recommended">Top rated</SelectItem>
                    <SelectItem value="price-low">Price: low to high</SelectItem>
                    <SelectItem value="price-high">Price: high to low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
              {sortedProducts.map(product => {
                const liked = likedItems.some((item: any) => item.product_id === product.id);
                const isInCart = cartItems.some((item: any) => item.product_id === product.id);
                const hasDiscount = product.original_price && product.original_price > product.price;
                const discountPercent = hasDiscount
                  ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
                  : null;

                return (
                  <TrackedProduct key={product.id} id={product.id}><Card
                    key={product.id}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:shadow-sm hover:-translate-y-1 transition-all duration-300"
                  >
                    <div className="relative aspect-square overflow-hidden bg-slate-50">
                      <ProductImageFallback
                        product={product}
                        className="h-full w-full object-cover object-center group-hover:opacity-90 transition-transform duration-500 cursor-pointer"
                        alt={product.name}
                        onClick={() => { analytics.trackProductClick(product.id); navigate(getProductPath(product)); }}
                      />
                      
                      {/* Floating Discount Badge */}
                      {discountPercent ? (
                        <span className="absolute top-2.5 left-2.5 bg-rose-500 text-white font-extrabold text-[10px] sm:text-xs px-2 py-0.5 rounded-full shadow-sm">
                          -{discountPercent}%
                        </span>
                      ) : product.is_featured ? (
                        <span className="absolute top-2.5 left-2.5 bg-amber-500 text-white font-bold text-[10px] sm:text-xs px-2 py-0.5 rounded-full shadow-sm">
                          Featured
                        </span>
                      ) : null}

                      {/* Floating Action Icons */}
                      <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 z-10">
                        {/* Heart / Wishlist Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLike(product);
                          }}
                          className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md shadow-sm transition-transform active:scale-90 ${
                            liked
                              ? 'bg-rose-50 text-rose-500 hover:bg-rose-100'
                              : 'bg-white/90 text-slate-600 hover:bg-white hover:text-rose-500'
                          }`}
                          aria-label="Save to wishlist"
                        >
                          <Heart className={`w-4 h-4 ${liked ? 'fill-current text-rose-500' : ''}`} />
                        </button>

                        {/* Quick View / Review icon */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowProductReviews(product.id);
                            loadProductReviews(product.id);
                            try { playOpenReviews(); } catch {}
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center bg-white/90 text-slate-600 hover:bg-white hover:text-slate-900 backdrop-blur-md shadow-sm transition-transform active:scale-90"
                          aria-label="View reviews"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <CardContent className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                          <div className="flex items-center gap-1.5 truncate max-w-[180px]">
                            <span className="text-orange-600/90 font-medium truncate">{product.category}</span>
                            <ProductConditionBadge product={product} size="xs" />
                          </div>
                          {product.rating > 0 ? (
                            <div className="flex items-center gap-1 text-amber-500">
                              <Star className="w-3 h-3 fill-current" />
                              <span className="font-bold text-slate-800">{product.rating.toFixed(1)}</span>
                              <span className="text-slate-400 font-normal">({product.review_count || 0})</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[10px]">New</span>
                          )}
                        </div>

                        <h4
                          className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-2 group-hover:text-orange-600 transition-colors cursor-pointer leading-snug"
                          onClick={() => { analytics.trackProductClick(product.id); navigate(getProductPath(product)); }}
                        >
                          {product.name}
                        </h4>
                      </div>

                      <div className="space-y-2 pt-1">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                            {formatPrice(getConvertedPrice(product.price || 0), selectedCurrency)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-slate-400 line-through">
                              {formatPrice(getConvertedPrice(product.original_price), selectedCurrency)}
                            </span>
                          )}
                        </div>

                        <Button
                          onClick={() => handleAddToCart(product)}
                          className={`w-full font-bold text-xs h-9 rounded-xl transition-all duration-200 ${
                            isInCart
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-orange-500 hover:bg-orange-600 text-white shadow-sm hover:shadow'
                          }`}
                        >
                          <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
                          {isInCart ? 'In Cart ✓' : 'Add to Cart'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card></TrackedProduct>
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
        onClose={() => { setShowCart(false); void loadCart(); }}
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

      {pendingWishlistProduct && user && (
        <NameCollectionDialog key={pendingWishlistProduct.id} userId={user.id} product={pendingWishlistProduct} type="wishlist"
          onClose={() => setPendingWishlistProduct(null)} onSaved={loadWishlist} />
      )}

      {pendingCartProduct && user && (
        <NameCollectionDialog key={pendingCartProduct.id} userId={user.id} product={pendingCartProduct} type="cart"
          onClose={() => setPendingCartProduct(null)} onSaved={loadCart} />
      )}

      {/* Account Setup Modal */}
      <AccountSetupModal
        open={showAccountSetup}
        onOpenChange={setShowAccountSetup}
        user={user}
      />

      {/* Compact share and support dock */}
      <div
        role="group"
        aria-label="Share and support"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex flex-col gap-2 rounded-2xl border border-stone-200/80 bg-white/95 p-1.5 shadow-[0_4px_24px_-6px_rgba(30,45,37,0.18)] backdrop-blur-sm sm:bottom-6 sm:right-6"
      >
        <ShareButton
          contentType="site"
          contentTitle="Explore the MyPlug Shop"
          showText
          label="Share shop"
          variant="ghost"
          size="default"
          className="h-11 justify-start gap-2.5 rounded-xl px-3.5 text-sm font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950 transition-colors"
        />
        {user && (
          <SupportTicketDialog userId={user.id}>
            <Button
              aria-label="Create a support ticket"
              className="h-11 justify-start gap-2.5 rounded-xl bg-[#263c35] px-3.5 text-sm font-medium text-white shadow-none hover:bg-[#354f45] transition-colors"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>Get help</span>
            </Button>
          </SupportTicketDialog>
        )}
      </div>
    </div>
  );
};

export default ShopDashboard;
