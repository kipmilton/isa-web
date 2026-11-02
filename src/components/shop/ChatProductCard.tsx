// @ts-nocheck
import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingCart, Star, Eye } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ProductConditionBadge } from "@/utils/productCondition";
import { useAuth } from "@/hooks/useAuth";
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
  brand?: string;
  rating?: number;
  review_count?: number;
  image_url?: string;
  images?: string[];
  product_images?: Array<{ image_url?: string }>;
}

interface ChatProductCardProps {
  product: ChatProduct;
  onAddToCart?: (product: ChatProduct) => void;
  onToggleLike?: (product: ChatProduct) => Promise<void> | void;
  onViewDetails?: (product: ChatProduct) => void;
}

const ChatProductCard = ({ product, onAddToCart, onToggleLike, onViewDetails }: ChatProductCardProps) => {
  const { user } = useAuth();
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const [isLiked, setIsLiked] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isInCart, setIsInCart] = useState(false);
  const [actualRating, setActualRating] = useState<number | null>(null);
  const [actualReviewCount, setActualReviewCount] = useState<number | null>(null);
  const productId = product.id || (product as any).product_id;
  const resolvedImageUrl = normalizeAppAssetUrl(extractProductImageUrl(product as any) || '/placeholder.svg');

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

  // Fetch actual rating and review count from database
  useEffect(() => {
    const fetchProductRating = async () => {
      try {
        const { data: reviews, error } = await supabase
          .from('product_reviews')
          .select('rating')
          .eq('product_id', productId);

        if (!error && reviews && reviews.length > 0) {
          const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
          setActualRating(avgRating);
          setActualReviewCount(reviews.length);
        }
      } catch (error) {
        console.error('Error fetching product rating:', error);
      }
    };

    fetchProductRating();
  }, [productId]);

  // Check if product is in wishlist
  useEffect(() => {
    const checkWishlist = async () => {
      if (!user) return;
      try {
        const wishlistItems = await OrderService.getWishlistItems(user.id);
        setIsLiked(wishlistItems.some(item => item.product_id === productId));
      } catch (error) {
        console.error('Error checking wishlist:', error);
      }
    };

    checkWishlist();
  }, [user, productId]);

  useEffect(() => {
    const checkCart = async () => {
      if (!user) {
        setIsInCart(false);
        return;
      }
      try {
        const cartItems = await OrderService.getCartItems(user.id);
        setIsInCart(cartItems.some(item => item.product_id === productId));
      } catch (error) {
        console.error('Error checking cart:', error);
      }
    };

    checkCart();
  }, [user, productId]);

  const handleLike = async () => {
    if (!user) {
      toast.error("Please sign in to save items");
      return;
    }

    try {
      if (isLiked) {
        await OrderService.removeFromWishlist(user.id, productId);
        setIsLiked(false);
        toast.success("Removed from wishlist");
        try { playLike(); } catch {}
      } else if (onToggleLike) {
        await onToggleLike(product);
        const wishlistItems = await OrderService.getWishlistItems(user.id);
        setIsLiked(wishlistItems.some(item => item.product_id === productId));
      } else {
        await OrderService.addToWishlist(user.id, {
          product_id: productId,
          product_name: product.name,
          product_category: product.main_category,
        });
        setIsLiked(true);
        toast.success("Added to wishlist ❤️");
        try { playLike(); } catch {}
      }
    } catch (error) {
      console.error('Wishlist error:', error);
      toast.error("Failed to update wishlist");
    }
  };

  const handleAddToCart = async () => {
    if (!user) {
      toast.error("Please sign in to add items to cart");
      return;
    }

    setIsAddingToCart(true);
    try {
      const cartItems = await OrderService.getCartItems(user.id);
      const existingItems = cartItems.filter(item => item.product_id === productId);
      const existingItem = existingItems[0];

      if (isInCart && existingItems.length > 0) {
        await Promise.all(existingItems.map(item => OrderService.removeFromCart(item.id)));
        setIsInCart(false);
        toast.success("Removed from cart!");
        try { playAddToCart(); } catch {}
      } else if (onAddToCart) {
        await onAddToCart(product);
        const refreshedCartItems = await OrderService.getCartItems(user.id);
        setIsInCart(refreshedCartItems.some(item => item.product_id === product.id));
      } else if (existingItem) {
        await OrderService.updateCartItem(existingItem.id, existingItem.quantity + 1);
        setIsInCart(true);
        try { playAddToCart(); } catch {}
        toast.success("Added to cart!");
      } else {
        await OrderService.addToCart(user.id, {
          product_id: productId,
          product_name: product.name,
          product_category: product.main_category,
          price: product.price,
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

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0
    }).format(price);
  };

  // Use actual rating if available, otherwise use provided or default
  const displayRating = actualRating ?? product.rating ?? 0;
  const displayReviewCount = actualReviewCount ?? product.review_count ?? 0;

  return (
    <Card className="group overflow-hidden border border-border hover:shadow-lg transition-all duration-300 bg-card w-full">
      {/* Image container - responsive sizing */}
      <div className="relative aspect-square overflow-hidden bg-muted w-full">
        <img
          src={resolvedImageUrl}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            (e.target as HTMLImageElement).src = '/placeholder.svg';
          }}
        />
        
        {/* Like Button */}
        <button
          onClick={handleLike}
          className={`absolute top-2 right-2 p-2 rounded-full transition-all duration-200 ${
            isLiked 
              ? 'bg-destructive text-destructive-foreground' 
              : 'bg-background/90 text-muted-foreground hover:bg-destructive/10 hover:text-destructive'
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        {/* Brand Badge */}
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1 z-10">
          {product.brand && (
            <div className="bg-foreground/70 text-background text-xs px-2 py-1 rounded">
              {product.brand}
            </div>
          )}
          <ProductConditionBadge product={product} size="xs" />
        </div>
      </div>

      <CardContent className="p-3 space-y-2">
        {/* Product Name */}
        <h3 className="font-medium text-sm text-card-foreground line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>

        {/* Rating - only show if there are reviews */}
        {displayReviewCount > 0 && (
          <div className="flex items-center gap-1">
            <div className="flex items-center">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`h-3 w-3 ${
                    i < Math.floor(displayRating)
                      ? 'text-yellow-400 fill-yellow-400'
                      : i < displayRating
                        ? 'text-yellow-400 fill-yellow-400/50'
                        : 'text-muted-foreground/30'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {displayRating.toFixed(1)} ({displayReviewCount})
            </span>
          </div>
        )}

        {/* Price */}
        <div className="text-lg font-bold text-primary">
          {formatPrice(product.price)}
        </div>

        {/* Category */}
        <div className="text-xs text-muted-foreground">
          {product.main_category}
          {product.subcategory && ` › ${product.subcategory}`}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          <Button
            onClick={handleAddToCart}
            disabled={isAddingToCart}
            size="sm"
            className={`flex-1 text-xs ${
              isInCart
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-orange-500 hover:bg-orange-600 text-white'
            }`}
          >
            <ShoppingCart className="h-3 w-3 mr-1" />
            {isAddingToCart ? 'Updating...' : isInCart ? 'Remove from Cart' : 'Add to Cart'}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            className="text-xs border-orange-300 bg-white text-orange-600 hover:bg-orange-50 hover:border-orange-400"
            onClick={() => onViewDetails?.(product)}
          >
            <Eye className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default ChatProductCard;
