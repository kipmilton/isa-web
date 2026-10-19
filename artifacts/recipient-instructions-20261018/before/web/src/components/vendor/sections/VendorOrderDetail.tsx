// @ts-nocheck
import { useVendorAcceptance } from "@/hooks/useVendorAcceptance";
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, Package, CheckCircle, Download, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { generateVendorOrderPdf } from '@/utils/orderPdfGenerator';
import { OrderService } from '@/services/orderService';
import { DeliveryService } from '@/services/deliveryService';

interface OrderDetail {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  total_amount: number;
  customer_email: string;
  customer_phone: string;
  packaging_guidelines: string;
  customer_additional_requests: string;
  shipping_amount: number;
  created_at: string;
  order_items: any[];
}

const VendorOrderDetail = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const acceptance = useVendorAcceptance();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [vendorId, setVendorId] = useState<string>('');
  const [vendorPickupLocation, setVendorPickupLocation] = useState<{ county?: string; constituency?: string; ward?: string }>({});
  const [confirmAcceptOpen, setConfirmAcceptOpen] = useState(false);

  useEffect(() => {
    fetchOrderDetails();
    getCurrentVendor();
  }, [orderId]);

  const getCurrentVendor = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setVendorId(user.id);
      
      // Fetch vendor location
      const { data: profile } = await supabase
        .from('profiles')
        .select('county, constituency, ward')
        .eq('id', user.id)
        .single();

      if (profile) {
        setVendorPickupLocation({
          county: profile.county || undefined,
          constituency: profile.constituency || undefined,
          ward: profile.ward || undefined
        });
      }
    } catch (error) {
      console.warn('VendorOrderDetail auth check failed:', error);
    }
  };

  const fetchOrderDetails = async () => {
    try {
      const orders = await OrderService.getVendorOrders(vendorId);
      const data = orders.find((row) => row.id === orderId) || null;
      setOrder(data);
    } catch (error) {
      console.error('Error fetching order details:', error);
      toast({
        title: "Error",
        description: "Failed to load order details",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptOrder = () => {
    setConfirmAcceptOpen(true);
  };

  const confirmAcceptAndPackage = async () => {
    try {
      await DeliveryService.acceptVendorOrder(orderId!);

      toast({
        title: "Order Accepted",
        description: "Start packaging. Delivery will be arranged for this parcel."
      });

      fetchOrderDetails();
    } catch (error) {
      console.error('Error updating order status:', error);
      toast({
        title: "Error",
        description: "Failed to update order status",
        variant: "destructive"
      });
    } finally {
      setConfirmAcceptOpen(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!order) return;

    const items = (order.order_items || []).map((item: any) => ({
      name: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      total: item.total_price,
      sku: item.product_sku || item.products?.sku
    }));

    const subtotal = items.reduce((sum, item) => sum + item.total, 0);

    generateVendorOrderPdf({
      orderId: order.id,
      orderNumber: order.order_number,
      orderDate: order.created_at ? format(new Date(order.created_at), 'MMM dd, yyyy HH:mm') : 'N/A',
      status: order.status,
      paymentStatus: order.payment_status || 'paid',
      items,
      subtotal,
      deliveryFee: order.shipping_amount || 0,
      totalAmount: order.total_amount,
      packagingGuidelines: order.packaging_guidelines,
      customerRequests: order.customer_additional_requests,
      pickupLocation: vendorPickupLocation,
      customerName: order.customer_email?.split('@')[0] || 'Customer'
    });
  };

  if (loading) {
    return <div className="text-center py-8">Loading order details...</div>;
  }

  if (!order) {
    return <div className="text-center py-8">Order not found</div>;
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge className="bg-yellow-500">Pending</Badge>;
      case 'processing':
        return <Badge className="bg-blue-500">Processing</Badge>;
      case 'out_for_delivery':
        return <Badge className="bg-purple-500">Out for Delivery</Badge>;
      case 'delivered':
        return <Badge className="bg-green-500">Delivered</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Orders
        </Button>
        <Button variant="outline" onClick={handleDownloadPdf}>
          <Download className="w-4 h-4 mr-2" />
          Download PDF
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Order #{order.order_number}</CardTitle>
            {getStatusBadge(order.status)}
          </div>
          <p className="text-sm text-muted-foreground">
            Placed on {format(new Date(order.created_at), 'MMM dd, yyyy HH:mm')}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Customer Info - Limited for vendor privacy */}
          <div>
            <h3 className="font-semibold mb-2">Customer Information</h3>
            <div className="text-sm space-y-1 text-muted-foreground">
              <p>Customer Name: {order.customer_email?.split('@')[0] || 'Customer'}</p>
              {/* Note: Vendor does NOT see customer address or full contact details */}
            </div>
          </div>

          {/* Pickup Location */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-600" />
              Your Pickup Location
            </h3>
            <p className="text-sm text-orange-700">{[vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(', ') || 'Location not set'}</p>
          </div>

          {/* Order Items */}
          <div>
            <h3 className="font-semibold mb-2">Order Items</h3>
            <div className="space-y-2">
              {order.order_items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 p-3 border rounded-lg">
                  {item.products?.main_image && (
                    <img
                      src={item.products.main_image}
                      alt={item.product_name}
                      className="w-16 h-16 object-cover rounded"
                    />
                  )}
                  <div className="flex-1">
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-sm text-muted-foreground">
                      Qty: {item.quantity} × {formatPrice(item.unit_price)}
                    </p>
                    {item.product_sku && (
                      <p className="text-xs text-muted-foreground">SKU: {item.product_sku}</p>
                    )}
                  </div>
                  <p className="font-semibold">{formatPrice(item.total_price)}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Packaging Guidelines */}
          {order.packaging_guidelines && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" />
                Packaging Guidelines
              </h3>
              <p className="text-sm text-blue-700">{order.packaging_guidelines}</p>
            </div>
          )}

          {/* Customer Order Notes & Delivery Inquiries */}
          {(order.notes || order.customer_additional_requests) && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h3 className="font-semibold text-amber-900 text-sm mb-1">Customer Notes / Delivery Inquiry</h3>
              <p className="text-sm text-amber-800">{order.notes || order.customer_additional_requests}</p>
            </div>
          )}

          {/* Actions - Only Accept, no Decline */}
          {['awaiting_vendor_acceptance', 'processing', 'paid'].includes(order.status) && (
            <div className="pt-4">
              <Button 
                disabled={!acceptance.canAccept}
                title={acceptance.reason}
                onClick={handleAcceptOrder} 
                className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Accept & Start Packaging
              </Button>
              <p className="text-xs text-center text-amber-700 mt-2">
                {acceptance.reason}
              </p>
            </div>
          )}

          <div className="pt-4 border-t">
            <div className="flex justify-between text-sm text-muted-foreground mb-2">
              <span>Subtotal</span>
              <span>{formatPrice(order.total_amount - (order.shipping_amount || 0))}</span>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground mb-2">
              <span>Delivery Fee</span>
              <span>{formatPrice(order.shipping_amount || 0)}</span>
            </div>
            <div className="flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span>{formatPrice(order.total_amount)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Confirm Accept Modal */}
      <Dialog open={confirmAcceptOpen} onOpenChange={setConfirmAcceptOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Pickup Location</DialogTitle>
            <DialogDescription>
              Please confirm your pickup location before accepting this order.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="w-5 h-5 text-orange-600" />
                <span className="font-semibold text-orange-800">Pickup Location</span>
              </div>
              <p className="text-sm text-orange-700">{[vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(', ') || 'Location not set'}</p>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              By confirming, you agree that the delivery personnel will pick up the order from this location.
              Acceptance starts preparation and records the delivery request.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAcceptOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!acceptance.canAccept} onClick={confirmAcceptAndPackage} className="bg-green-600 hover:bg-green-700">
              <CheckCircle className="w-4 h-4 mr-2" />
              Confirm & Accept Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorOrderDetail;
