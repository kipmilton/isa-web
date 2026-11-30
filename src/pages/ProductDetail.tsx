// @ts-nocheck
import { analytics } from "@/services/analyticsService";
import VendorStoreReviews from '@/components/VendorStoreReviews';
import CartModal from "@/components/CartModal";
import NameCollectionDialog from "@/components/shop/NameCollectionDialog";
import ProductImageGallery from "@/components/shop/ProductImageGallery";
import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ArrowLeft, 
  Heart, 
  ShoppingCart, 
  Star, 
  MessageCircle, 
  ChevronLeft, 
  ChevronRight,
  Store,
  Truck,
  ShieldCheck,
  Check,
  Sparkles,
  MapPin,
  Zap,
  Share2
} from "lucide-react";
import { Product, ProductAttribute, ProductImage, ProductReview } from "@/types/product";
import { ProductService } from "@/services/productService";
import { OrderService } from "@/services/orderService";
import ProductDeliveryEstimate from "@/components/ProductDeliveryEstimate";
import { ProductConditionBadge, isElectronicsCategory } from "@/utils/productCondition";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import ProductImageFallback from "@/components/ProductImageFallback";
import { useUISound } from "@/contexts/SoundContext";
import EnhancedShareButton from "@/components/sharing/EnhancedShareButton";
import { usePageMeta } from "@/hooks/usePageMeta";
import { SocialShareService } from "@/services/socialShareService";
import { useUserProfile } from "@/contexts/UserProfileContext";
import { useAuthModal } from "@/contexts/AuthModalContext";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { generateProductSchema, generateBreadcrumbSchema } from "@/utils/seo/schemaMarkup";

import { getProductPath, getProductIdFromPath } from '@/utils/productUrl';
import { resolveProductGallery } from '@/utils/productGallery';

const ProductDetail = () => {
  const [showProductCart, setShowProductCart] = useState(false);
  const [checkoutAfterNaming, setCheckoutAfterNaming] = useState(false);
  const [collectionItem, setCollectionItem] = useState<{ product: any; type: "cart" | "wishlist"; quantity: number } | null>(null);
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const playSubmitReview = useUISound("submit_review");
  const params = useParams();
  const location = useLocation();
  const productId = params.productId || getProductIdFromPath(params['*'] || '');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const { profile } = useUserProfile();
  const { openAuthModal } = useAuthModal();
  const productRequest = useRef(0);
  const interactionRequest = useRef(0);
  
  const [product, setProduct] = useState<Product | null>(null);
  const [productImages, setProductImages] = useState<ProductImage[]>([]);
  const [productAttributes, setProductAttributes] = useState<ProductAttribute[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [vendorInfo, setVendorInfo] = useState<{ first_name?: string; last_name?: string; company?: string; brand_name?: string; logo_url?: string; county?: string; is_temp_offline?: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [userReview, setUserReview] = useState<ProductReview | null>(null);
  const [isInCart, setIsInCart] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [similarProductsLiked, setSimilarProductsLiked] = useState<Set<string>>(new Set());
  const [similarProductsInCart, setSimilarProductsInCart] = useState<Set<string>>(new Set());
  const similarProductsScrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Variant & Quantity Selection State
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<"details" | "reviews">("details");
  const detailsSectionRef = useRef<HTMLDivElement>(null);

  // Generate share metadata for this product
  const shareMetadata = useMemo(() => product ? SocialShareService.generateProductMetadata(product, `${window.location.origin}${getProductPath(product)}`) : undefined, [product]);
  
  // Update page meta tags
  usePageMeta(shareMetadata);

  // SEO for product page
  const productSEO = useMemo(() => product ? {
    title: PAGE_SEO.product(product.name, product.category || 'Product', product.price).title,
    description: PAGE_SEO.product(product.name, product.category || 'Product', product.price).description,
    keywords: PAGE_SEO.product(product.name, product.category || 'Product', product.price).keywords,
    image: product.main_image || undefined,
    url: `https://www.myplug.co.ke${getProductPath(product)}`,
    type: 'product',
    schema: [
      generateProductSchema({
        id: product.id,
        name: product.name,
        description: product.description || undefined,
        price: product.price,
        originalPrice: product.original_price || undefined,
        currency: 'KES',
        image: product.main_image || undefined,
        images: product.images || undefined,
        category: product.category,
        brand: product.brand || undefined,
        sku: product.sku || undefined,
        rating: product.rating || undefined,
        reviewCount: product.review_count || undefined,
        inStock: (product.stock_quantity ?? 0) > 0,
        vendorName: vendorInfo?.brand_name || vendorInfo?.company || `${vendorInfo?.first_name || ''} ${vendorInfo?.last_name || ''}`.trim() || undefined
      }),
      generateBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Shop', url: '/shop' },
        { name: product.category || 'Products', url: `/shop?category=${product.category}` },
        { name: product.name }
      ])
    ]
  } : {}, [product, vendorInfo]);
  useSEO(productSEO);

  const isVendorOffline = Boolean(
    (product as any)?.temp_offline_hidden ||
    (product as any)?.is_temp_offline ||
    vendorInfo?.is_temp_offline
  );

  // Session/token refreshes must not reload the whole product screen.
  useEffect(() => {
    const prefetched = (location.state as any)?.prefetchedProduct as Product | undefined;
    const hasPrefetch = Boolean(prefetched && prefetched.id === productId);

    setVendorInfo(null);
    setProductAttributes([]);
    setProductReviews([]);
    setSimilarProducts([]);
    setCurrentImageIndex(0);
    setSelectedSize(null);
    setSelectedColor(null);
    setSelectedStyle(null);

    if (hasPrefetch && prefetched) {
      setProduct(prefetched);
      setProductImages(resolveProductGallery(prefetched, []) as ProductImage[]);
      setLoading(false);
    } else {
      setProduct(null);
      setProductImages([]);
    }

    if (productId) void loadProductDetails(!hasPrefetch);
    else { setProduct(null); setLoading(false); }
    return () => { productRequest.current += 1; };
  }, [productId]);

  useEffect(() => {
    if (productId && user?.id) void checkUserInteractions();
    else { setIsInCart(false); setIsLiked(false); setUserReview(null); setSimilarProductsLiked(new Set()); setSimilarProductsInCart(new Set()); }
    return () => { interactionRequest.current += 1; };
  }, [productId, user?.id]);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    ProductService.getSimilarProducts(product.id, product.subcategory || undefined, product.category || undefined).then(products => {
      if (active) setSimilarProducts(products as Product[]);
    }).catch(error => console.error('Error loading similar products:', error));
    return () => { active = false; };
  }, [product?.id]);

  // Extract Size, Color, and Style options from product_attributes or product.specifications
  const sizeAttribute = useMemo(() => {
    const attr = productAttributes.find(a => 
      ['size', 'shoe size', 'sizes', 'clothing size'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Size'] || 
                      (product?.specifications as any)?.attributes?.['size'] ||
                      (product?.specifications as any)?.['size'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const availableSizes = useMemo(() => {
    if (!sizeAttribute) return [];
    return String(sizeAttribute).split(',').map((s: string) => s.trim()).filter(Boolean);
  }, [sizeAttribute]);

  const colorAttribute = useMemo(() => {
    const attr = productAttributes.find(a => 
      ['color', 'colors', 'colour', 'shade'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Color'] || 
                      (product?.specifications as any)?.attributes?.['color'] ||
                      (product?.specifications as any)?.['color'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const styleAttribute = useMemo(() => {
    const attr = productAttributes.find(a => 
      ['style', 'styles', 'item style', 'swimwear style'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Style'] || 
                      (product?.specifications as any)?.attributes?.['style'] ||
                      (product?.specifications as any)?.['style'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  useEffect(() => {
    if (availableSizes.length > 0 && !selectedSize) {
      setSelectedSize(availableSizes[0]);
    }
  }, [availableSizes, selectedSize]);

  useEffect(() => {
    if (colorAttribute && !selectedColor) {
      setSelectedColor(colorAttribute);
    }
  }, [colorAttribute, selectedColor]);

  useEffect(() => {
    if (styleAttribute && !selectedStyle) {
      setSelectedStyle(styleAttribute);
    }
  }, [styleAttribute, selectedStyle]);

  // Auto-scroll for similar products
  useEffect(() => {
    if (similarProducts.length > 0 && similarProductsScrollRef.current && !isPaused) {
      const scrollContainer = similarProductsScrollRef.current;
      let scrollPosition = 0;
      
      const scrollInterval = setInterval(() => {
        if (!isPaused && scrollContainer) {
          scrollPosition += 1;
          if (scrollPosition >= scrollContainer.scrollWidth - scrollContainer.clientWidth) {
            scrollPosition = 0; // Reset to start
          }
          scrollContainer.scrollTo({
            left: scrollPosition,
            behavior: 'smooth'
          });
        }
      }, 50); // Adjust speed here (lower = faster)

      return () => clearInterval(scrollInterval);
    }
  }, [similarProducts, isPaused]);

  const scrollSimilarProducts = (direction: 'left' | 'right', fast: boolean = false) => {
    if (similarProductsScrollRef.current) {
      const scrollAmount = fast ? 400 : 200;
      const newScrollPosition = direction === 'left' 
        ? similarProductsScrollRef.current.scrollLeft - scrollAmount
        : similarProductsScrollRef.current.scrollLeft + scrollAmount;
      
      similarProductsScrollRef.current.scrollTo({
        left: newScrollPosition,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    if (profile?.user_type === 'vendor' && profile.status === 'rejected') navigate('/vendor-rejection');
  }, [profile?.user_type, profile?.status, navigate]);

  const loadProductDetails = async (showLoader = true) => {
    const request = ++productRequest.current;
    if (showLoader) setLoading(true);
    try {
      // Fire all 4 independent queries in parallel immediately — zero waterfall!
      const productPromise = ProductService.getProduct(productId!);
      const imagesPromise = ProductService.getProductImages(productId!);
      const attributesPromise = ProductService.getProductAttributes(productId!);
      const reviewsPromise = ProductService.getProductReviews(productId!);

      const productResult = await productPromise;
      if (request !== productRequest.current) return;
      if (productResult.error || !productResult.data) throw new Error("Product not found");

      const pData = productResult.data as Product;
      if (pData.banned) {
        toast({
          title: "Product Unavailable",
          description: "This product is currently unavailable.",
          variant: "destructive"
        });
        navigate('/shop');
        return;
      }
      if (pData.status !== 'approved' && pData.vendor_id !== user?.id) {
        toast({
          title: "Product Under Review",
          description: "This product is currently pending review.",
          variant: "destructive"
        });
        navigate('/shop');
        return;
      }

      // Render product immediately without blocking on reviews/attributes/vendor fallback
      setProduct(pData);
      const initialGallery = resolveProductGallery(pData, []) as ProductImage[];
      if (initialGallery.length > 0) {
        setProductImages(initialGallery);
      }
      if (productResult.data.vendor) {
        setVendorInfo(productResult.data.vendor);
      }
      setLoading(false);

      analytics.trackProductView(pData.id);
      const canonicalPath = getProductPath(pData);
      if (window.location.pathname !== canonicalPath) {
        navigate(canonicalPath + window.location.search + window.location.hash, { replace: true });
      }

      // Hydrate vendor fallback in parallel if relation wasn't populated
      if (!productResult.data.vendor && productResult.data.vendor_id) {
        supabase
          .from('public_vendor_profiles' as any)
          .select('first_name, last_name, company, brand_name, logo_url, county, is_temp_offline')
          .eq('id', productResult.data.vendor_id)
          .single()
          .then(({ data: vendorProfile, error: vendorError }) => {
            if (request === productRequest.current && vendorProfile && !vendorError) {
              setVendorInfo(vendorProfile as any);
            }
          });
      }

      // Hydrate gallery, attributes, and reviews as soon as the already-running promises finish
      const [imagesResult, attributesResult, reviewsResult] = await Promise.all([
        imagesPromise,
        attributesPromise,
        reviewsPromise,
      ]);
      if (request !== productRequest.current) return;

      const resolvedGallery = resolveProductGallery(pData, imagesResult) as ProductImage[];
      if (resolvedGallery.length > 0) {
        setProductImages(resolvedGallery);
      } else if (productResult.data.main_image) {
        setProductImages([{
          id: 'main',
          product_id: productId!,
          image_url: productResult.data.main_image,
          image_description: 'Main Product Image',
          display_order: 0,
          is_main_image: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }]);
      }

      setProductAttributes((attributesResult as ProductAttribute[]).filter(attr =>
        isElectronicsCategory(pData.category, pData.main_category) ||
        !['condition', 'product condition'].includes((attr.attribute_name || '').toLowerCase().trim())
      ));
      setProductReviews(reviewsResult as ProductReview[]);
    } catch (error) {
      if (request !== productRequest.current) return;
      toast({
        title: "Error",
        description: "Failed to load product details",
        variant: "destructive"
      });
      navigate('/shop');
    } finally {
      if (request === productRequest.current) setLoading(false);
    }
  };

  const checkUserInteractions = async () => {
    if (!user?.id || !productId) return;
    const request = ++interactionRequest.current;
    try {
      const [cartItems, wishlistItems, review] = await Promise.all([
        OrderService.getCartItems(user.id), OrderService.getWishlistItems(user.id),
        ProductService.getUserReview(productId, user.id),
      ]);
      if (request !== interactionRequest.current) return;
      const cartIds = new Set(cartItems.map((item: any) => item.product_id));
      const likedIds = new Set(wishlistItems.map((item: any) => item.product_id));
      setIsInCart(cartIds.has(productId)); setIsLiked(likedIds.has(productId));
      setSimilarProductsInCart(cartIds); setSimilarProductsLiked(likedIds);
      setUserReview(review);
      if (review) { setReviewRating(review.rating); setReviewText(review.comment || ''); }
    } catch (error) { console.error('Error checking user interactions:', error); }
  };

  const handleAddToCart = async () => {
    if (!user) {
      openAuthModal({
        context: "shop",
        onSuccess: () => {
          if (product) setCollectionItem({ product, type: 'cart', quantity });
        },
      });
      return;
    }
    if (!product) return;

    setCollectionItem({ product, type: 'cart', quantity });
  };

  const handleBuyNow = async () => {
    if (!user) {
      openAuthModal({
        context: "shop",
        onSuccess: () => {
          if (!product) return;
          if (isInCart) setShowProductCart(true);
          else {
            setCheckoutAfterNaming(true);
            setCollectionItem({ product, type: 'cart', quantity });
          }
        },
      });
      return;
    }
    if (!product) return;
    if (isInCart) setShowProductCart(true);
    else {
      setCheckoutAfterNaming(true);
      setCollectionItem({ product, type: 'cart', quantity });
    }
  };

  const handleToggleLike = async () => {
    if (!user) {
      openAuthModal({
        context: "shop",
        onSuccess: () => {
          if (product) setCollectionItem({ product, type: 'wishlist', quantity: 1 });
        },
      });
      return;
    }
    if (!product) return;

    try {
      if (isLiked) {
        await OrderService.removeFromWishlist(user.id, product.id);
        setIsLiked(false);
        toast({ title: "Removed from wishlist" });
      } else {
        setCollectionItem({ product: product, type: 'wishlist', quantity: 1 });
        return;
      }
      try { playLike(); } catch {}
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update wishlist",
        variant: "destructive"
      });
    }
  };

  const handleSimilarProductLike = async (similarProduct: Product) => {
    if (!user) {
      openAuthModal({
        context: "shop",
        onSuccess: () => {
          setCollectionItem({ product: similarProduct, type: 'wishlist', quantity: 1 });
        },
      });
      return;
    }

    try {
      const isLiked = similarProductsLiked.has(similarProduct.id);
      if (isLiked) {
        await OrderService.removeFromWishlist(user.id, similarProduct.id);
        setSimilarProductsLiked(prev => {
          const newSet = new Set(prev);
          newSet.delete(similarProduct.id);
          return newSet;
        });
        toast({ title: "Removed from wishlist" });
      } else {
        setCollectionItem({ product: similarProduct, type: 'wishlist', quantity: 1 });
        return;
      }
      try { playLike(); } catch {}
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update wishlist",
        variant: "destructive"
      });
    }
  };

  const handleSimilarProductAddToCart = async (similarProduct: Product) => {
    if (!user) {
      openAuthModal({
        context: "shop",
        onSuccess: () => {
          setCollectionItem({ product: similarProduct, type: 'cart', quantity: 1 });
        },
      });
      return;
    }

    setCollectionItem({ product: similarProduct, type: 'cart', quantity: 1 });
  };

  const handleSubmitReview = async () => {
    if (!user || !product) return;

    try {
      if (userReview) {
        await ProductService.updateProductReview(userReview.id, {
          rating: reviewRating,
          comment: reviewText
        });
        toast({ title: "Review updated successfully" });
      } else {
        await ProductService.createProductReview({
          product_id: product.id,
          customer_id: user.id,
          rating: reviewRating,
          comment: reviewText
        });
        toast({ title: "Review submitted successfully" });
      }
      try { playSubmitReview(); } catch {}

      setShowReviewDialog(false);
      setReviewText("");
      setReviewRating(5);
      // Refresh product details to update rating and review count
      await loadProductDetails(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to submit review",
        variant: "destructive"
      });
    }
  };

  const nextImage = () => {
    setCurrentImageIndex((prev) => 
      prev === productImages.length - 1 ? 0 : prev + 1
    );
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => 
      prev === 0 ? productImages.length - 1 : prev - 1
    );
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      currencyDisplay: 'symbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price).replace('KSh', 'Ksh');
  };

  const handleReviewDialogChange = (open: boolean) => {
    setShowReviewDialog(open);
    if (!open) {
      // Reset form when dialog is closed
      setReviewText("");
      setReviewRating(5);
    } else if (userReview) {
      // Pre-populate with existing review
      setReviewRating(userReview.rating);
      setReviewText(userReview.comment || '');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading product...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Product not found</h2>
          <Button onClick={() => navigate('/shop')}>Back to Shop</Button>
        </div>
      </div>
    );
  }

  const fulfilledByName =
    vendorInfo?.brand_name ||
    vendorInfo?.company ||
    (vendorInfo
      ? `${vendorInfo.first_name || ""} ${vendorInfo.last_name || ""}`.trim() || "Verified MyPlug Seller"
      : "Verified MyPlug Seller");

  const avgRating =
    productReviews.length > 0
      ? (
          productReviews.reduce((sum, review) => sum + review.rating, 0) /
          productReviews.length
        ).toFixed(1)
      : null;

  const inStock = (product.stock_quantity || 0) > 0;
  const discountPercent =
    product.original_price && product.original_price > product.price
      ? Math.round(
          ((product.original_price - product.price) / product.original_price) * 100
        )
      : 0;

  const scrollToDetails = (tab: "details" | "reviews" = "details") => {
    setActiveTab(tab);
    detailsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] pb-24 lg:pb-12">
      {/* Sticky Top Header with Breadcrumb */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/shop')}
              className="flex items-center gap-1.5 text-slate-700 hover:text-orange-600 px-2 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="font-medium">Shop</span>
            </Button>

            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 truncate">
              <span>/</span>
              {product.category && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`/shop?category=${encodeURIComponent(product.category)}`)}
                    className="hover:text-orange-600 transition-colors truncate"
                  >
                    {product.category}
                  </button>
                  <span>/</span>
                </>
              )}
              {product.subcategory && (
                <>
                  <span className="truncate">{product.subcategory}</span>
                  <span>/</span>
                </>
              )}
              <span className="text-slate-700 font-medium truncate max-w-[260px]">
                {product.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="icon"
              onClick={handleToggleLike}
              aria-label={isLiked ? "Remove from wishlist" : "Save to wishlist"}
              className={`h-9 w-9 rounded-full ${
                isLiked ? "text-red-500 border-red-200 bg-red-50 hover:bg-red-100" : "border-slate-200"
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowProductCart(true)}
              aria-label="Open cart"
              className="h-9 w-9 rounded-full border-slate-200"
            >
              <ShoppingCart className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Product Section */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Vertical Thumbnail Rail + Hover-to-Zoom Main Photo */}
          <div className="lg:col-span-6 xl:col-span-6 lg:sticky lg:top-20">
            <ProductImageGallery
              product={product}
              images={productImages}
              currentIndex={currentImageIndex}
              onSelectIndex={setCurrentImageIndex}
              onPrev={prevImage}
              onNext={nextImage}
              onOpenLightbox={() => setShowImageModal(true)}
            />
          </div>

          {/* Right Column: Clean Above-the-Fold Buy Box */}
          <div className="lg:col-span-6 xl:col-span-6 space-y-5">
            {/* Title, Share, Rating & Badges */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {product.category && (
                      <Badge variant="secondary" className="bg-orange-50 text-orange-700 border-orange-200/70 font-medium">
                        {product.category}
                      </Badge>
                    )}
                    {product.subcategory && (
                      <Badge variant="outline" className="text-slate-600 border-slate-200 font-normal">
                        {product.subcategory}
                      </Badge>
                    )}
                    <ProductConditionBadge product={product} size="sm" />
                  </div>

                  <h1 className="text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-snug">
                    {product.name}
                  </h1>
                </div>

                <div className="shrink-0">
                  <EnhancedShareButton
                    contentType="product"
                    contentId={product.id}
                    contentTitle={product.name}
                    contentImage={product.main_image}
                    contentData={product}
                    variant="outline"
                    size="sm"
                  />
                </div>
              </div>

              {/* Rating & Stock Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                {avgRating ? (
                  <button
                    type="button"
                    onClick={() => scrollToDetails("reviews")}
                    className="inline-flex items-center gap-1.5 text-slate-700 hover:text-orange-600 transition-colors cursor-pointer"
                  >
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="font-bold">{avgRating}</span>
                    <span className="text-slate-500">({productReviews.length} {productReviews.length === 1 ? "review" : "reviews"})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleReviewDialogChange(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-orange-600 transition-colors cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    Be the first to review
                  </button>
                )}

                <span className="text-slate-300" aria-hidden="true">·</span>

                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${inStock ? "text-emerald-700" : "text-red-600"}`}>
                  <span className={`w-2 h-2 rounded-full ${inStock ? "bg-emerald-500" : "bg-red-500"}`} />
                  {inStock ? `In stock (${product.stock_quantity} available)` : "Out of stock"}
                </span>

                {product.brand && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-xs text-slate-500">
                      Brand: <span className="font-semibold text-slate-700">{product.brand}</span>
                    </span>
                  </>
                )}
              </div>

              {/* Price Block — Immediately Visible Above the Fold */}
              <div className="pt-2 pb-1 border-t border-slate-100">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    {formatPrice(product.price)}
                  </span>
                  {discountPercent > 0 && product.original_price && (
                    <>
                      <span className="text-base text-slate-400 line-through">
                        {formatPrice(product.original_price)}
                      </span>
                      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 font-bold text-xs">
                        Save {discountPercent}%
                      </Badge>
                    </>
                  )}
                </div>
              </div>

              {/* Options / Variants: Size, Color, Style */}
              {(availableSizes.length > 0 || colorAttribute || styleAttribute) && (
                <div className="space-y-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  {availableSizes.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Size
                        </span>
                        {selectedSize && (
                          <span className="text-xs font-semibold text-orange-600">
                            {selectedSize}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {availableSizes.map((sz: string) => {
                          const isSelected = selectedSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setSelectedSize(sz)}
                              className={`min-w-[44px] px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(colorAttribute || styleAttribute) && (
                    <div className="flex flex-wrap gap-4">
                      {colorAttribute && (
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                            Color
                          </span>
                          <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800">
                            {colorAttribute}
                          </span>
                        </div>
                      )}
                      {styleAttribute && (
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                            Style
                          </span>
                          <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800">
                            {styleAttribute}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Quantity & Checkout Action Buttons */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  {/* Quantity Stepper */}
                  <div className="flex items-center justify-between sm:justify-center border border-slate-200 rounded-xl bg-slate-50 overflow-hidden h-12 px-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 rounded-lg hover:bg-white text-slate-800 font-bold transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-3 text-sm font-bold min-w-[36px] text-center text-slate-900">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity || 99, q + 1))}
                      disabled={quantity >= (product.stock_quantity || 99)}
                      aria-label="Increase quantity"
                      className="w-9 h-9 rounded-lg hover:bg-white text-slate-800 font-bold transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Cart */}
                  <Button
                    onClick={handleAddToCart}
                    disabled={isInCart || !inStock || isVendorOffline}
                    className={`flex-1 h-12 font-bold text-sm rounded-xl transition-all ${
                      isInCart
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-[#F26B00] hover:bg-[#D95F00] text-white shadow-sm"
                    }`}
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {isInCart ? "In Cart ✓" : "Add to Cart"}
                  </Button>

                  {/* Buy Now */}
                  <Button
                    onClick={handleBuyNow}
                    disabled={!inStock || isVendorOffline}
                    className="flex-1 h-12 font-bold text-sm rounded-xl bg-slate-900 hover:bg-black text-white shadow-sm transition-all"
                  >
                    <Zap className="w-4 h-4 mr-1.5 text-amber-400 fill-amber-400" />
                    Buy Now
                  </Button>
                </div>

                {/* Compact Trust Micro-Strip */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] sm:text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">M-Pesa &amp; Card</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span className="truncate">Fast Delivery</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">Verified Seller</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Delivery Estimate */}
            <ProductDeliveryEstimate
              key={product.id + ":" + (user?.id || "guest")}
              vendorId={product.vendor_id}
              userId={user?.id}
            />

            {/* Order Fulfilled By (replaces "Supplier Information") */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar className="h-11 w-11 rounded-xl border border-slate-200 bg-slate-50 shrink-0">
                    <AvatarImage
                      src={vendorInfo?.logo_url || undefined}
                      alt={fulfilledByName}
                      className="object-contain p-1"
                    />
                    <AvatarFallback className="rounded-xl text-xs font-bold bg-orange-50 text-orange-700">
                      {fulfilledByName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Order fulfilled by
                    </p>
                    <p className="truncate text-sm sm:text-[15px] font-bold text-slate-900">
                      {fulfilledByName}
                    </p>
                    {vendorInfo?.county && (
                      <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        {vendorInfo.county}
                      </p>
                    )}
                  </div>
                </div>

                <Badge variant="outline" className="shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                  Verified
                </Badge>
              </div>
            </div>

            {/* Short Product Summary (Full description lives cleanly in the Details tab below) */}
            {product.description && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  About this item
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                  {product.description}
                </p>
                {product.description.length > 160 && (
                  <button
                    type="button"
                    onClick={() => scrollToDetails("details")}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
                  >
                    Read full details ↓
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Lower Section: Product Details & Customer Reviews Tabs */}
        <div ref={detailsSectionRef} className="mt-10 scroll-mt-20">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "details" | "reviews")}
            className="w-full"
          >
            <TabsList className="grid w-full max-w-md grid-cols-2 bg-white border border-slate-200 p-1 rounded-xl h-auto">
              <TabsTrigger
                value="details"
                className="rounded-lg py-2 text-sm font-semibold data-[state=active]:bg-slate-900 data-[state=active]:text-white"
              >
                Product Details
              </TabsTrigger>
              <TabsTrigger
                value="reviews"
                className="rounded-lg py-2 text-sm font-semibold data-[state=active]:bg-slate-900 data-[state=active]:text-white"
              >
                Reviews ({productReviews.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="mt-5 space-y-5">
              <Card className="rounded-2xl border-slate-200/80 shadow-xs">
                <CardContent className="p-6 sm:p-8 space-y-6">
                  {product.description && (
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-slate-900">Description</h3>
                      <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line">
                        {product.description}
                      </p>
                    </div>
                  )}

                  <div className="pt-5 border-t border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 mb-4">Specifications</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 text-sm">
                      <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-500">SKU</span>
                        <span className="font-medium text-slate-900">{product.sku || "N/A"}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-500">Category</span>
                        <span className="font-medium text-slate-900">{product.category}</span>
                      </div>
                      {product.subcategory && (
                        <div className="flex justify-between py-2 border-b border-slate-100">
                          <span className="text-slate-500">Subcategory</span>
                          <span className="font-medium text-slate-900">{product.subcategory}</span>
                        </div>
                      )}
                      {product.brand && (
                        <div className="flex justify-between py-2 border-b border-slate-100">
                          <span className="text-slate-500">Brand</span>
                          <span className="font-medium text-slate-900">{product.brand}</span>
                        </div>
                      )}
                      <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-500">Stock</span>
                        <span className="font-medium text-slate-900">{product.stock_quantity || 0} units</span>
                      </div>
                      {product.category === "Electronics" && (
                        <>
                          <div className="flex justify-between py-2 border-b border-slate-100">
                            <span className="text-slate-500">Condition</span>
                            <ProductConditionBadge product={product} size="xs" />
                          </div>
                          {product.ram && (
                            <div className="flex justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-500">RAM</span>
                              <span className="font-medium text-slate-900">{product.ram}</span>
                            </div>
                          )}
                          {product.storage && (
                            <div className="flex justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-500">Storage</span>
                              <span className="font-medium text-slate-900">{product.storage}</span>
                            </div>
                          )}
                          {product.processor && (
                            <div className="flex justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-500">Processor</span>
                              <span className="font-medium text-slate-900">{product.processor}</span>
                            </div>
                          )}
                          {product.display_size && (
                            <div className="flex justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-500">Display</span>
                              <span className="font-medium text-slate-900">{product.display_size}</span>
                            </div>
                          )}
                        </>
                      )}
                      {productAttributes.map((attr) => (
                        <div key={attr.id} className="flex justify-between py-2 border-b border-slate-100">
                          <span className="text-slate-500">{attr.attribute_name}</span>
                          <span className="font-medium text-slate-900">{attr.attribute_value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="reviews" className="mt-5 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Customer Reviews</h3>
                <Button
                  variant="outline"
                  onClick={() => handleReviewDialogChange(true)}
                  className="rounded-xl"
                >
                  Write a Review
                </Button>
              </div>

              {productReviews.length > 0 ? (
                <div className="space-y-4">
                  {(showAllReviews ? productReviews : productReviews.slice(0, 5)).map((review) => (
                    <Card key={review.id} className="rounded-2xl border-slate-200/80 shadow-xs">
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback>
                                {review.user?.first_name?.charAt(0) || review.user?.last_name?.charAt(0) || "U"}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-semibold text-sm text-slate-900">
                                {review.user?.first_name && review.user?.last_name
                                  ? `${review.user.first_name} ${review.user.last_name}`
                                  : review.user?.first_name || review.user?.last_name || "Anonymous"}
                              </p>
                              <div className="flex items-center gap-1">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3 h-3 ${
                                      i < review.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400">
                            {new Date(review.created_at!).toLocaleDateString()}
                          </span>
                        </div>
                        {review.comment && (
                          <p className="text-sm text-slate-700 mt-2 leading-relaxed">{review.comment}</p>
                        )}

                        {review.vendor_reply && (
                          <div className="mt-3 ml-2 sm:ml-6 p-3 rounded-xl bg-orange-50/70 border border-orange-200/80 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-[10px] font-bold">
                                  <Store className="w-3 h-3" />
                                </div>
                                <span className="text-xs font-bold text-slate-900">
                                  {fulfilledByName}
                                </span>
                                <span className="bg-orange-100 text-orange-800 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-orange-200">
                                  Seller
                                </span>
                              </div>
                              {review.vendor_reply.created_at && (
                                <span className="text-[10px] text-slate-400">
                                  {new Date(review.vendor_reply.created_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-7">
                              {review.vendor_reply.body}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                  {productReviews.length > 5 && (
                    <div className="text-center py-2">
                      <Button
                        variant="outline"
                        onClick={() => setShowAllReviews(!showAllReviews)}
                        className="rounded-xl"
                      >
                        {showAllReviews ? "Show Less" : `View All Reviews (${productReviews.length})`}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/80 text-center py-10 px-4 text-slate-500">
                  <MessageCircle className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                  <p className="font-medium text-slate-700">No reviews yet</p>
                  <p className="text-xs text-slate-500 mt-1">Be the first to share your experience with this product.</p>
                </div>
              )}

              <VendorStoreReviews vendorId={product?.vendor_id} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Mobile Sticky Bottom Checkout Bar */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 leading-none">
                Total
              </p>
              <p className="text-base font-extrabold text-slate-900 leading-tight">
                {formatPrice(product.price * quantity)}
              </p>
            </div>
            <Button
              onClick={handleAddToCart}
              disabled={isInCart || !inStock || isVendorOffline}
              className={`flex-1 h-11 font-bold text-xs sm:text-sm rounded-xl ${
                isInCart
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-[#F26B00] hover:bg-[#D95F00] text-white"
              }`}
            >
              <ShoppingCart className="w-4 h-4 mr-1.5" />
              {isInCart ? "In Cart ✓" : "Add to Cart"}
            </Button>
            <Button
              onClick={handleBuyNow}
              disabled={!inStock || isVendorOffline}
              className="flex-1 h-11 font-bold text-xs sm:text-sm rounded-xl bg-slate-900 hover:bg-black text-white"
            >
              <Zap className="w-4 h-4 mr-1 text-amber-400 fill-amber-400" />
              Buy Now
            </Button>
          </div>
        </div>

        {/* Similar Products Section */}
        {similarProducts.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Similar Products</h2>
            </div>
            <div className="relative group">
              {/* Left Scroll Button */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white shadow-lg"
                onClick={() => scrollSimilarProducts('left')}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                <ChevronLeft className="w-6 h-6" />
              </Button>
              
              {/* Right Scroll Button */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white shadow-lg"
                onClick={() => scrollSimilarProducts('right')}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                <ChevronRight className="w-6 h-6" />
              </Button>

              <div 
                ref={similarProductsScrollRef}
                className="overflow-x-auto scrollbar-hide"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                <div className="flex gap-4 pb-4" style={{ display: 'flex', gap: '1rem' }}>
                  {similarProducts.map((similarProduct) => (
                    <Card key={similarProduct.id} className="w-64 flex-shrink-0">
                      <div className="relative">
                        <div className="aspect-square bg-gray-100 rounded-t-lg overflow-hidden">
                          <ProductImageFallback
                            product={similarProduct}
                            className="w-full h-full object-cover cursor-pointer"
                            alt={similarProduct.name}
                            onClick={() => { analytics.trackProductClick(similarProduct.id); navigate(getProductPath(similarProduct)); }}
                          />
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute top-2 right-2 bg-white/80 hover:bg-white"
                          onClick={() => handleSimilarProductLike(similarProduct)}
                        >
                          <Heart 
                            className={`w-4 h-4 ${similarProductsLiked.has(similarProduct.id) ? "fill-current text-red-500" : ""}`} 
                          />
                        </Button>
                      </div>
                      <CardContent className="p-4 space-y-3">
                        <h3 
                          className="font-semibold text-sm cursor-pointer hover:text-blue-600 line-clamp-2"
                          onClick={() => { analytics.trackProductClick(similarProduct.id); navigate(getProductPath(similarProduct)); }}
                        >
                          {similarProduct.name}
                        </h3>
                        <div className="flex items-center justify-between">
                          <span className="text-lg font-bold text-gray-900">
                            {formatPrice(similarProduct.price)}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant={similarProductsInCart.has(similarProduct.id) ? "outline" : "default"}
                            className="flex-1"
                            disabled={similarProductsInCart.has(similarProduct.id)}
                            onClick={() => handleSimilarProductAddToCart(similarProduct)}
                          >
                            <ShoppingCart className="w-4 h-4 mr-1" />
                            {similarProductsInCart.has(similarProduct.id) ? "In Cart" : "Add"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { analytics.trackProductClick(similarProduct.id); navigate(getProductPath(similarProduct)); }}
                          >
                            View
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Image Modal */}
      <Dialog open={showImageModal} onOpenChange={setShowImageModal}>
        <DialogContent className="max-w-4xl">
          <div className="relative">
            <img
              src={productImages[currentImageIndex]?.image_url || product.main_image}
              alt={productImages[currentImageIndex]?.image_description || product.name}
              className="w-full h-auto max-h-[80vh] object-contain"
            />
            
            {productImages.length > 1 && (
              <>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute left-2 top-1/2 transform -translate-y-1/2"
                  onClick={prevImage}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2"
                  onClick={nextImage}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>
          {productImages[currentImageIndex]?.image_description && (
            <p className="text-center text-sm text-gray-600 mt-2">
              {productImages[currentImageIndex].image_description}
            </p>
          )}
        </DialogContent>
      </Dialog>

             {/* Review Dialog */}
       <Dialog open={showReviewDialog} onOpenChange={handleReviewDialogChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {userReview ? "Edit Your Review" : "Write a Review"}
            </DialogTitle>
            <DialogDescription>
              Share your experience with this product.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Rating</Label>
              <div className="flex gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Button
                    key={star}
                    variant="ghost"
                    size="icon"
                    onClick={() => setReviewRating(star)}
                    className="p-0 h-8 w-8"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= reviewRating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
                      }`}
                    />
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="review">Review (Optional)</Label>
              <Textarea
                id="review"
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share your thoughts about this product..."
                rows={4}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
                         <Button variant="outline" onClick={() => handleReviewDialogChange(false)}>
               Cancel
             </Button>
            <Button onClick={handleSubmitReview}>
              {userReview ? "Update Review" : "Submit Review"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {collectionItem && user && (
        <NameCollectionDialog key={`${collectionItem.type}-${collectionItem.product.id}`} userId={user.id}
          product={collectionItem.product} type={collectionItem.type} quantity={collectionItem.quantity}
          onClose={() => { setCollectionItem(null); setCheckoutAfterNaming(false); }}
          onSaved={() => {
            if (collectionItem.type === 'cart') {
              if (checkoutAfterNaming) setShowProductCart(true);
              if (collectionItem.product.id === product?.id) setIsInCart(true);
              setSimilarProductsInCart(previous => new Set(previous).add(collectionItem.product.id));
              try { playAddToCart(); } catch {}
            } else {
              if (collectionItem.product.id === product?.id) setIsLiked(true);
              setSimilarProductsLiked(previous => new Set(previous).add(collectionItem.product.id));
              try { playLike(); } catch {}
            }
          }} />
      )}

      <CartModal isOpen={showProductCart} onClose={() => setShowProductCart(false)} user={user} />


    </div>
  );
};

export default ProductDetail;
