// @ts-nocheck
import CartModal from "@/components/CartModal";
import NameCollectionDialog from "@/components/shop/NameCollectionDialog";
import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
import { DeliveryCostService, DeliveryCostCalculation } from "@/services/deliveryCostService";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import ProductImageFallback from "@/components/ProductImageFallback";
import { useUISound } from "@/contexts/SoundContext";
import EnhancedShareButton from "@/components/sharing/EnhancedShareButton";
import { usePageMeta } from "@/hooks/usePageMeta";
import { SocialShareService } from "@/services/socialShareService";
import LocationSelect from "@/components/auth/LocationSelect";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { generateProductSchema, generateBreadcrumbSchema } from "@/utils/seo/schemaMarkup";

const ProductDetail = () => {
  const [showProductCart, setShowProductCart] = useState(false);
  const [checkoutAfterNaming, setCheckoutAfterNaming] = useState(false);
  const [collectionItem, setCollectionItem] = useState<{ product: any; type: "cart" | "wishlist"; quantity: number } | null>(null);
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const playSubmitReview = useUISound("submit_review");
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  
  const [product, setProduct] = useState<Product | null>(null);
  const [productImages, setProductImages] = useState<ProductImage[]>([]);
  const [productAttributes, setProductAttributes] = useState<ProductAttribute[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [vendorInfo, setVendorInfo] = useState<{ first_name?: string; last_name?: string; company?: string; brand_name?: string; logo_url?: string; county?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [deliveryCost, setDeliveryCost] = useState<DeliveryCostCalculation | null>(null);
  const [customerLocation, setCustomerLocation] = useState<{county: string, constituency?: string, ward?: string} | null>(null);
  const [deliveryCostLoading, setDeliveryCostLoading] = useState(false);
  const [showLocationEdit, setShowLocationEdit] = useState(false);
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

  // Generate share metadata for this product
  const shareMetadata = product ? SocialShareService.generateProductMetadata(product, window.location.href) : undefined;
  
  // Update page meta tags
  usePageMeta(shareMetadata);

  // SEO for product page
  useSEO(product ? {
    title: PAGE_SEO.product(product.name, product.category || 'Product', product.price).title,
    description: PAGE_SEO.product(product.name, product.category || 'Product', product.price).description,
    keywords: PAGE_SEO.product(product.name, product.category || 'Product', product.price).keywords,
    image: product.main_image || undefined,
    url: `https://www.myplug.co.ke/product/${product.id}`,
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
  } : {});

  useEffect(() => {
    if (productId) {
      loadProductDetails();
      if (user) {
        checkUserInteractions();
      }
    }
  }, [productId, user]);

  useEffect(() => {
    if (product) {
      loadSimilarProducts();
    }
  }, [product]);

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

  // Check for rejected vendors on page load
  useEffect(() => {
    const checkUserStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', user.id)
            .single();
          
          if (profile?.user_type === 'vendor' && profile.status === 'rejected') {
            navigate('/vendor-rejection');
          }
        }
      } catch (error) {
        console.error('Error checking user status:', error);
      }
    };

    checkUserStatus();
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchCustomerLocation();
    }
  }, [user]);

  useEffect(() => {
    if (product && customerLocation) {
      calculateDeliveryCost();
    }
  }, [product, customerLocation]);

  const fetchCustomerLocation = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('county, constituency, ward')
        .eq('id', user?.id)
        .single();

      if (profile) {
        setCustomerLocation({
          county: profile.county || '',
          constituency: profile.constituency || undefined,
          ward: profile.ward || undefined
        });
      }
    } catch (error) {
      console.error('Error fetching customer location:', error);
    }
  };

  const calculateDeliveryCost = async () => {
    if (!product || !customerLocation) return;

    setDeliveryCostLoading(true);
    try {
      const cost = await DeliveryCostService.calculateProductDeliveryCost(
        product.id,
        customerLocation
      );
      setDeliveryCost(cost);
    } catch (error) {
      console.error('Error calculating delivery cost:', error);
    } finally {
      setDeliveryCostLoading(false);
    }
  };

  const loadProductDetails = async () => {
    setLoading(true);
    try {
      const productResult = await ProductService.getProduct(productId!);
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

      setProduct(pData);

            // Debug: log product fetch result to help diagnose missing vendor info
            try { console.debug('ProductService.getProduct result:', productResult.data); } catch (e) {}

            const imagesResult = await ProductService.getProductImages(productId!);
       setProductImages(imagesResult as unknown as ProductImage[]);

       const attributesResult = await ProductService.getProductAttributes(productId!);
       setProductAttributes(attributesResult as unknown as ProductAttribute[]);

       const reviewsResult = await ProductService.getProductReviews(productId!);
       setProductReviews(reviewsResult as unknown as ProductReview[]);

       // Get vendor information from the product data
       if (productResult.data.vendor) {
         setVendorInfo(productResult.data.vendor);
        try { console.debug('Vendor info set from product relation:', productResult.data.vendor); } catch (e) {}
       } else if (productResult.data.vendor_id) {
         const { data: vendorProfile, error: vendorError } = await supabase
           .from('profiles')
           .select('first_name, last_name, company, brand_name, logo_url, county')
           .eq('id', productResult.data.vendor_id)
           .single();

         if (vendorProfile && !vendorError) {
           setVendorInfo(vendorProfile as any);
          try { console.debug('Vendor info fetched from profiles fallback:', vendorProfile); } catch (e) {}
         }
       }
      // If vendor still not set, log that for debugging
      try { if (!productResult.data.vendor && !productResult.data.vendor_id) console.warn('No vendor relation found on product', productResult.data.id); } catch (e) {}

      if (imagesResult.length === 0 && productResult.data.main_image) {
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
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load product details",
        variant: "destructive"
      });
      navigate('/shop');
    } finally {
      setLoading(false);
    }
  };

  const checkUserInteractions = async () => {
    if (!user || !productId) return;
    try {
      const cartItems = await OrderService.getCartItems(user.id);
      setIsInCart(cartItems.some((item: any) => item.product_id === productId));

      const wishlistItems = await OrderService.getWishlistItems(user.id);
      setIsLiked(wishlistItems.some((item: any) => item.product_id === productId));

      const userReviewResult = await ProductService.getUserReview(productId, user.id);
      setUserReview(userReviewResult);
      
      // Pre-populate review dialog if user has already reviewed
      if (userReviewResult) {
        setReviewRating(userReviewResult.rating);
        setReviewText(userReviewResult.comment || '');
      }
    } catch (error) {
      console.error("Error checking user interactions:", error);
    }
  };

  const loadSimilarProducts = async () => {
    if (!productId) return;
    try {
      const products = await ProductService.getSimilarProducts(productId);
      setSimilarProducts(products as any);
      
      if (user) {
        checkSimilarProductsInteractions(products as any);
      }
    } catch (error) {
      console.error("Error loading similar products:", error);
    }
  };

  const checkSimilarProductsInteractions = async (products: Product[]) => {
    if (!user) return;
    try {
      const cartItems = await OrderService.getCartItems(user.id);
      const wishlistItems = await OrderService.getWishlistItems(user.id);
      
      const cartProductIds = new Set(cartItems.map((item: any) => item.product_id));
      const wishlistProductIds = new Set(wishlistItems.map((item: any) => item.product_id));
      
      setSimilarProductsInCart(cartProductIds);
      setSimilarProductsLiked(wishlistProductIds);
    } catch (error) {
      console.error("Error checking similar products interactions:", error);
    }
  };

  const handleAddToCart = async () => {
    if (!user) {
      toast({
        title: "Please sign in",
        description: "You need to sign in to add items to cart",
        variant: "destructive"
      });
      return;
    }
    if (!product) return;

    setCollectionItem({ product, type: 'cart', quantity });
  };

  const handleBuyNow = async () => {
    if (!user) {
      toast({
        title: "Please sign in",
        description: "You need to sign in to proceed to checkout",
        variant: "destructive"
      });
      navigate('/auth');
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
      toast({
        title: "Please sign in",
        description: "You need to sign in to like products",
        variant: "destructive"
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
      toast({
        title: "Please sign in",
        description: "You need to sign in to like products",
        variant: "destructive"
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
      toast({
        title: "Please sign in",
        description: "You need to sign in to add items to cart",
        variant: "destructive"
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
      await loadProductDetails();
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => navigate('/shop')}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Shop
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handleToggleLike}
                className={isLiked ? "text-red-500 border-red-500" : ""}
              >
                <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => navigate('/cart')}
              >
                <ShoppingCart className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Product Images */}
          <div className="space-y-4">
            <div className="relative aspect-square bg-white rounded-lg overflow-hidden shadow-lg">
              <ProductImageFallback
                product={{
                  ...product,
                  product_images: productImages,
                  main_image: productImages[currentImageIndex]?.image_url || product.main_image
                }}
                className="w-full h-full object-cover cursor-pointer"
                alt={productImages[currentImageIndex]?.image_description || product.name}
                onClick={() => setShowImageModal(true)}
              />
              
              {productImages.length > 1 && (
                <>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                    onClick={prevImage}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                    onClick={nextImage}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </>
              )}
            </div>

            {productImages.length > 1 && (
              <div className="grid grid-cols-5 gap-2">
                {productImages.map((image, index) => (
                  <div
                    key={image.id}
                    className={`aspect-square bg-white rounded-lg overflow-hidden cursor-pointer border-2 ${
                      index === currentImageIndex ? 'border-blue-500' : 'border-gray-200'
                    }`}
                    onClick={() => setCurrentImageIndex(index)}
                  >
                    <ProductImageFallback
                      product={{
                        main_image: image.image_url,
                        name: image.image_description || `Image ${index + 1}`
                      }}
                      className="w-full h-full object-cover"
                      alt={image.image_description || `Image ${index + 1}`}
                    />
                  </div>
                ))}
              </div>
            )}

            {productImages[currentImageIndex]?.image_description && (
              <div className="text-center text-sm text-gray-600">
                {productImages[currentImageIndex].image_description}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h1 className="text-3xl font-bold text-gray-900">{product.name}</h1>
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
                             <div className="flex items-center gap-4 mb-4">
                 <div className="flex items-center">
                   <Star className="w-5 h-5 fill-yellow-400 text-yellow-400 mr-1" />
                   <span className="font-semibold">
                     {productReviews.length > 0 
                       ? (productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length).toFixed(1)
                       : '0.0'
                     }
                   </span>
                   <span className="text-gray-600 ml-1">({productReviews.length} reviews)</span>
                 </div>
                <Badge variant="secondary">{product.category}</Badge>
                {product.subcategory && (
                  <Badge variant="outline">{product.subcategory}</Badge>
                )}
              </div>
              <p className="text-gray-600">{product.description}</p>
            </div>

            {/* Price */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold text-gray-900">
                  {formatPrice(product.price)}
                </span>
                {product.original_price && product.original_price > product.price && (
                  <span className="text-lg text-gray-500 line-through">
                    {formatPrice(product.original_price)}
                  </span>
                )}
              </div>
              {product.original_price && product.original_price > product.price && (
                <Badge className="bg-green-500 text-white">
                  {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% OFF
                </Badge>
              )}
            </div>

            {/* Delivery Cost */}
            {deliveryCost && (
              <div className="space-y-2 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900 dark:text-white">
                    Delivery: {DeliveryCostService.formatDeliveryCost(deliveryCost)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLocationEdit(true)}
                  >
                    Edit Location
                  </Button>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  It costs {DeliveryCostService.formatDeliveryCost(deliveryCost)} to deliver to your location ({customerLocation?.county}
                  {customerLocation?.constituency && `, ${customerLocation.constituency}`}
                  {customerLocation?.ward && `, ${customerLocation.ward}`})
                </p>
              </div>
            )}

            {deliveryCostLoading && (
              <div className="space-y-2 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold text-gray-900 dark:text-white">
                    Calculating delivery cost...
                  </span>
                </div>
              </div>
            )}

            {!deliveryCost && !deliveryCostLoading && customerLocation && (
              <div className="space-y-2 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-100 dark:border-yellow-800">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900 dark:text-white">
                    Delivery cost not available
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLocationEdit(true)}
                  >
                    Update Location
                  </Button>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Unable to calculate delivery cost for your location. Try updating your location.
                </p>
              </div>
            )}

            {!customerLocation && user && (
              <div className="space-y-2 p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-100 dark:border-orange-800">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900 dark:text-white">
                    Set your location
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLocationEdit(true)}
                  >
                    Add Location
                  </Button>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Add your location to see delivery costs
                </p>
              </div>
            )}

            {!user && (
              <div className="space-y-2 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Sign in to see delivery costs to your location
                </p>
              </div>
            )}

            {/* Product Attributes */}
            {productAttributes.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Product Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    {productAttributes.map((attr) => (
                      <div key={attr.id}>
                        <span className="text-sm font-medium text-gray-600">{attr.attribute_name}:</span>
                        <span className="ml-2 text-sm">{attr.attribute_value}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Electronics Specifications */}
            {product.category === 'Electronics' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Specifications</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    {product.ram && (
                      <div>
                        <span className="text-sm font-medium text-gray-600">RAM:</span>
                        <span className="ml-2 text-sm">{product.ram}</span>
                      </div>
                    )}
                    {product.storage && (
                      <div>
                        <span className="text-sm font-medium text-gray-600">Storage:</span>
                        <span className="ml-2 text-sm">{product.storage}</span>
                      </div>
                    )}
                    {product.processor && (
                      <div>
                        <span className="text-sm font-medium text-gray-600">Processor:</span>
                        <span className="ml-2 text-sm">{product.processor}</span>
                      </div>
                    )}
                    {product.display_size && (
                      <div>
                        <span className="text-sm font-medium text-gray-600">Display:</span>
                        <span className="ml-2 text-sm">{product.display_size}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Options / Variants: Size, Color, Style */}
            {(availableSizes.length > 0 || colorAttribute || styleAttribute) && (
              <div className="space-y-3.5 p-4 rounded-xl bg-muted/40 border border-border">
                {/* Size Selector */}
                {availableSizes.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Size:
                      </span>
                      {selectedSize && (
                        <span className="text-xs font-medium text-foreground">
                          Selected: <span className="font-bold text-primary">{selectedSize}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {availableSizes.map((sz: string) => {
                        const isSelected = selectedSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSelectedSize(sz)}
                            className={`min-w-[42px] px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-all ${
                              isSelected
                                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                : "bg-background text-foreground border-input hover:bg-accent hover:text-accent-foreground"
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Color Display */}
                {colorAttribute && (
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                      Color:
                    </span>
                    <div className="inline-flex items-center px-3 py-1 rounded-md bg-background border border-input text-xs font-medium text-foreground">
                      {colorAttribute}
                    </div>
                  </div>
                )}

                {/* Style Display */}
                {styleAttribute && (
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                      Style:
                    </span>
                    <div className="inline-flex items-center px-3 py-1 rounded-md bg-background border border-input text-xs font-medium text-foreground">
                      {styleAttribute}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Stock and Actions */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">
                  Stock: {product.stock_quantity || 0} available
                </span>
                {product.brand && (
                  <span className="text-sm text-gray-600">
                    Brand: {product.brand}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* Quantity Controls */}
                <div className="flex items-center border border-input rounded-md bg-background overflow-hidden h-10">
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="px-3 h-full hover:bg-muted text-foreground font-bold transition-colors disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-semibold min-w-[32px] text-center text-foreground">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.min((product.stock_quantity || 99), q + 1))}
                    disabled={quantity >= (product.stock_quantity || 99)}
                    className="px-3 h-full hover:bg-muted text-foreground font-bold transition-colors disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <Button
                  onClick={handleAddToCart}
                  disabled={isInCart || (product.stock_quantity || 0) === 0}
                  className={`flex-1 h-11 font-bold text-sm rounded-xl transition-all ${
                    isInCart
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-orange-500 hover:bg-orange-600 text-white shadow-md'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  {isInCart ? "In Cart ✓" : "Add to Cart"}
                </Button>

                <Button
                  onClick={handleBuyNow}
                  disabled={(product.stock_quantity || 0) === 0}
                  className="flex-1 h-11 font-bold text-sm rounded-xl bg-slate-900 hover:bg-black text-white shadow-md transition-all hover:scale-[1.01]"
                >
                  <Zap className="w-4 h-4 mr-1.5 text-amber-400 fill-amber-400" />
                  Buy Now
                </Button>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleReviewDialogChange(true)}
                  className="h-11 w-11 rounded-xl shrink-0 border-slate-200"
                  title="Write a review"
                >
                  <MessageCircle className="w-4 h-4 text-slate-600" />
                </Button>
              </div>

            </div>

                         {/* Supplier Information */}
             <Card>
               <CardHeader>
                 <CardTitle className="text-lg">Supplier Information</CardTitle>
               </CardHeader>
               <CardContent className="space-y-3">
                 <div className="flex items-center gap-3 rounded-lg border bg-gray-50 p-3">
                   <Avatar className="h-11 w-11 rounded-lg border bg-white">
                     <AvatarImage
                       src={vendorInfo?.logo_url || undefined}
                       alt={vendorInfo?.brand_name || vendorInfo?.company || 'Supplier logo'}
                       className="object-contain p-1"
                     />
                     <AvatarFallback className="rounded-lg text-sm font-semibold">
                       {(vendorInfo?.brand_name || vendorInfo?.company || 'MP').slice(0, 2).toUpperCase()}
                     </AvatarFallback>
                   </Avatar>
                   <div className="min-w-0">
                     <span className="text-xs font-medium uppercase tracking-wide text-gray-500">Supplier</span>
                     <p className="truncate text-sm font-semibold text-gray-900">
                       {vendorInfo?.brand_name 
                         ? vendorInfo.brand_name
                         : vendorInfo?.company 
                           ? vendorInfo.company
                           : vendorInfo 
                             ? `${vendorInfo.first_name || ''} ${vendorInfo.last_name || ''}`.trim() || 'Unknown Supplier'
                             : 'Unknown Supplier'
                       }
                     </p>
                   </div>
                 </div>
                 {/* {product.pickup_phone_number && (
                   <div>
                     <span className="text-sm font-medium text-gray-600">Phone:</span>
                     <p className="text-sm">{product.pickup_phone_number}</p>
                   </div>
                 )} */}
               </CardContent>
             </Card>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-12">
                     <Tabs defaultValue="reviews" className="w-full">
             <TabsList className="grid w-full grid-cols-2">
               <TabsTrigger value="reviews">Reviews ({productReviews.length})</TabsTrigger>
               <TabsTrigger value="details">Product Details</TabsTrigger>
             </TabsList>

            <TabsContent value="reviews" className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">Customer Reviews</h3>
                                 <Button
                   variant="outline"
                   onClick={() => handleReviewDialogChange(true)}
                 >
                   Write a Review
                 </Button>
              </div>

              {productReviews.length > 0 ? (
                <div className="space-y-4">
                  {(showAllReviews ? productReviews : productReviews.slice(0, 5)).map((review) => (
                    <Card key={review.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="w-8 h-8">
                                              <AvatarFallback>
                  {review.user?.first_name?.charAt(0) || review.user?.last_name?.charAt(0) || 'U'}
                </AvatarFallback>
                            </Avatar>
                            <div>
                                              <p className="font-medium text-sm">
                  {review.user?.first_name && review.user?.last_name 
                    ? `${review.user.first_name} ${review.user.last_name}` 
                    : review.user?.first_name || review.user?.last_name || 'Anonymous'}
                </p>
                              <div className="flex items-center gap-1">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3 h-3 ${
                                      i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(review.created_at!).toLocaleDateString()}
                          </span>
                        </div>
                        {review.comment && (
                          <p className="text-sm text-gray-700 mt-1 leading-relaxed">{review.comment}</p>
                        )}

                        {/* Store Owner Reply */}
                        {review.vendor_reply && (
                          <div className="mt-3 ml-2 sm:ml-6 p-3 rounded-xl bg-orange-50/70 border border-orange-200/80 space-y-1.5 animate-fade-in">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-[10px] font-bold shadow-sm">
                                  <Store className="w-3 h-3" />
                                </div>
                                <span className="text-xs font-bold text-slate-900">
                                  {vendorInfo?.brand_name || vendorInfo?.company || 'Store Response'}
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
                    <div className="text-center py-4">
                      <Button
                        variant="outline"
                        onClick={() => setShowAllReviews(!showAllReviews)}
                      >
                        {showAllReviews ? 'Show Less' : `View All Reviews (${productReviews.length})`}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <MessageCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>No reviews yet. Be the first to review this product!</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="details" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Product Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <span className="text-sm font-medium text-gray-600">SKU:</span>
                    <span className="ml-2 text-sm">{product.sku || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Category:</span>
                    <span className="ml-2 text-sm">{product.category}</span>
                  </div>
                  {product.subcategory && (
                    <div>
                      <span className="text-sm font-medium text-gray-600">Subcategory:</span>
                      <span className="ml-2 text-sm">{product.subcategory}</span>
                    </div>
                  )}
                  {product.brand && (
                    <div>
                      <span className="text-sm font-medium text-gray-600">Brand:</span>
                      <span className="ml-2 text-sm">{product.brand}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-sm font-medium text-gray-600">Stock:</span>
                    <span className="ml-2 text-sm">{product.stock_quantity || 0} units</span>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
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
                            onClick={() => navigate(`/product/${similarProduct.id}`)}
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
                          onClick={() => navigate(`/product/${similarProduct.id}`)}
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
                            onClick={() => navigate(`/product/${similarProduct.id}`)}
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

      {/* Location Edit Dialog */}
      <Dialog open={showLocationEdit} onOpenChange={setShowLocationEdit}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Delivery Location</DialogTitle>
            <DialogDescription>
              Update your delivery location to see accurate delivery costs
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <LocationSelect
              onLocationChange={async (county, constituency, ward) => {
                // Update customer profile with new location
                if (user) {
                  try {
                    await supabase
                      .from('profiles')
                      .update({
                        county,
                        constituency,
                        ward: ward || null
                      })
                      .eq('id', user.id);
                    
                    setCustomerLocation({ county, constituency, ward });
                    setShowLocationEdit(false);
                    toast({
                      title: "Location Updated",
                      description: "Your delivery location has been updated successfully"
                    });
                  } catch (error) {
                    console.error('Error updating location:', error);
                    toast({
                      title: "Error",
                      description: "Failed to update your location",
                      variant: "destructive"
                    });
                  }
                }
              }}
              initialLocation={{
                county: customerLocation?.county || '',
                constituency: customerLocation?.constituency || '',
                ward: customerLocation?.ward || ''
              }}
              required
            />
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowLocationEdit(false)}>
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductDetail;
