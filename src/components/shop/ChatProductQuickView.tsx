// @ts-nocheck
import VendorStoreReviews from '@/components/VendorStoreReviews';
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart, ShoppingCart, Star, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductConditionBadge, isElectronicsCategory } from "@/utils/productCondition";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { OrderService } from "@/services/orderService";
import { useUISound } from "@/contexts/SoundContext";
import { extractProductImageUrl, normalizeAppAssetUrl } from "@/lib/appConfig";

interface ChatProduct {
  id: string;
  name: string;
  price: number;
  main_image?: string;
  main_category?: string;
  subcategory?: string;
  sub_subcategory?: string;
  brand?: string;
  rating?: number;
  review_count?: number;
  description?: string;
  image_url?: string;
  images?: string[];
  product_images?: Array<{ image_url?: string }>;
}

interface ProductDetails extends ChatProduct {
  images?: string[];
  attributes?: Record<string, string>;
  vendor_name?: string;
  vendor_logo_url?: string;
  original_price?: number;
  warranty_info?: string;
}

interface ChatProductQuickViewProps {
  product: ChatProduct | null;
  open: boolean;
  onClose: () => void;
  onAddToCart?: (product: ChatProduct) => Promise<void> | void;
  onToggleLike?: (product: ChatProduct) => Promise<void> | void;
}

const ChatProductQuickView = ({ product, open, onClose, onAddToCart, onToggleLike }: ChatProductQuickViewProps) => {
  const { user } = useAuth();
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const [details, setDetails] = useState<ProductDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isInCart, setIsInCart] = useState(false);

  useEffect(() => {
    if (product && open) {
      fetchProductDetails(product.id);
    }
  }, [product, open]);

  useEffect(() => {
    const checkCart = async () => {
      if (!user || !product) {
        setIsInCart(false);
        return;
      }
      try {
        const cartItems = await OrderService.getCartItems(user.id);
        setIsInCart(cartItems.some(item => item.product_id === product.id));
      } catch (error) {
        console.error('Error checking cart:', error);
      }
    };

    checkCart();
  }, [user, product]);

  useEffect(() => {
    const refresh = async () => {
      if (!user?.id || !product?.id) return;
      try {
        const [cart, wishlist] = await Promise.all([OrderService.getCartItems(user.id), OrderService.getWishlistItems(user.id)]);
        setIsInCart(cart.some(item => item.product_id === product.id));
        setIsLiked(wishlist.some(item => item.product_id === product.id));
      } catch { /* Existing controls still allow a retry. */ }
    };
    window.addEventListener('myplug-collections-changed', refresh);
    return () => window.removeEventListener('myplug-collections-changed', refresh);
  }, [user?.id, product?.id]);

  const fetchProductDetails = async (productId: string) => {
    setLoading(true);
    try {
      // Fetch product details
      let { data: productData, error } = await supabase
        .from('products')
        .select('*, profiles:public_vendor_profiles!products_vendor_id_fkey(first_name, last_name, company, brand_name, logo_url, county)')
        .eq('id', productId)
        .single();

      if (error && `${error.message || ''} ${error.details || ''} ${error.hint || ''}`.includes('logo_url')) {
        ({ data: productData, error } = await supabase
          .from('products')
          .select('*, profiles:public_vendor_profiles!products_vendor_id_fkey(first_name, last_name, company, brand_name, county)')
          .eq('id', productId)
          .single());
      }

      if (error) throw error;

      // Fetch product images
      const { data: imagesData } = await supabase
        .from('product_images')
        .select('image_url')
        .eq('product_id', productId)
        .order('display_order');

      // Fetch product attributes
      const { data: attributesData } = await supabase
        .from('product_attributes')
        .select('attribute_name, attribute_value')
        .eq('product_id', productId);

      const images = imagesData?.map(img => normalizeAppAssetUrl(img.image_url)) || [];
      const mainImage = extractProductImageUrl(productData as any);
      if (mainImage) {
        const normalizedMainImage = normalizeAppAssetUrl(mainImage);
        if (!images.includes(normalizedMainImage)) images.unshift(normalizedMainImage);
      }

      const attributes: Record<string, string> = {};
      attributesData?.forEach(attr => {
        if (isElectronicsCategory(productData.category, productData.main_category) ||
            !['condition', 'product condition'].includes((attr.attribute_name || '').toLowerCase().trim())) {
          attributes[attr.attribute_name] = attr.attribute_value;
        }
      });

      const vendor = productData.profiles as any;
      const vendorName = vendor?.brand_name || vendor?.company || 
        (vendor?.first_name ? `${vendor.first_name} ${vendor.last_name || ''}`.trim() : 'MyPlug Vendor');

      // Fetch actual rating and review count from database (never show fake ratings)
      let actualRating: number | null = null;
      let actualReviewCount = 0;
      try {
        const { data: reviewsData } = await supabase
          .from('product_reviews')
          .select('rating')
          .eq('product_id', productId);

        if (reviewsData && reviewsData.length > 0) {
          actualRating = reviewsData.reduce((sum, r) => sum + r.rating, 0) / reviewsData.length;
          actualReviewCount = reviewsData.length;
        }
      } catch (err) {
        console.error('Error fetching product reviews for quick view:', err);
      }

      setDetails({
        ...productData,
        images,
        attributes,
        vendor_name: vendorName,
        vendor_logo_url: vendor?.logo_url || '',
        rating: actualRating,
        review_count: actualReviewCount
      });
    } catch (error) {
      console.error('Error fetching product details:', error);
      // Fallback to basic product data
      if (product) {
        setDetails({
          ...product,
          images: extractProductImageUrl(product as any) ? [normalizeAppAssetUrl(extractProductImageUrl(product as any))] : [],
          attributes: {},
          rating: null,
          review_count: 0
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!user) {
      toast.error("Please sign in to add items to cart");
      return;
    }
    if (!details) return;

    setIsAddingToCart(true);
    try {
      const cartItems = await OrderService.getCartItems(user.id);
      const existingItems = cartItems.filter(item => item.product_id === details.id);
      const existingItem = existingItems[0];

      if (isInCart && existingItems.length > 0) {
        await Promise.all(existingItems.map(item => OrderService.removeFromCart(item.id)));
        setIsInCart(false);
        toast.success("Removed from cart!");
        try { playAddToCart(); } catch {}
      } else if (onAddToCart) {
        await onAddToCart(details);
        const refreshedCartItems = await OrderService.getCartItems(user.id);
        setIsInCart(refreshedCartItems.some(item => item.product_id === details.id));
      } else if (existingItem) {
        await OrderService.updateCartItem(existingItem.id, existingItem.quantity + 1);
        setIsInCart(true);
        toast.success("Added to cart!");
        try { playAddToCart(); } catch {}
      } else {
        await OrderService.addToCart(user.id, {
          product_id: details.id,
          product_name: details.name,
          product_category: details.main_category,
          price: details.price,
          quantity: 1
        });
        setIsInCart(true);
        toast.success("Added to cart!");
        try { playAddToCart(); } catch {}
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      toast.error("Failed to add to cart");
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleLike = async () => {
    if (!user) {
      toast.error("Please sign in to save items");
      return;
    }
    if (!details) return;
    try {
      if (isLiked) {
        await OrderService.removeFromWishlist(user.id, details.id);
        setIsLiked(false);
        toast.success("Removed from wishlist");
      } else if (onToggleLike) {
        await onToggleLike(details);
        const wishlistItems = await OrderService.getWishlistItems(user.id);
        setIsLiked(wishlistItems.some(item => item.product_id === details.id));
      } else {
        await OrderService.addToWishlist(user.id, {
          product_id: details.id,
          product_name: details.name,
          product_category: details.main_category,
        });
        setIsLiked(true);
        toast.success("Added to wishlist ❤️");
      }
      try { playLike(); } catch {}
    } catch (error) {
      console.error('Wishlist error:', error);
      toast.error("Failed to update wishlist");
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0
    }).format(price);
  };

  const fallbackImage = product ? extractProductImageUrl(product as any) : null;
  const images = details?.images || (fallbackImage ? [normalizeAppAssetUrl(fallbackImage)] : ['/placeholder.svg']);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 border-b sticky top-0 bg-white z-10">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={onClose} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Chat
            </Button>
            <DialogTitle className="text-lg font-semibold truncate max-w-[200px]">
              {loading ? 'Loading...' : 'Product Details'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              View product details and add or remove the item from your cart.
            </DialogDescription>
            <div className="w-20" /> {/* Spacer for centering */}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
          </div>
        ) : details ? (
          <div className="p-4 space-y-4">
            {/* Image Gallery */}
            <div className="relative aspect-square sm:aspect-[4/3] max-h-[380px] bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden flex items-center justify-center">
              <img
                src={images[currentImageIndex] || '/placeholder.svg'}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover blur-xl opacity-35 scale-110 pointer-events-none select-none"
              />
              <img
                src={images[currentImageIndex] || '/placeholder.svg'}
                alt={details.name}
                className="relative z-10 w-full h-full object-contain p-2"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/placeholder.svg';
                }}
              />
              
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setCurrentImageIndex(i => (i - 1 + images.length) % images.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-2 hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => setCurrentImageIndex(i => (i + 1) % images.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 rounded-full p-2 hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                    {images.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentImageIndex(idx)}
                        className={`w-2 h-2 rounded-full transition-colors ${
                          idx === currentImageIndex ? 'bg-orange-500' : 'bg-white/60'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}

              <button
                onClick={handleLike}
                className={`absolute top-3 right-3 p-2 rounded-full transition-all ${
                  isLiked ? 'bg-red-500 text-white' : 'bg-white/90 text-gray-600 hover:bg-red-50 hover:text-red-500'
                }`}
              >
                <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Product Info */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                <h2 className="text-xl font-semibold text-gray-900">{details.name}</h2>
                <ProductConditionBadge product={details} size="sm" />
              </div>
                {details.brand && (
                  <Badge variant="secondary" className="shrink-0">{details.brand}</Badge>
                )}
              </div>

              {/* Rating - only show if there are actual reviews */}
              {details.review_count > 0 && details.rating ? (
                <div className="flex items-center gap-2">
                  <div className="flex">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < Math.floor(details.rating || 0)
                            ? 'text-yellow-400 fill-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-gray-600">
                    {details.rating.toFixed(1)} ({details.review_count} {details.review_count === 1 ? 'review' : 'reviews'})
                  </span>
                </div>
              ) : null}

              {/* Price */}
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-orange-600">
                  {formatPrice(details.price)}
                </span>
                {details.original_price && details.original_price > details.price && (
                  <span className="text-lg text-gray-400 line-through">
                    {formatPrice(details.original_price)}
                  </span>
                )}
              </div>

              {/* Category */}
              <div className="text-sm text-gray-500">
                {details.main_category}
                {details.subcategory && ` › ${details.subcategory}`}
                {details.sub_subcategory && ` › ${details.sub_subcategory}`}
              </div>

              {/* Vendor */}
              <VendorStoreReviews vendorId={details.vendor_id} />
              {details.vendor_name && (
                <div className="flex items-center gap-3 rounded-lg border bg-gray-50 p-3">
                  <Avatar className="h-10 w-10 rounded-lg border bg-white">
                    <AvatarImage
                      src={details.vendor_logo_url || undefined}
                      alt={`${details.vendor_name} logo`}
                      className="object-contain p-1"
                    />
                    <AvatarFallback className="rounded-lg text-xs font-semibold">
                      {details.vendor_name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <span className="text-xs font-medium uppercase tracking-wide text-gray-500">Supplier</span>
                    <p className="truncate text-sm font-semibold text-gray-900">{details.vendor_name}</p>
                  </div>
                </div>
              )}

              {/* Description */}
              {details.description && (
                <p className="text-sm text-gray-600 leading-relaxed">
                  {details.description}
                </p>
              )}

              {/* Key Attributes */}
              {details.attributes && Object.keys(details.attributes).length > 0 && (
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(details.attributes).slice(0, 6).map(([key, value]) => (
                    <div key={key} className="flex justify-between bg-gray-50 px-3 py-2 rounded">
                      <span className="text-gray-500">{key}:</span>
                      <span className="font-medium">{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4 border-t">
              <Button
                onClick={handleAddToCart}
                disabled={isAddingToCart}
                className={`flex-1 ${
                  isInCart
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-orange-500 hover:bg-orange-600 text-white'
                }`}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                {isAddingToCart ? 'Updating...' : isInCart ? 'Remove from Cart' : 'Add to Cart'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-64 text-gray-500">
            Product not found
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ChatProductQuickView;
