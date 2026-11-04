import { submitOrderReview } from '@/services/reviewService';
import CustomerHandover from '@/components/delivery/CustomerHandover';
import ReturnRequestPanel from '@/components/ReturnRequestPanel';
import ReturnWindowAction from '@/components/ReturnWindowAction';
// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  Eye, 
  Star, 
  ArrowLeft, 
  RotateCcw,
  AlertCircle 
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { OrderWithDetails, OrderItem } from '@/types/order';
import DeliveryTracker from '@/components/delivery/DeliveryTracker';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import TrackingCodeDisplay from '@/components/TrackingCodeDisplay';

interface OrderReturn {
  id: string;
  order_id: string;  
  reason: string;
  return_type: 'replacement' | 'exchange' | 'refund';
  customer_message?: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  created_at: string;
}

interface OrderRating {
  product_rating?: number;
  delivery_rating?: number;
  product_review_comment?: string;
  delivery_review_comment?: string;
}

const MyOrders = () => {
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OrderWithDetails | null>(null);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [orderReturns, setOrderReturns] = useState<Record<string, any>>({});
  const [returnFormData, setReturnFormData] = useState({
    reason: '',
    return_type: 'refund' as 'replacement' | 'exchange' | 'refund',
    customer_message: ''
  });
  const [orderRatings, setOrderRatings] = useState<Record<string, OrderRating>>({});
  
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.id) {
      fetchOrders();
      fetchOrderReturns();
    }
  }, [user]);

  useEffect(() => { const refresh = () => void fetchOrders(); window.addEventListener('myplug:delivery-updated', refresh); return () => window.removeEventListener('myplug:delivery-updated', refresh); }, [user?.id]);

  const fetchOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            *,
            products (
              id,
              name,
              main_image,
              return_eligible,
              return_policy_guidelines,
              return_policy_reason
            )
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error('Error fetching orders:', error);
      toast({
        title: "Error",
        description: "Failed to load your orders",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchOrderReturns = async () => {
    try {
      // Check if order_returns table exists first
      const { data, error } = await supabase
        .from('order_returns')
        .select('*')
        .eq('customer_id', user?.id)
        .limit(1);

      if (error) {
        console.error('Error fetching order returns:', error);
        // If table doesn't exist or has policy issues, just set empty returns
        setOrderReturns({});
        return;
      }
      
      // If we got here, table exists, fetch all returns
      const { data: allReturns, error: fetchError } = await supabase
        .from('order_returns')
        .select('*')
        .eq('customer_id', user?.id);

      if (fetchError) {
        console.error('Error fetching all order returns:', fetchError);
        setOrderReturns({});
        return;
      }
      
      const returnsMap: Record<string, any> = {};
      allReturns?.forEach(returnItem => {
        returnsMap[returnItem.order_id] = returnItem;
      });
      setOrderReturns(returnsMap);
    } catch (error) {
      console.error('Error fetching order returns:', error);
      setOrderReturns({});
    }
  };

  const getOrderStatus = (order: OrderWithDetails) => {
    if (['failed', 'cancelled', 'declined'].includes(order.payment_status || '') || order.status === 'failed') {
      return { label: '❌ Payment Failed', color: 'bg-red-600', icon: AlertCircle };
    }
    if (order.payment_status === 'pending' || order.status === 'pending') {
      return { label: '⚠️ Incomplete (Unpaid)', color: 'bg-amber-500', icon: Clock };
    }
    if (order.status === 'completed') {
      return { label: 'Completed', color: 'bg-green-500', icon: CheckCircle };
    } else if (order.status === 'delivered') {
      return { label: 'Delivered', color: 'bg-green-500', icon: CheckCircle };
    } else if (order.status === 'out_for_delivery') {
      return { label: 'Out for Delivery', color: 'bg-purple-500', icon: Truck };
    } else if (order.status === 'processing') {
      return { label: 'Processing', color: 'bg-blue-500', icon: Package };
    } else if (order.status === 'cancelled') {
      return { label: 'Cancelled', color: 'bg-red-500', icon: AlertCircle };
    }
    return { label: order.status, color: 'bg-gray-500', icon: Package };
  };

  const isIncompleteOrder = (order: OrderWithDetails) => {
    return ['pending', 'failed', 'cancelled', 'declined'].includes(order.payment_status || '') || order.status === 'failed' || order.status === 'pending';
  };

  const handleResumeCheckout = (order: OrderWithDetails) => {
    toast({
      title: "Resuming Checkout 💳",
      description: `Reopening checkout for Order #${order.order_number}...`
    });
    window.dispatchEvent(new CustomEvent('myplug:resume-checkout', { detail: order }));
  };

  const isReturnEligible = (order: OrderWithDetails) => {
    if (order.status !== 'delivered' || !order.actual_delivery_date) return false;
    
    const deliveryDate = new Date(order.actual_delivery_date);
    const now = new Date();
    const hoursSinceDelivery = (now.getTime() - deliveryDate.getTime()) / (1000 * 60 * 60);
    
    return hoursSinceDelivery <= 24;
  };

  const submitRating = async (orderId: string) => {
    const rating = orderRatings[orderId];
    if (!rating || !rating.product_rating || !rating.delivery_rating) {
      toast({
        title: "Error",
        description: "Please provide both product and delivery ratings",
        variant: "destructive"
      });
      return;
    }

    try {
      await submitOrderReview(orderId, {
        productRating: rating.product_rating, deliveryRating: rating.delivery_rating,
        productComment: rating.product_review_comment, deliveryComment: rating.delivery_review_comment
      });
      setSelectedOrder(previous => previous?.id === orderId ? { ...previous, ...rating } : previous);

      toast({
        title: "Rating Submitted",
        description: "Thank you for your feedback!"
      });

      fetchOrders();
    } catch (error) {
      console.error('Error submitting rating:', error);
      toast({
        title: "Error",
        description: "Failed to submit rating",
        variant: "destructive"
      });
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const returnReasons = [
    'Wrong item',
    "Don't like size",
    'Received wrong item',
    'Received broken item',
    'Product is missing from package',
    'Product quality is not as described',
    'Product is defective'
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6">
        <div className="mb-6">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/shop')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Shop
          </Button>
          <h1 className="text-3xl font-bold text-gray-900">My Orders</h1>
          <p className="text-gray-600 mt-2">Track and manage your orders</p>
        </div>

        {orders.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No Orders Yet</h3>
              <p className="text-gray-600 mb-6">You haven't placed any orders yet.</p>
              <Button onClick={() => navigate('/shop')}>
                Start Shopping
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const status = getOrderStatus(order);
              const StatusIcon = status.icon;
              const returnRequest = orderReturns[order.id];
              
              return (
                <Card key={order.id} className="overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">Order #{order.order_number}</CardTitle>
                        <p className="text-sm text-gray-600">
                          Placed on {format(new Date(order.created_at || ''), 'MMM dd, yyyy')}
                        </p>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Badge className={`${status.color} text-white`}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {status.label}
                        </Badge>
                        <span className="font-semibold text-lg">
                          {formatPrice(order.total_amount)}
                        </span>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    <div className="space-y-3">
                      {order.order_items?.map((item) => (
                        <div key={item.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                          {item.product_image && (
                            <img 
                              src={item.product_image} 
                              alt={item.product_name}
                              className="w-12 h-12 object-cover rounded"
                            />
                          )}
                          <div className="flex-1">
                            <p className="font-medium">{item.product_name}</p>
                            <p className="text-sm text-gray-600">
                              Qty: {item.quantity} × {formatPrice(item.unit_price)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <DeliveryTracker orderId={order.id} />
                    <CustomerHandover orderId={order.id} />

                    <div className="mt-4 pt-4 border-t">
                      <div className="flex flex-wrap gap-2">
                        {isIncompleteOrder(order) && (
                          <Button 
                            size="sm"
                            onClick={() => handleResumeCheckout(order)}
                            className="bg-orange-500 hover:bg-orange-600 text-white font-bold animate-pulse flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-4 h-4 mr-1" />
                            Resume Payment
                          </Button>
                        )}

                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setSelectedOrder(order)}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View Details
                        </Button>
                          
                        {['paid', 'completed'].includes(order.payment_status || '') && (
                          <ReturnWindowAction orderId={order.id} userId={user.id} onRequest={() => {
                            setSelectedOrder(order);
                            setShowReturnForm(true);
                          }} />
                        )}
                        
                        {order.status === 'delivered' && returnRequest && (
                          <Badge variant="outline" className="text-orange-600 border-orange-200">
                            Return {returnRequest.status}
                          </Badge>
                        )}
                        
                        {order.status === 'delivered' && !(order as any).product_rating && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setSelectedOrder(order)}
                          >
                            <Star className="w-4 h-4 mr-2" />
                            Rate Order
                          </Button>
                        )}
                      </div>
                      

                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Order Details Dialog */}
        <Dialog open={!!selectedOrder && !showReturnForm} onOpenChange={() => setSelectedOrder(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Order Details #{selectedOrder?.order_number}</DialogTitle>
              <DialogDescription>
                View detailed information about your order including items, tracking, and delivery status.
              </DialogDescription>
            </DialogHeader>
            {selectedOrder && (
              <div className="space-y-6">
                {/* Tracking Code Display */}
                <TrackingCodeDisplay orderId={selectedOrder.id} />
                
                <div>
                  <h3 className="font-semibold mb-3">Items</h3>
                  <div className="space-y-3">
                    {selectedOrder.order_items?.map((item) => (
                      <div key={item.id} className="p-3 border rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium">{item.product_name}</h4>
                          <span className="font-semibold">{formatPrice(item.total_price)}</span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          Quantity: {item.quantity} × {formatPrice(item.unit_price)}
                        </p>
                        
                        {/* Return Policy Info */}
                        {(item as any).products && (
                          <div className="text-xs bg-gray-50 p-2 rounded">
                            <div className="flex items-center space-x-2 mb-1">
                              <AlertCircle className="w-3 h-3" />
                              <span className="font-medium">Return Policy:</span>
                            </div>
                            {(item as any).products.return_eligible ? (
                              <div>
                                <p className="text-green-600 mb-1">✓ Eligible for return</p>
                                {(item as any).products.return_policy_guidelines && (
                                  <p className="text-gray-600">{(item as any).products.return_policy_guidelines}</p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <p className="text-red-600 mb-1">✗ Not eligible for return</p>
                                {(item as any).products.return_policy_reason && (
                                  <p className="text-gray-600">{(item as any).products.return_policy_reason}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rating Section */}
                {selectedOrder.status === 'delivered' && !(selectedOrder as any).product_rating && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3">Rate Your Experience</h3><p className="mb-3 text-sm text-muted-foreground">Product ratings apply to the products in this order. Delivery feedback appears in each store's experience reviews.</p>
                    <div className="space-y-4">
                      <div>
                        <Label>Product Rating</Label>
                        <div className="flex space-x-1 mt-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Button
                              key={star}
                              variant="ghost"
                              size="sm"
                              onClick={() => setOrderRatings(prev => ({
                                ...prev,
                                [selectedOrder.id]: {
                                  ...prev[selectedOrder.id],
                                  product_rating: star
                                }
                              }))}
                            >
                              <Star 
                                className={`w-5 h-5 ${
                                  (orderRatings[selectedOrder.id]?.product_rating || 0) >= star 
                                    ? 'fill-yellow-400 text-yellow-400' 
                                    : 'text-gray-300'
                                }`} 
                              />
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <Label>Delivery Rating</Label>
                        <div className="flex space-x-1 mt-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Button
                              key={star}
                              variant="ghost"
                              size="sm"
                              onClick={() => setOrderRatings(prev => ({
                                ...prev,
                                [selectedOrder.id]: {
                                  ...prev[selectedOrder.id],
                                  delivery_rating: star
                                }
                              }))}
                            >
                              <Star 
                                className={`w-5 h-5 ${
                                  (orderRatings[selectedOrder.id]?.delivery_rating || 0) >= star 
                                    ? 'fill-yellow-400 text-yellow-400' 
                                    : 'text-gray-300'
                                }`} 
                              />
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <Label>Product Review</Label>
                        <Textarea
                          placeholder="Tell us about the product quality..."
                          value={orderRatings[selectedOrder.id]?.product_review_comment || ''}
                          onChange={(e) => setOrderRatings(prev => ({
                            ...prev,
                            [selectedOrder.id]: {
                              ...prev[selectedOrder.id],
                              product_review_comment: e.target.value
                            }
                          }))}
                        />
                      </div>

                      <div>
                        <Label>Delivery Review</Label>
                        <Textarea
                          placeholder="How was your delivery experience..."
                          value={orderRatings[selectedOrder.id]?.delivery_review_comment || ''}
                          onChange={(e) => setOrderRatings(prev => ({
                            ...prev,
                            [selectedOrder.id]: {
                              ...prev[selectedOrder.id],
                              delivery_review_comment: e.target.value
                            }
                          }))}
                        />
                      </div>

                      <Button 
                        onClick={() => submitRating(selectedOrder.id)}
                        className="w-full"
                      >
                        Submit Rating
                      </Button>
                    </div>
                  </div>
                )}

                {(selectedOrder as any).product_rating && (
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-2">Your Review</h3>
                    <div className="bg-gray-50 p-3 rounded">
                      <div className="flex justify-between text-sm mb-2">
                        <span>Product: </span>
                        <div className="flex">
                          {Array.from({ length: (selectedOrder as any).product_rating || 0 }).map((_, i) => (
                            <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          ))}
                        </div>
                      </div>
                      <div className="flex justify-between text-sm mb-2">
                        <span>Delivery: </span>
                        <div className="flex">
                          {Array.from({ length: (selectedOrder as any).delivery_rating || 0 }).map((_, i) => (
                            <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          ))}
                        </div>
                      </div>
                      {(selectedOrder as any).product_review_comment && (
                        <p className="text-sm mt-2"><strong>Product:</strong> {(selectedOrder as any).product_review_comment}</p>
                      )}
                      {(selectedOrder as any).delivery_review_comment && (
                        <p className="text-sm mt-1"><strong>Delivery:</strong> {(selectedOrder as any).delivery_review_comment}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Return Form Dialog */}
        <Dialog open={showReturnForm} onOpenChange={setShowReturnForm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Return Request</DialogTitle>
              <DialogDescription>
                Submit a return request for your order. Please provide details about why you want to return the item.
              </DialogDescription>
            </DialogHeader>
            {selectedOrder && user && <ReturnRequestPanel orderId={selectedOrder.id} onSuccess={() => { fetchOrderReturns(); }}
              supportButton={<Button variant="outline" onClick={() => navigate('/app-support')}>Contact support</Button>} />}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default MyOrders;
