import VendorRiderStatus from '@/components/vendor/VendorRiderStatus';
import { VendorRecipientSummary } from "@/components/vendor/VendorRecipientSummary";
import { useVendorAcceptance } from "@/hooks/useVendorAcceptance";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { OrderService } from "@/services/orderService";
import { DeliveryService } from "@/services/deliveryService";
import { OrderWithDetails } from "@/types/order";
import { format } from "date-fns";
import { ArrowLeft, Package, Truck, Check, X, Download } from "lucide-react";
import { useCatalogRefresh } from "@/hooks/useCatalogRefresh";
import { useToast } from "@/hooks/use-toast";

import { downloadVendorOrder } from "@/services/vendorOrderDownload";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

interface VendorOrderDetailProps {
  orderId: string;
  vendorId: string;
  onBack: () => void;
  embedded?: boolean;
  onUpdated?: () => void;
  theme?: "light" | "dark";
}

const VendorOrderDetail = ({ orderId, vendorId, onBack, embedded = false, onUpdated }: VendorOrderDetailProps) => {
  const [order, setOrder] = useState<OrderWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [acting, setActing] = useState(false);
  const refreshRevision = useCatalogRefresh();
  const { toast } = useToast();
  const acceptance = useVendorAcceptance();

  useEffect(() => {
    if (orderId && vendorId) {
      fetchOrderDetails();
    }
  }, [orderId, vendorId, refreshRevision]);

  const fetchOrderDetails = async () => {
    try {
      const orderDetails = (await OrderService.getVendorOrders(vendorId)).find(item => item.id === orderId);
      if (!orderDetails) throw new Error("Order unavailable");
      setOrder(orderDetails);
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

  const handleAcceptOrder = async () => {
    if (!acceptance.canAccept) return;
    setActing(true);
    try {
      await DeliveryService.acceptVendorOrder(orderId);
      toast({
        title: "Order Accepted",
        description: "Start packaging. MyPlug will arrange delivery and follow up if a courier cannot be booked.",
      });
      await fetchOrderDetails();
      onUpdated?.();
    } catch (error) {
      toast({
        title: "Error",
        description: (error as Error).message || "Failed to accept order",
        variant: "destructive"
      });
    } finally { setActing(false); }
  };

  const handleDeclineOrder = async () => {
    setActing(true);
    try {
      await DeliveryService.acceptVendorOrder(orderId, 'reject');
      toast({
        title: "Order Declined",
        description: "Your parcel was declined. MyPlug will assist the customer.",
        variant: "destructive"
      });
      await fetchOrderDetails();
      onUpdated?.();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to decline order",
        variant: "destructive"
      });
    } finally { setActing(false); }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center py-12 text-slate-500 dark:text-slate-400">
        <p className="text-sm font-semibold">Order not found</p>
        <Button onClick={onBack} variant="outline" className="mt-4 rounded-xl text-xs">
          Back to orders
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 min-w-0 break-words">
      {/* Header */}
      {!embedded && <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-[#3A2F20] pb-4">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onBack}
            className="rounded-full h-9 w-9 bg-slate-100 dark:bg-[#1F1911] border border-slate-200 dark:border-[#3A2F20]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Order #{order.order_number || order.id.slice(0, 8)}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Placed on {order.created_at ? format(new Date(order.created_at), 'MMMM dd, yyyy') : 'N/A'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-orange-100 dark:bg-orange-950/80 text-orange-800 dark:text-orange-300 capitalize">
          {order.status.replace('_', ' ')}
        </span>
      </div>

      }
      {order.is_gift && <div className="rounded-xl bg-orange-50 dark:bg-orange-950/30 p-3 text-sm font-semibold text-orange-700 dark:text-orange-300">Package this order as a gift.</div>}

      <Button variant="outline" disabled={downloading} className="w-full sm:w-auto" onClick={async () => {
        setDownloading(true);
        try { await downloadVendorOrder(order, vendorId); }
        catch { toast({ title: "Download not completed", description: "Please try downloading the order again.", variant: "destructive" }); }
        finally { setDownloading(false); }
      }}>
        <Download className="h-4 w-4 mr-2" />{downloading ? 'Preparing download...' : 'Download order PDF'}
      </Button>

      {!acceptance.canAccept && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{acceptance.reason}</p>}
      <VendorRiderStatus orderId={order.id} />
          <VendorRecipientSummary order={order} />

      {/* Action Bar */}
      {order.booking_state !== 'verification_pending' && ['pending', 'paid', 'awaiting_vendor_acceptance'].includes(order.status) && (
        <div className="rounded-2xl p-4 border bg-orange-50/60 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/40 flex flex-col sm:flex-row gap-2.5">
          <Button 
            disabled={acting || !acceptance.canAccept}
            title={acceptance.reason}
            onClick={handleAcceptOrder} 
            className="flex-1 rounded-xl text-xs font-bold text-white h-10 shadow-sm"
            style={{ backgroundColor: ORANGE }}
          >
            <Check className="h-4 w-4 mr-1.5" /> Accept
          </Button>
          <Button 
            disabled={acting}
            onClick={handleDeclineOrder} 
            variant="outline" 
            className="flex-1 rounded-xl text-xs font-semibold text-red-600 border-red-200 dark:border-red-900/60 hover:bg-red-50 h-10"
          >
            <X className="h-4 w-4 mr-1.5" /> Decline Order
          </Button>
        </div>
      )}

      {order.booking_state && <p className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-xs">
        {order.booking_state === 'verification_pending' ? 'MyPlug is verifying this existing order before automatic dispatch can begin.' : ['queued','processing','submitted'].includes(order.booking_state) ? 'Your order is accepted. MyPlug is automatically arranging the courier.' :
         ['needs_review','blocked'].includes(order.booking_state) ? 'MyPlug is resolving a courier booking issue. No further dispatch action is needed from you.' :
         order.booking_state === 'booked' ? 'Courier booked. Prepare the parcel for collection.' :
         order.booking_state === 'pickup' ? 'Accepted for customer pickup.' : 'Delivery is arranged automatically after you accept.'}
      </p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Order Items */}
        <div className="rounded-2xl p-4 sm:p-5 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Package className="h-4 w-4 text-orange-500" />
            Order Items
          </div>

          <div className="space-y-3 divide-y divide-slate-100 dark:divide-[#2D2316]">
            {order.items?.filter(item => item.vendor_id === vendorId).map((item: any) => (
              <div key={item.id} className="flex gap-3.5 pt-3 first:pt-0">
                {item.product_image ? (
                  <img 
                    src={item.product_image} 
                    alt={item.product_name}
                    className="w-14 h-14 object-cover rounded-xl border border-slate-200/80 dark:border-[#3A2F20] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                    <Package className="h-6 w-6" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-xs text-slate-900 dark:text-white break-words">{item.product_name}</p>
                  {(() => {
                    const attrs = item.selected_attributes || (item as any)?.selected_attributes;
                    const parts: string[] = [];
                    if (attrs?.size || item.selected_size) parts.push(`Size: ${attrs?.size || item.selected_size}`);
                    if (attrs?.color || item.selected_color) parts.push(`Color: ${attrs?.color || item.selected_color}`);
                    if (attrs?.style || item.selected_style) parts.push(`Style: ${attrs?.style || item.selected_style}`);
                    const variantText = parts.join(' · ');
                    return variantText ? (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-[10px] font-bold text-orange-700 dark:text-orange-300 border border-orange-200/60 dark:border-orange-900/40">
                        {variantText}
                      </span>
                    ) : null;
                  })()}
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Quantity: {item.quantity}</p>
                  <p className="text-xs font-bold mt-1" style={{ color: ORANGE }}>KSh {Number(item.total_price).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200/80 dark:border-[#3A2F20] pt-3 flex justify-between items-center">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Total Amount:</span>
            <span className="text-sm font-extrabold" style={{ color: ORANGE }}>
              KSh {Number(order.total_amount).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Fulfillment Info */}
        <div className="rounded-2xl p-4 sm:p-5 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Truck className="h-4 w-4 text-emerald-500" />
            Fulfillment Info
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-[11px] font-semibold text-slate-400">Delivery Management</p>
              <p className="font-bold text-slate-900 dark:text-white mt-0.5">MyPlug Doorstep Delivery</p>
            </div>

            <div className="p-3 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 text-[11px] text-orange-800 dark:text-orange-300 leading-relaxed">
              Package your items securely. Once ready, click <strong>Accept</strong> and a MyPlug rider will come to collect them.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VendorOrderDetail;
