import { useCatalogRefresh } from "@/hooks/useCatalogRefresh";
import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import PinchZoomImage from "./PinchZoomImage";
import ProductImageViewer from "./ProductImageViewer";
import { useSwipeBack } from "@/hooks/useSwipeBack";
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
  ChevronRight
} from "lucide-react";
import { Product, ProductAttribute, ProductImage, ProductReview } from "@/types/product";
import { ProductConditionBadge } from "@/utils/productCondition";

// Extended interface for reviews with profiles data
interface ProductReviewWithProfiles extends ProductReview {
  profiles?: {
    first_name?: string;
    last_name?: string;
  };
  vendor_reply?: {
    body: string;
  } | null;
}
import { ProductService } from "@/services/productService";
import { OrderService } from "@/services/orderService";
import { useToast } from "@/hooks/use-toast";
import ProductImageLoader from "./ProductImage";
import ProductImageFallback from "./ProductImageFallback";
import ShareButton from "./ShareButton";
import LabelSelectionDialog from "./LabelSelectionDialog";
import { LabelService } from "@/services/labelService";
import { soundService } from "@/services/soundService";

const ProductDetail = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, userProfile } = useAuth();
  const isVendor = (user as any)?.user_type === 'vendor' || (user as any)?.userType === 'vendor' || userProfile?.user_type === 'vendor';

  
  const [product, setProduct] = useState<Product | null>(null);

  const [productImages, setProductImages] = useState<ProductImage[]>([]);
  const [productAttributes, setProductAttributes] = useState<ProductAttribute[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReviewWithProfiles[]>([]);
  const [vendorInfo, setVendorInfo] = useState<{ first_name?: string; last_name?: string; company?: string; brand_name?: string; logo_url?: string; county?: string; is_temp_offline?: boolean } | null>(null);
  const isVendorOffline = Boolean(
    (product as any)?.temp_offline_hidden ||
    (product as any)?.is_temp_offline ||
    (vendorInfo as any)?.is_temp_offline
  );
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showImageModal, setShowImageModal] = useState(false);
  useSwipeBack({ enabled: !showImageModal, onBack: () => navigate(isVendor ? '/vendor/dashboard' : '/dashboard', { replace: true }) });
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [userReview, setUserReview] = useState<ProductReview | null>(null);
  const [isInCart, setIsInCart] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [similarProductsImages, setSimilarProductsImages] = useState<Record<string, ProductImage[]>>({});
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [similarProductsLiked, setSimilarProductsLiked] = useState<Set<string>>(new Set());
  const [similarProductsInCart, setSimilarProductsInCart] = useState<Set<string>>(new Set());
  const similarProductsScrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [loadingTimeout, setLoadingTimeout] = useState(false);

  // Variant & Quantity Selection State
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Extract Size, Color, and Style options from product_attributes or product.specifications
  const sizeAttribute = useMemo(() => {
    const attr = productAttributes?.find(a => 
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
    const attr = productAttributes?.find(a => 
      ['color', 'colors', 'colour', 'shade'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Color'] || 
                      (product?.specifications as any)?.attributes?.['color'] ||
                      (product?.specifications as any)?.['color'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const styleAttribute = useMemo(() => {
    const attr = productAttributes?.find(a => 
      ['style', 'styles', 'fit', 'type'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Style'] || 
                      (product?.specifications as any)?.attributes?.['style'] ||
                      (product?.specifications as any)?.['style'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const refreshRevision = useCatalogRefresh();
  useEffect(() => {
    if (!refreshRevision || !productId) return;
    let cancelled = false;
    // Background refresh must not reset the review draft or navigate on failure.
    void Promise.all([
      ProductService.getProduct(productId),
      ProductService.getProductImages(productId),
      ProductService.getProductReviews(productId),
    ]).then(([details, images, reviews]) => {
      if (cancelled) return;
      if (!details.error && details.data) setProduct(details.data);
      if (!images.error && images.data.length) setProductImages(images.data as unknown as ProductImage[]);
      if (!reviews.error) setProductReviews(reviews.data as unknown as ProductReview[]);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [refreshRevision, productId]);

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

  // Reset currentImageIndex when productImages changes
  useEffect(() => {
    if (productImages.length > 0 && currentImageIndex >= productImages.length) {
      setCurrentImageIndex(0);
    }
  }, [productImages.length, currentImageIndex]);

  // Loading timeout - show try again button after 4 seconds
  useEffect(() => {
    if (!loading) return;

    const timeoutId = window.setTimeout(() => {
      if (loading) {
        setLoadingTimeout(true);
      }
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [loading]);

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

  const loadProductDetails = async () => {
    setLoading(true);
    try {
      const productResult = await ProductService.getProduct(productId!);
      if (productResult.error) throw new Error("Product not found");
      setProduct(productResult.data);

             const imagesResult = await ProductService.getProductImages(productId!);
       setProductImages(imagesResult.data as unknown as ProductImage[]);

       const attributesResult = await ProductService.getProductAttributes(productId!);
       setProductAttributes((attributesResult || []) as unknown as ProductAttribute[]);

       const reviewsResult = await ProductService.getProductReviews(productId!);
       setProductReviews(reviewsResult.data as unknown as ProductReview[]);

       // Get vendor information from the product data
       if (productResult.data.vendor) {
         setVendorInfo(productResult.data.vendor);
       }

       if (imagesResult.data.length === 0 && productResult.data.main_image) {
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
      navigate('/');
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
      const result = await ProductService.getSimilarProducts(productId);
      setSimilarProducts(result.data);
      
      // Load images for each similar product
      const imagesMap: Record<string, ProductImage[]> = {};
      for (const product of result.data) {
        try {
          const imagesResult = await ProductService.getProductImages(product.id);
          imagesMap[product.id] = imagesResult.data as unknown as ProductImage[];
          
          // If no images in database but product has main_image, add it
          if (imagesResult.data.length === 0 && product.main_image) {
            imagesMap[product.id] = [{
              id: 'main',
              product_id: product.id,
              image_url: product.main_image,
              image_description: 'Main Product Image',
              display_order: 0,
              is_main_image: true,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }];
          }
        } catch (err) {
          console.error(`Error loading images for product ${product.id}:`, err);
        }
      }
      setSimilarProductsImages(imagesMap);
      
      if (user) {
        checkSimilarProductsInteractions(result.data);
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

  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [labelDialogType, setLabelDialogType] = useState<'cart' | 'wishlist' | null>(null);
  const [labelDialogItem, setLabelDialogItem] = useState<any>(null);
  const [labelDialogOptions, setLabelDialogOptions] = useState<string[]>([]);

  const openLabelDialog = async (type: 'cart' | 'wishlist', itemToLabel: any) => {
    if (!itemToLabel) return;
    setLabelDialogType(type);
    setLabelDialogItem(itemToLabel);

    if (type === 'wishlist') {
      try {
        if (user?.id) {
          const groups = await OrderService.getWishlistGroups(user.id);
          setLabelDialogOptions(groups.map((group) => group.name));
        } else {
          setLabelDialogOptions([]);
        }
      } catch (error) {
        console.error('Failed to load wishlist groups:', error);
        setLabelDialogOptions([]);
      }
    } else {
      setLabelDialogOptions(LabelService.getCartLabels());
    }

    setLabelDialogOpen(true);
  };

  const handleConfirmLabel = async (label: string) => {
    const item = labelDialogItem;
    const type = labelDialogType;
    setLabelDialogOpen(false);

    if (!type || !item || !label.trim() || !user?.id) {
      setLabelDialogType(null);
      setLabelDialogItem(null);
      return;
    }

    try { await soundService.unlockAudio(); } catch {}

    try {
      if (type === 'cart') {
        LabelService.addCartLabel(label);
        const isCurrentProd = product && item.id === product.id;
        await OrderService.addToCart(user.id, {
          product_id: item.id,
          product_name: item.name,
          product_category: label,
          quantity: isCurrentProd ? quantity : 1,
          price: item.price,
          selected_size: isCurrentProd ? (selectedSize || undefined) : undefined,
          selected_color: isCurrentProd ? (selectedColor || colorAttribute || undefined) : undefined,
          selected_style: isCurrentProd ? (selectedStyle || styleAttribute || undefined) : undefined,
          selected_attributes: isCurrentProd ? {
            ...(selectedSize ? { size: selectedSize } : {}),
            ...(selectedColor || colorAttribute ? { color: selectedColor || colorAttribute } : {}),
            ...(selectedStyle || styleAttribute ? { style: selectedStyle || styleAttribute } : {})
          } : undefined
        });
        await soundService.playAddToCartSound();
        if (product && item.id === product.id) {
          setIsInCart(true);
        } else {
          setSimilarProductsInCart(prev => new Set(prev).add(item.id));
        }
        toast({ title: "Added to cart", description: `${item.name} added under group "${label}".` });
      } else {
        const group = await OrderService.findOrCreateWishlistGroup(user.id, label);
        await OrderService.addToWishlist(user.id, {
          product_id: item.id,
          product_name: item.name,
          product_category: label,
          wishlist_group_id: group.id
        });
        await soundService.playLikeSound();
        if (product && item.id === product.id) {
          setIsLiked(true);
        } else {
          setSimilarProductsLiked(prev => new Set(prev).add(item.id));
        }
        toast({ title: "Added to wishlist", description: `${item.name} added under "${label}".` });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to save selection", variant: "destructive" });
    } finally {
      setLabelDialogType(null);
      setLabelDialogItem(null);
    }
  };

  const handleAddToCart = async () => {
    if (isVendorOffline) {
      toast({
        title: "Vendor Temporarily Away",
        description: "This vendor is temporarily offline. Orders and cart additions are paused.",
        variant: "destructive"
      });
      return;
    }
    if (isVendor) {
      toast({
        title: "Action not permitted",
        description: "Vendor accounts cannot add items to cart.",
        variant: "destructive"
      });
      return;
    }
    if (!user) {
      toast({
        title: "Please sign in",
        description: "You need to sign in to add items to cart",
        variant: "destructive"
      });
      return;
    }
    if (!product) return;

    if (isInCart) {
      try {
        const items = await OrderService.getCartItems(user.id);
        const existing = items.find(ci => (ci.product?.id || ci.product_id) === product.id);
        if (existing) {
          await OrderService.removeFromCart(existing.id);
          setIsInCart(false);
          await soundService.playRemoveFromCartSound();
          toast({ title: "Removed from cart" });
        }
      } catch (error) {
        toast({ title: "Error", description: "Failed to update cart", variant: "destructive" });
      }
    } else {
      await openLabelDialog('cart', product);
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
        await soundService.playUnlikeSound();
        toast({ title: "Removed from wishlist" });
      } else {
        await openLabelDialog('wishlist', product);
      }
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
        await soundService.playUnlikeSound();
        toast({ title: "Removed from wishlist" });
      } else {
        await openLabelDialog('wishlist', similarProduct);
      }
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

    if (similarProductsInCart.has(similarProduct.id)) {
      try {
        const items = await OrderService.getCartItems(user.id);
        const existing = items.find(ci => (ci.product?.id || ci.product_id) === similarProduct.id);
        if (existing) {
          await OrderService.removeFromCart(existing.id);
          setSimilarProductsInCart(prev => {
            const next = new Set(prev);
            next.delete(similarProduct.id);
            return next;
          });
          await soundService.playRemoveFromCartSound();
          toast({ title: "Removed from cart" });
        }
      } catch (error) {
        toast({ title: "Error", description: "Failed to update cart", variant: "destructive" });
      }
    } else {
      await openLabelDialog('cart', similarProduct);
    }
  };

  const handleSubmitReview = async () => {
    if (!user || !product) return;

    try {
      if (userReview) {
        const { error } = await ProductService.updateProductReview(userReview.id, {
          rating: reviewRating,
          comment: reviewText
        });
        if (error) throw error;
        toast({ title: "Review updated successfully" });
      } else {
        const { error } = await ProductService.createProductReview({
          product_id: product.id,
          user_id: user.id,
          rating: reviewRating,
          comment: reviewText
        });
        if (error) throw error;
        toast({ title: "Review submitted successfully" });
      }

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
    if (loadingTimeout) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center space-y-4">
            <h2 className="text-2xl font-semibold">We're having trouble loading this product.</h2>
            <p className="text-sm text-muted-foreground">Please check your connection and try again.</p>
            <Button
              onClick={() => {
                setLoadingTimeout(false);
                // Force refresh to fully reload product data as requested
                window.location.reload();
              }}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              Try Again
            </Button>
          </div>
        </div>
      );
    }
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
          <Button onClick={() => navigate('/')}>Back to Dashboard</Button>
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
              onClick={() => navigate('/')}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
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
                onClick={() => navigate('/')}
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
              <button type="button" aria-label="View product photos full screen" onClick={() => setShowImageModal(true)} className="cursor-zoom-in h-full w-full">
                <PinchZoomImage
                  key={`main-${currentImageIndex}`}
                  src={productImages.length > 0
                    ? productImages[currentImageIndex]?.image_url || product.main_image || '/placeholder.svg'
                    : product.main_image || '/placeholder.svg'
                  }
                  alt={productImages[currentImageIndex]?.image_description || product.name}
                  className="w-full h-full"
                />
              </button>
              
              {/* Image count indicator */}
              {productImages.length > 1 && (
                <div className="absolute bottom-3 right-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
                  {currentImageIndex + 1} / {productImages.length}
                </div>
              )}
              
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
                    <img
                      src={image.image_url}
                      alt={image.image_description || `Image ${index + 1}`}
                      className="w-full h-full object-cover"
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
                <ShareButton
                  contentType="product"
              contentProduct={product}
                  contentId={product.id}
                  contentTitle={product.name}
                  contentDescription={product.description || undefined}
                  contentImage={product.main_image}
                  size="default"
                />
              </div>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center">
                  <Star className={`w-5 h-5 mr-1 ${productReviews.length > 0 || (product.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                  <span className="font-semibold">
                    {productReviews.length > 0 
                      ? (productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length).toFixed(1)
                      : (product.rating ? Number(product.rating).toFixed(1) : '0.0')
                    }
                  </span>
                  <span className="text-gray-600 ml-1">({productReviews.length} {productReviews.length === 1 ? 'review' : 'reviews'})</span>
                </div>
                <Badge variant="secondary">{product.category}</Badge>
                {product.subcategory && (
                  <Badge variant="outline">{product.subcategory}</Badge>
                )}
                <ProductConditionBadge product={product} size="sm" />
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
                    <div>
                      <span className="text-sm font-medium text-gray-600">Condition:</span>
                      <span className="ml-2 inline-flex items-center">
                        <ProductConditionBadge product={product} size="xs" />
                      </span>
                    </div>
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
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                {/* Size Selector */}
                {availableSizes.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Size:
                      </span>
                      {selectedSize && (
                        <span className="text-xs font-medium text-slate-900 dark:text-white">
                          Selected: <span className="font-bold text-[#FF6A00]">{selectedSize}</span>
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
                            className={`min-w-[42px] px-3.5 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                              isSelected
                                ? "bg-[#FF6A00] text-white border-[#FF6A00] shadow-sm"
                                : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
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
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Color:
                    </span>
                    <div className="inline-flex items-center px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {colorAttribute}
                    </div>
                  </div>
                )}

                {/* Style Display */}
                {styleAttribute && (
                  <div className="space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Style:
                    </span>
                    <div className="inline-flex items-center px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200">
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
                <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 overflow-hidden h-10 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="px-3 h-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold transition-colors disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-bold min-w-[32px] text-center text-slate-900 dark:text-white">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.min((product.stock_quantity || 99), q + 1))}
                    disabled={quantity >= (product.stock_quantity || 99)}
                    className="px-3 h-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold transition-colors disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                {isVendorOffline && (
                  <div className="w-full p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium flex items-center gap-2 mb-2">
                    <span className="text-base">⏸️</span>
                    <span>Vendor is temporarily offline. Orders are currently paused for this product.</span>
                  </div>
                )}
                <Button
                  onClick={handleAddToCart}
                  disabled={isInCart || (product.stock_quantity || 0) === 0 || isVendor || isVendorOffline}
                  className="flex-1 h-10 rounded-xl text-xs font-bold text-white bg-[#FF6A00] hover:bg-[#e05d00]"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  {isVendorOffline ? "Vendor Offline" : isVendor ? "Vendor Account" : isInCart ? "In Cart" : "Add to Cart"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleReviewDialogChange(true)}
                  className="h-10 rounded-xl text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4 mr-1.5" />
                  Review
                </Button>
              </div>
            </div>

            {/* Supplier Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Supplier Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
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
                    <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Supplier</span>
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {vendorInfo?.brand_name 
                        ? vendorInfo.brand_name
                        : vendorInfo?.company 
                          ? vendorInfo.company
                          : 'MyPlug Verified Seller'
                      }
                    </p>
                  </div>
                </div>
                {vendorInfo?.county && (
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Location:</span>
                    <p className="text-sm">{vendorInfo.county}</p>
                  </div>
                )}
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
                                 {review.profiles?.first_name?.charAt(0) || review.profiles?.last_name?.charAt(0) || 'U'}
                               </AvatarFallback>
                             </Avatar>
                             <div>
                               <p className="font-medium text-sm">
                                 {review.profiles?.first_name && review.profiles?.last_name 
                                   ? `${review.profiles.first_name} ${review.profiles.last_name}` 
                                   : review.profiles?.first_name || review.profiles?.last_name || 'Anonymous'}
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
                          <p className="text-sm text-gray-700">{review.comment}</p>
                        )}
                        {review.vendor_reply && (
                          <div className="mt-3 rounded-md border border-orange-200 bg-orange-50 p-3">
                            <p className="text-xs font-semibold text-orange-800">{vendorInfo?.brand_name || vendorInfo?.company || 'Store'}</p>
                            <p className="mt-1 text-sm text-gray-700">{review.vendor_reply.body}</p>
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
                  {similarProducts.map((similarProduct) => {
                    // Get all images for this product
                    const productImages = similarProductsImages[similarProduct.id] || [];
                    const imageUrls = productImages.length > 0 
                      ? productImages.map(img => img.image_url)
                      : [similarProduct.main_image].filter(Boolean);
                    
                    return (
                      <Card key={similarProduct.id} className="w-64 flex-shrink-0">
                        <div className="relative">
                          <div className="aspect-square bg-gray-100 rounded-t-lg overflow-hidden">
                            <ProductImageFallback
                              images={imageUrls}
                              alt={similarProduct.name}
                              className="w-full h-full object-cover cursor-pointer"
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
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showImageModal && (
        <ProductImageViewer
          images={productImages.length ? productImages.map(image => image.image_url) : [product.main_image || '/placeholder.svg']}
          index={currentImageIndex}
          productName={product.name}
          onIndexChange={setCurrentImageIndex}
          onClose={() => setShowImageModal(false)}
        />
      )}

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

      <LabelSelectionDialog
        isOpen={labelDialogOpen}
        actionType={labelDialogType || 'cart'}
        itemName={labelDialogItem?.name}
        existingLabels={labelDialogOptions}
        onClose={() => setLabelDialogOpen(false)}
        onConfirm={handleConfirmLabel}
      />
    </div>
  );
};

export default ProductDetail; 
