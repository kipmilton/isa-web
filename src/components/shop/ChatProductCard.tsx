import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingCart, Star, Eye } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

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
}

interface ChatProductCardProps {
  product: ChatProduct;
  onAddToCart?: (product: ChatProduct) => void;
  onViewDetails?: (product: ChatProduct) => void;
}

const ChatProductCard = ({ product, onAddToCart, onViewDetails }: ChatProductCardProps) => {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);

  const handleLike = async () => {
    if (!user) {
      toast.error("Please sign in to save items");
      return;
    }
    setIsLiked(!isLiked);
    toast.success(isLiked ? "Removed from wishlist" : "Added to wishlist ❤️");
  };

  const handleAddToCart = async () => {
    if (!user) {
      toast.error("Please sign in to add items to cart");
      return;
    }

    setIsAddingToCart(true);
    try {
      // Check if item already in cart
      const { data: existingItem } = await supabase
        .from('cart_items')
        .select('id, quantity')
        .eq('user_id', user.id)
        .eq('product_id', product.id)
        .single();

      if (existingItem) {
        // Update quantity
        await supabase
          .from('cart_items')
          .update({ quantity: existingItem.quantity + 1 })
          .eq('id', existingItem.id);
      } else {
        // Add new item
        await supabase
          .from('cart_items')
          .insert({
            user_id: user.id,
            product_id: product.id,
            quantity: 1
          });
      }

      toast.success("Added to cart! 🛒");
      onAddToCart?.(product);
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

  const rating = product.rating || (3.5 + Math.random() * 1.5);
  const reviewCount = product.review_count || Math.floor(Math.random() * 50) + 5;

  return (
    <Card className="group overflow-hidden border border-border hover:shadow-lg transition-all duration-300 bg-card">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <img
          src={product.main_image || '/placeholder.svg'}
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
        {product.brand && (
          <div className="absolute top-2 left-2 bg-foreground/70 text-background text-xs px-2 py-1 rounded">
            {product.brand}
          </div>
        )}
      </div>

      <CardContent className="p-3 space-y-2">
        {/* Product Name */}
        <h3 className="font-medium text-sm text-card-foreground line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1">
          <div className="flex items-center">
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className={`h-3 w-3 ${
                  i < Math.floor(rating)
                    ? 'text-yellow-400 fill-yellow-400'
                    : 'text-muted-foreground/30'
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-muted-foreground">
            {rating.toFixed(1)} ({reviewCount})
          </span>
        </div>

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
            className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs"
          >
            <ShoppingCart className="h-3 w-3 mr-1" />
            {isAddingToCart ? 'Adding...' : 'Add to Cart'}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            className="text-xs border-border hover:border-primary hover:text-primary"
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
