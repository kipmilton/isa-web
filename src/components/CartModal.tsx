// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { X, Trash2, ShoppingCart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { OrderService } from "@/services/orderService";
import { CartItemWithProduct } from "@/types/order";
import CheckoutModal from "./CheckoutModal";
import { useUISound } from "@/contexts/SoundContext";
import { groupCartItems, cartSubtotal, remainingCartItems } from "@/lib/cartGroups";
import EnhancedShareButton from "@/components/sharing/EnhancedShareButton";

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  cartItems?: CartItemWithProduct[];
  onRemoveFromCart?: (productId: string) => void;
  onUpdateQuantity?: (cartItemId: string, quantity: number) => void;
}

const CartModal = ({ isOpen, onClose, user, onRemoveFromCart, onUpdateQuantity }: CartModalProps) => {
  const [cartItems, setCartItems] = useState<CartItemWithProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [checkoutItems, setCheckoutItems] = useState<CartItemWithProduct[]>([]);
  const [busy, setBusy] = useState(false);
  const mutationLock = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const { toast } = useToast();
  const playCheckoutOpen = useUISound("checkout_open");

  useEffect(() => {
    if (isOpen && user) {
      loadCartItems();
    }
  }, [isOpen, user]);

  const loadCartItems = async () => {
    try {
      setIsLoading(true);
      setLoadError(false);
      const items = await OrderService.getCartItems(user.id);
      setCartItems(items);
    } catch (error) {
      setLoadError(true);
      console.error('Error loading cart items:', error);
      toast({
        title: "Error",
        description: "Failed to load cart items.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFromCart = async (cartItemId: string) => {
    if (mutationLock.current || showCheckout) return;
    mutationLock.current = true;
    setBusy(true);
    try {
      await OrderService.removeFromCart(cartItemId);
      setCartItems(prev => prev.filter(item => item.id !== cartItemId));
      toast({
        title: "Removed from cart",
        description: "Item has been removed from your cart.",
      });
    } catch (error) {
      console.error('Error removing from cart:', error);
      toast({
        title: "Error",
        description: "Failed to remove item from cart.",
        variant: "destructive",
      });
    } finally { mutationLock.current = false; setBusy(false); window.dispatchEvent(new Event('myplug-collections-changed')); }
  };

  const handleUpdateQuantity = async (cartItemId: string, quantity: number) => {
    if (quantity < 1 || mutationLock.current || showCheckout) return;
    mutationLock.current = true;
    setBusy(true);
    try {
      await OrderService.updateCartItem(cartItemId, quantity);
      setCartItems(prev => prev.map(item => 
        item.id === cartItemId ? { ...item, quantity } : item
      ));
    } catch (error) {
      console.error('Error updating quantity:', error);
      toast({
        title: "Error",
        description: "Failed to update quantity.",
        variant: "destructive",
      });
    } finally { mutationLock.current = false; setBusy(false); window.dispatchEvent(new Event('myplug-collections-changed')); }
  };

  const handleCheckout = (items: CartItemWithProduct[] = cartItems) => {
    if (!items.length || mutationLock.current) return;
    setCheckoutItems(items.map(item => ({ ...item, product: { ...item.product } })));
    setShowCheckout(true);
    try { playCheckoutOpen(); } catch {}
  };

  const handleOrderComplete = async () => {
    try {
      await OrderService.clearCartItems(checkoutItems.map(item => item.id));
      setCartItems(items => remainingCartItems(items, checkoutItems));
      window.dispatchEvent(new Event('myplug-collections-changed'));
    } catch (error) {
      console.error('Error clearing purchased cart items:', error);
      toast({ title: "Order placed; cart could not be updated", description: "Check My Orders before paying for these items again.", variant: "destructive" });
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  const total = cartItems.reduce((sum, item) => {
    const price = item?.product?.price || 0;
    const quantity = item?.quantity || 1;
    return sum + (price * quantity);
  }, 0);

  if (!isOpen) return null;

  return (
    <>
      {!showCheckout && <div role="dialog" aria-modal="true" aria-label="Shopping cart" className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50">
        <Card className="w-full max-w-2xl bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 max-h-[95dvh] sm:max-h-[90dvh] overflow-y-auto rounded-2xl">
          <CardHeader className="relative border-b border-gray-200 dark:border-slate-700 p-4 sm:p-6">
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
            <CardTitle className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center justify-between">
              <div className="flex items-center">
                <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 mr-2" />
                Shopping Cart ({cartItems.length})
              </div>
              {cartItems.length > 0 && (
                <EnhancedShareButton
                  contentType="cart"
                  contentId={user?.id || ''}
                  contentTitle="My Cart"
                  contentData={cartItems}
                  variant="outline"
                  size="sm"
                />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 sm:p-6">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-gray-500 dark:text-gray-400 mt-2">MyPlug is loading your cart...</p>
              </div>
            ) : loadError ? (<div role="alert" className="py-10 text-center"><p className="mb-4">Could not load your cart.</p><Button onClick={loadCartItems}>Try again</Button></div>) : cartItems.length === 0 ? (
              <div className="text-center py-8">
                <ShoppingCart className="w-12 h-12 sm:w-16 sm:h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <p className="text-gray-500 dark:text-gray-400 mb-4">Your cart is empty</p>
                <Button onClick={onClose} variant="outline">
                  Continue Shopping
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-3 sm:space-y-4 mb-6">
                  {groupCartItems(cartItems).map(group => (
                    <section key={group.name} aria-label={`${group.name} cart group`} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 p-4">
                        <div className="min-w-0"><h3 className="break-words font-semibold text-stone-900">{group.name}</h3><p className="mt-1 text-sm text-stone-500">{group.items.reduce((sum, item) => sum + item.quantity, 0)} items - {formatPrice(cartSubtotal(group.items))}</p></div>
                        <Button variant="outline" disabled={busy} onClick={() => handleCheckout(group.items)} aria-label={`Checkout ${group.name} group`} className="rounded-xl">Checkout group</Button>
                      </div>
                      <div className="space-y-2 p-2 sm:p-3">
                  {group.items.map((item) => (
                    <div key={item.id} className="flex flex-col sm:flex-row sm:items-center space-y-3 sm:space-y-0 sm:space-x-4 p-3 sm:p-4 border border-gray-200 dark:border-slate-600 rounded-lg bg-gray-50 dark:bg-slate-700">
                      <div className="flex items-center space-x-3 sm:space-x-4">
                        <img
                          src={item?.product?.main_image || '/placeholder.svg'}
                          alt={item?.product?.name || 'Product'}
                          className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-base truncate">{item?.product?.name || 'Unknown Product'}</h4>
                          {item?.cart_name && (
                            <p className="text-xs sm:text-sm text-orange-600 dark:text-orange-400">Cart: {item.cart_name}</p>
                          )}
                          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">{item?.product?.category || 'Uncategorized'}</p>
                          <p className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">{formatPrice(item?.product?.price || 0)}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end space-x-2 sm:space-x-4">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                            disabled={busy || item.quantity <= 1}
                            className="w-8 h-8 p-0"
                          >
                            -
                          </Button>
                          <span className="w-8 text-center text-gray-900 dark:text-white text-sm sm:text-base">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                            disabled={busy || item.quantity >= (item?.product?.stock_quantity ?? 0)}
                            className="w-8 h-8 p-0"
                          >
                            +
                          </Button>
                        </div>
                        <div className="text-right">
                          <p className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                            {formatPrice((item?.product?.price || 0) * item.quantity)}
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            aria-label={`Remove ${item.product?.name}`}
                            onClick={() => handleRemoveFromCart(item.id)}
                            className="text-red-500 hover:text-red-700 dark:hover:text-red-400 w-8 h-8"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                      </div>
                    </section>
                  ))}
                </div>
                <div className="border-t border-gray-200 dark:border-slate-600 pt-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">All groups: {formatPrice(total)}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
                    <Button 
                      onClick={onClose} 
                      variant="outline" 
                      className="flex-1"
                    >
                      Continue Shopping
                    </Button>
                    <Button 
                      onClick={() => handleCheckout(cartItems)}
                      className="flex-1 bg-[#263c35] hover:bg-[#354f45] text-white"
                      disabled={busy || cartItems.length === 0}
                    >
                      Checkout all groups
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>}
      {showCheckout && (
        <CheckoutModal
          isOpen={showCheckout}
          onClose={() => {
            setShowCheckout(false);
            if (cartItems.length === 0) {
              onClose();
            }
          }}
          user={user}
          cartItems={checkoutItems}
          onOrderComplete={handleOrderComplete}
        />
      )}
    </>
  );
};

export default CartModal; 
