import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Star, ShoppingCart, Heart, Eye, Plus, Minus, ExternalLink, Share2, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Product, DashboardProduct } from "@/types/product";
import { OrderService } from "@/services/orderService";
import { CustomerBehaviorService } from "@/services/customerBehaviorService";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import Carousel from "@/components/ui/carousel";
import { supabase } from "@/integrations/supabase/client";
import { ProductService } from "@/services/productService";
import { useCurrency } from "@/hooks/useCurrency";
import ProductImageLoader from "@/components/ProductImage";
import ProductImageFallback from "@/components/ProductImageFallback";
import { ProductConditionBadge } from "@/utils/productCondition";
import { soundService } from "@/services/soundService";
import ShareButton from "@/components/ShareButton";

interface ProductCardProps {
  product: DashboardProduct;
  onQuickView?: (product: DashboardProduct) => void;
  showQuickView?: boolean;
  onAddToCart?: (product: DashboardProduct) => void;
  onToggleLike?: (product: DashboardProduct) => void;
  isLiked?: boolean;
  isInCart?: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({ 
  product, 
  onQuickView,
  showQuickView = false,
  onAddToCart,
  onToggleLike,
  isLiked = false,
  isInCart = false
}) => {
  const { formatPrice: formatCurrencyPrice } = useCurrency();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [localIsLiked, setLocalIsLiked] = useState(isLiked);
  const { toast } = useToast();
  const { user, userProfile } = useAuth();
  const isVendor = (user as any)?.user_type === 'vendor' || (user as any)?.userType === 'vendor' || userProfile?.user_type === 'vendor';

  const [showReviewsDialog, setShowReviewsDialog] = useState(false);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);

  // Track product view and load reviews when component mounts
  useEffect(() => {
    if (user) {
      // Track vendor product view
      CustomerBehaviorService.trackInteraction(user.id, product.id, 'view');
    }
    
    // Load reviews for vendor products
    if (product.source === 'vendor') {
      loadReviews();
    }
  }, [user, product.id, product.source]);

  const handleAddToCart = async () => {
    try { await soundService.unlockAudio(); } catch {}
    if (isVendor) {
      toast({
        title: "Action not permitted",
        description: "Vendor accounts cannot add items to cart.",
        variant: "destructive",
      });
      return;
    }
    if (!user) {
      toast({
        title: "Please sign in",
        description: "You need to be signed in to add items to your cart.",
        variant: "destructive",
      });
      return;
    }

    // Check stock for vendor products
    if (product.stock_quantity === 0) {
      toast({
        title: "Out of stock",
        description: "This product is currently out of stock.",
        variant: "destructive",
      });
      return;
    }

    if (onAddToCart) {
      onAddToCart(product);
      return;
    }

    setIsLoading(true);
    try {
      // Track the interaction
      await CustomerBehaviorService.trackInteraction(user.id, product.id, 'add_to_cart', {
        quantity: quantity
      });

      // Add to cart using OrderService
      await OrderService.addToCart(user.id, {
        product_id: product.id,
        product_name: product.name,
        product_category: product.category,
        quantity: 1,
        price: product.price,
      });
      
      soundService.playAddToCartSound();
      toast({
        title: "Added to cart!",
        description: `${product.name} has been added to your cart.`,
      });
      
      // Reset quantity after adding to cart
      setQuantity(1);
    } catch (error) {
      console.error('Error adding to cart:', error);
      toast({
        title: "Error",
        description: "Failed to add item to cart.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleLike = async () => {
    try { await soundService.unlockAudio(); } catch {}
    if (!user) {
      toast({
        title: "Please sign in",
        description: "You need to be signed in to add items to your wishlist.",
        variant: "destructive",
      });
      return;
    }

    try {
      const newLikeState = !localIsLiked;
      
      // Track the interaction
      await CustomerBehaviorService.trackInteraction(
        user.id, 
        product.id, 
        newLikeState ? 'like' : 'like'
      );
      
      setLocalIsLiked(newLikeState);
      
      // Play sound based on like/unlike action
      if (newLikeState) {
        soundService.playLikeSound();
      } else {
        soundService.playUnlikeSound();
      }
      
      // Call parent handler if provided
      if (onToggleLike) {
        onToggleLike(product);
      }
      toast({
        title: newLikeState ? "Added to wishlist!" : "Removed from wishlist",
        description: `${product.name} has been ${newLikeState ? 'added to' : 'removed from'} your wishlist.`,
      });
    } catch (error) {
      console.error('Error toggling wishlist:', error);
      toast({
        title: "Error",
        description: "Failed to update wishlist.",
        variant: "destructive",
      });
    }
  };

  const handleQuickView = () => {
    if (!onQuickView) return;
    onQuickView(product);
  };

  const formatPrice = (price: number) => {
    return formatCurrencyPrice(price);
  };

  const renderStars = (rating: number) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;

    for (let i = 0; i < fullStars; i++) {
      stars.push(
        <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
      );
    }

    if (hasHalfStar) {
      stars.push(
        <Star key="half" className="w-4 h-4 fill-yellow-400 text-yellow-400" />
      );
    }

    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
      stars.push(
        <Star key={`empty-${i}`} className="w-4 h-4 text-gray-300" />
      );
    }

    return stars;
  };



  const handleOpenReviews = async () => {
    setShowReviewsDialog(true);
    setReviewsLoading(true);
    const { data, error } = await ProductService.getProductReviews(product.id);
    setReviews(data || []);
    setReviewsLoading(false);
  };

  const loadReviews = async () => {
    setReviewsLoading(true);
    const { data, error } = await ProductService.getProductReviews(product.id);
    setReviews(data || []);
    setReviewsLoading(false);
  };

const SwipeableInstagramCarousel: React.FC<{
  images: string[];
  alt: string;
  onImageClick?: () => void;
}> = ({ images, alt, onImageClick }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isSwiping = useRef(false);

  const validImages = Array.from(
    new Set((images || []).filter((img) => typeof img === "string" && img.trim() !== ""))
  );

  if (validImages.length <= 1) {
    return (
      <div className="w-full h-full cursor-pointer" onClick={onImageClick}>
        <ProductImageFallback
          images={validImages}
          alt={alt}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
    );
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const diffX = Math.abs(e.touches[0].clientX - touchStartX.current);
    const diffY = Math.abs(e.touches[0].clientY - touchStartY.current);
    if (diffX > 10 && diffX > diffY) {
      isSwiping.current = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0].clientX;
    const diffX = touchStartX.current - endX;

    if (Math.abs(diffX) > 35) {
      if (diffX > 0) {
        setCurrentIndex((prev) => (prev + 1) % validImages.length);
      } else {
        setCurrentIndex((prev) => (prev - 1 + validImages.length) % validImages.length);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const goToPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + validImages.length) % validImages.length);
  };

  const goToNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % validImages.length);
  };

  return (
    <div
      className="relative w-full h-full select-none group/carousel"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={() => {
        if (!isSwiping.current && onImageClick) {
          onImageClick();
        }
      }}
    >
      <ProductImageFallback
        images={[validImages[currentIndex]]}
        alt={`${alt} - Image ${currentIndex + 1}`}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />

      {/* Desktop Prev/Next Arrows */}
      <button
        type="button"
        onClick={goToPrev}
        className="absolute left-1.5 top-1/2 -translate-y-1/2 z-20 p-1.5 rounded-full bg-black/50 hover:bg-black/80 text-white opacity-0 group-hover/carousel:opacity-100 transition-opacity shadow-sm"
        aria-label="Previous image"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={goToNext}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 p-1.5 rounded-full bg-black/50 hover:bg-black/80 text-white opacity-0 group-hover/carousel:opacity-100 transition-opacity shadow-sm"
        aria-label="Next image"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Instagram Dots Indicator */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/40 backdrop-blur-xs">
        {validImages.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCurrentIndex(i);
            }}
            className={`transition-all rounded-full ${
              i === currentIndex
                ? "w-3.5 h-1.5 bg-[#FF6A00]"
                : "w-1.5 h-1.5 bg-white/70 hover:bg-white"
            }`}
            aria-label={`Go to image ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
};

  // Helper to get all images for carousel
  const productImages = Array.from(
    new Set([product.main_image, ...(product.images || [])].filter((img): img is string => Boolean(img && img.trim() !== '')))
  );

  return (
    <Card className="group relative overflow-hidden hover:shadow-lg transition-all duration-300 bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
      {/* Product Image */}
      <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-slate-700">
        <SwipeableInstagramCarousel
          images={productImages}
          alt={product.name}
          onImageClick={() => setShowViewModal(true)}
        />
        {/* Like button (bottom left) */}
        <button
          className={`absolute bottom-2 left-2 z-10 p-2 rounded-full bg-white/80 hover:bg-white shadow ${isLiked ? 'text-red-500' : 'text-gray-400'}`}
          onClick={() => onToggleLike && onToggleLike(product)}
          aria-label={isLiked ? 'Unlike' : 'Like'}
        >
          {isLiked ? <Heart className="w-5 h-5 fill-red-500" /> : <Heart className="w-5 h-5" />}
        </button>
        {/* View button (bottom right) */}
        <button
          className="absolute bottom-2 right-2 z-10 p-2 rounded-full bg-white/80 hover:bg-white shadow text-gray-700"
          onClick={() => setShowViewModal(true)}
          aria-label="View"
        >
          <Eye className="w-5 h-5" />
        </button>
        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {product.is_featured && (
            <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs">
              Featured
            </Badge>
          )}
          {product.stock_quantity === 0 && (
            <Badge variant="destructive" className="text-xs">
              Out of Stock
            </Badge>
          )}
          {product.original_price && product.original_price > product.price && (
            <Badge className="bg-red-500 hover:bg-red-600 text-white text-xs">
              {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% OFF
            </Badge>
          )}
        </div>

        {/* Stock indicator */}
        {product.stock_quantity > 0 && product.stock_quantity <= 5 && (
          <div className="absolute top-2 right-2">
            <Badge className="bg-orange-500 hover:bg-orange-600 text-white text-xs">
              Only {product.stock_quantity} left
            </Badge>
          </div>
        )}
      </div>

      {/* Product Info */}
      <CardContent className="p-4">
        <div className="space-y-2">
          {/* Category */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="outline" className="text-xs">
                {product.category}
              </Badge>
              <ProductConditionBadge product={product} size="xs" />
            </div>
            {(product.vendor?.brand_name || product.brand) && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {product.vendor?.brand_name || product.brand}
              </span>
            )}
          </div>

          {/* Product Name */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-gray-900 dark:text-white line-clamp-2 min-h-[2.5rem] flex-1">
              {product.name}
            </h3>
            <ShareButton
              contentType="product"
              contentProduct={product}
              contentId={product.id}
              contentTitle={product.name}
              contentImage={product.main_image}
              variant="ghost"
              size="sm"
              showText={false}
            />
          </div>

          {/* Rating */}
          <div className="flex items-center space-x-1">
            <div className="flex cursor-pointer" onClick={() => setShowViewModal(true)} title="View all reviews">
              {renderStars(reviews.length > 0 ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : product.rating)}
            </div>
            <span className="text-sm text-gray-600 dark:text-gray-400 cursor-pointer" onClick={() => setShowViewModal(true)}>
              ({reviews.length > 0 ? reviews.length : product.review_count || 0})
            </span>
          </div>

          {/* Price */}
          <div className="flex items-center space-x-2">
            <span className="text-lg font-bold text-gray-900 dark:text-white">
              {formatPrice(product.price)}
            </span>
            {product.source === 'vendor' && product.original_price && product.original_price > product.price && (
              <span className="text-sm text-gray-500 line-through">
                {formatPrice(product.original_price)}
              </span>
            )}
          </div>

          {/* Stock Status */}
          <div className="text-sm text-gray-600 dark:text-gray-400">
            {product.stock_quantity > 0 ? (
              <span className="text-green-600 dark:text-green-400">
                In Stock ({product.stock_quantity} available)
              </span>
            ) : (
              <span className="text-red-600 dark:text-red-400">
                Out of Stock
              </span>
            )}
          </div>


        </div>
      </CardContent>

      {/* Actions */}
      <CardFooter className="p-4 pt-0">
        <div className="w-full space-y-3">
          {/* Add to Cart Button */}
          <Button
            onClick={handleAddToCart}
            disabled={product.stock_quantity === 0 || isLoading || isVendor}
            className={`w-full text-white ${isVendor ? 'bg-gray-400 dark:bg-gray-700 opacity-60 cursor-not-allowed' : isInCart ? 'bg-green-500 hover:bg-green-600' : 'bg-blue-600 hover:bg-blue-700'}`}
          >
            {isLoading ? (
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Adding...</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <ShoppingCart className="w-4 h-4" />
                <span>
                  {isVendor ? 'Vendor Account' : product.stock_quantity === 0 ? 'Out of Stock' : isInCart ? 'In Cart' : 'Add to Cart'}
                </span>
              </div>
            )}
          </Button>

          {/* View Details Button */}
          <Button
            variant="outline"
            onClick={() => navigate(`/product/${product.id}`)}
            className="w-full"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            View Details
          </Button>


        </div>
      </CardFooter>

      {/* Reviews Dialog */}
      <Dialog open={showReviewsDialog} onOpenChange={setShowReviewsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Reviews for {product.name}</DialogTitle>
          </DialogHeader>
          <div className="max-h-96 overflow-y-auto">
            {reviewsLoading ? (
              <div className="text-center py-8">Loading reviews...</div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No reviews yet.</div>
              ) : (
                <ul className="space-y-4">
                  {reviews.map((review) => (
                    <li key={review.id} className="border-b pb-2">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm">
                          {review.profiles?.first_name || 'User'} {review.profiles?.last_name || ''}
                        </span>
                        <span className="text-xs text-gray-400">{new Date(review.created_at).toLocaleDateString()}</span>
                        <span className="flex items-center ml-2">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-3 h-3 ${i < review.rating ? 'text-yellow-400' : 'text-gray-300'}`} />
                          ))}
                        </span>
                      </div>
                      {review.title && <div className="font-medium text-gray-800 dark:text-gray-100">{review.title}</div>}
                      {review.comment && <div className="text-gray-700 dark:text-gray-300 text-sm">{review.comment}</div>}
                      {review.vendor_reply && (
                        <div className="mt-2 rounded-md border border-orange-200 bg-orange-50 p-2">
                          <div className="text-xs font-semibold text-orange-800">{product.vendor?.brand_name || product.brand || 'Store'}</div>
                          <div className="text-sm text-gray-700 dark:text-gray-300">{review.vendor_reply.body}</div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowReviewsDialog(false)} className="w-full">Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      {/* View Modal: Carousel + Reviews */}
      <Dialog open={showViewModal} onOpenChange={(open) => {
        setShowViewModal(open);
        if (open) {
          loadReviews();
        }
      }}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-r from-yellow-100 to-pink-100 dark:from-yellow-900/20 dark:to-pink-900/20 p-4">
            <DialogTitle className="text-xl font-bold text-gray-900 dark:text-white">{product.name}</DialogTitle>
          </DialogHeader>
          <div className="p-4 flex flex-col md:flex-row gap-6">
            {/* Image Carousel */}
            <div className="flex-1 min-w-[200px]">
              {/* Replace with your carousel component or a simple image slider */}
              <Carousel images={productImages} />
            </div>
            {/* Product Details & Reviews */}
            <div className="flex-1 min-w-[200px]">
              <div className="mb-4">
                <div className="flex items-center space-x-2 mb-2">
                  {renderStars(reviews.length > 0 ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : product.rating)}
                  <span className="text-sm text-gray-600">({reviews.length} reviews)</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-2">{formatPrice(product.price)}</div>
                {product.description && (
                  <div className="text-sm text-gray-700 mb-2">{product.description}</div>
                )}
              </div>
              <div className="max-h-48 overflow-y-auto rounded bg-gray-50 p-2">
                {reviewsLoading ? (
                  <div className="text-center py-8">Loading reviews...</div>
                ) : reviews.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No reviews yet.</div>
                ) : (
                  <ul className="space-y-4">
                    {reviews.map((review) => (
                      <li key={review.id} className="border-b pb-2">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-sm">
                            {review.profiles?.first_name || 'User'} {review.profiles?.last_name || ''}
                          </span>
                          <span className="text-xs text-gray-400">{new Date(review.created_at).toLocaleDateString()}</span>
                          <span className="flex items-center ml-2">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-3 h-3 ${i < review.rating ? 'text-yellow-400' : 'text-gray-300'}`} />
                            ))}
                          </span>
                        </div>
                        {review.title && <div className="font-medium text-gray-800 dark:text-gray-100">{review.title}</div>}
                        {review.comment && <div className="text-gray-700 dark:text-gray-300 text-sm">{review.comment}</div>}
                        {review.vendor_reply && (
                          <div className="mt-2 rounded-md border border-orange-200 bg-orange-50 p-2">
                            <div className="text-xs font-semibold text-orange-800">{product.vendor?.brand_name || product.brand || 'Store'}</div>
                            <div className="text-sm text-gray-700 dark:text-gray-300">{review.vendor_reply.body}</div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowViewModal(false)} className="w-full">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default ProductCard; 
