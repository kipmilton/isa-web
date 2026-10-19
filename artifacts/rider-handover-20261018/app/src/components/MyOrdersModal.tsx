import CustomerHandover from '@/components/delivery/CustomerHandover';
import { useState, useEffect } from "react";
import { 
  X, 
  Package, 
  Search, 
  Truck, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  RotateCcw, 
  ChevronDown, 
  ShoppingBag,
  Calendar
} from "lucide-react";
import { OrderService } from "@/services/orderService";
import { OrderWithDetails } from "@/types/order";
import { useCurrency } from "@/hooks/useCurrency";
import { useToast } from "@/hooks/use-toast";
import { useBackDismiss } from "@/hooks/useBackDismiss";
import { ReturnRequestForm } from "@/components/ReturnRequestForm";
import { OrderDetails } from "@/components/OrderDetails";
import ReturnWindowAction from "@/components/ReturnWindowAction";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface MyOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onBrowseProducts?: () => void;
}

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

export default function MyOrdersModal({ isOpen, onClose, user, onBrowseProducts }: MyOrdersModalProps) {
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<OrderWithDetails | null>(null);

  const [returnOrder, setReturnOrder] = useState<OrderWithDetails | null>(null);
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && user?.id) {
      loadOrders();
    }
  }, [isOpen, user]);

  useEffect(() => { const refresh = () => void loadOrders(false); window.addEventListener('myplug:delivery-updated', refresh); return () => window.removeEventListener('myplug:delivery-updated', refresh); }, [user?.id]);

  const loadOrders = async (showLoading = true) => {
    if (!user?.id) return;
    if (showLoading) setLoading(true);
    try {
      const data = await OrderService.getUserOrders(user.id);
      setOrders(data || []);
    } catch (error: any) {
      toast({
        title: "Failed to load orders",
        description: error.message || "Please try again later.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useBackDismiss(isOpen && !!selectedOrder && !returnOrder, () => setSelectedOrder(null), 110);

  if (!isOpen) return null;

  const filteredOrders = orders.filter(order => {
    const matchesSearch = 
      order.order_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.items?.some(item => item.product_name?.toLowerCase().includes(searchQuery.toLowerCase()));

    if (statusFilter === "all") return matchesSearch;
    return matchesSearch && order.status?.toLowerCase() === statusFilter.toLowerCase();
  });

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case "delivered":
        return {
          label: "Delivered",
          className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30",
          icon: CheckCircle
        };
      case "shipped":
      case "in_transit":
        return {
          label: "In Transit",
          className: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30",
          icon: Truck
        };
      case "processing":
      case "preparing":
        return {
          label: "Processing",
          className: "bg-orange-500/15 text-[#FF6A00] border border-orange-500/30",
          icon: Package
        };
      case "paid":
      case "confirmed":
        return {
          label: "Confirmed",
          className: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border border-teal-500/30",
          icon: CheckCircle
        };
      case "cancelled":
        return {
          label: "Cancelled",
          className: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30",
          icon: AlertCircle
        };
      default:
        return {
          label: "Pending",
          className: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
          icon: Clock
        };
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end animate-in fade-in duration-200">
      <div 
        className="fixed inset-x-0 top-12 sm:top-16 bottom-0 z-50 flex flex-col mx-auto w-full max-w-3xl bg-white dark:bg-[#151109] rounded-t-[2rem] shadow-2xl border-t border-x border-slate-200 dark:border-[#3A2F20] overflow-hidden animate-in slide-in-from-bottom duration-300"
      >
        {/* Header Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#2A2216] bg-white/95 dark:bg-[#151109]/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-orange-500/10 text-[#FF6A00]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F7F1E8]">My Orders</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E7D6B]">{orders.length} total orders recorded</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-[#251E14] text-slate-500 hover:text-slate-900 dark:text-[#B8A896] dark:hover:text-[#F7F1E8] transition hover:scale-105"
            aria-label="Close Orders"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filters & Search */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-[#2A2216] space-y-3 bg-slate-50/50 dark:bg-[#19140D]/50">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-[#8E7D6B]" />
            <input
              type="text"
              placeholder="Search by order # or item name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-[#3A2F20] bg-white dark:bg-[#1E170E] pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#F7F1E8] placeholder-slate-400 dark:placeholder-[#8E7D6B] focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/40 transition"
            />
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            {["all", "pending", "processing", "shipped", "delivered", "cancelled"].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`capitalize whitespace-nowrap rounded-xl px-3 py-1.5 font-bold transition ${
                  statusFilter === status
                    ? "bg-[#FF6A00] text-white shadow-sm"
                    : "bg-white dark:bg-[#1E170E] text-slate-600 dark:text-[#B8A896] hover:bg-slate-100 dark:hover:bg-[#2A2216] border border-slate-200/80 dark:border-[#3A2F20]"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <div className="h-8 w-8 rounded-full border-3 border-[#FF6A00] border-t-transparent animate-spin" />
              <p className="text-xs text-slate-400 dark:text-[#8E7D6B]">Loading your orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-orange-500/10 dark:bg-[#2A1E11] text-[#FF6A00]">
                <Package className="h-8 w-8 stroke-[1.5]" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-[#F7F1E8]">No orders found</h3>
              <p className="text-xs text-slate-500 dark:text-[#8E7D6B] max-w-xs">
                {searchQuery || statusFilter !== "all" 
                  ? "Try changing your search term or filter status."
                  : "You haven't placed any orders yet. Start exploring our verified vendors!"}
              </p>
              {onBrowseProducts && (
                <button
                  onClick={() => { onClose(); onBrowseProducts(); }}
                  className="mt-2 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:opacity-90"
                  style={{ backgroundColor: ORANGE }}
                >
                  <ShoppingBag className="h-4 w-4" />
                  Explore Products
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const badge = getStatusBadge(order.status);
                const BadgeIcon = badge.icon;
                const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                });

                return (
                  <div
                    key={order.id}
                    className="rounded-3xl border border-slate-200/90 dark:border-[#3A2F20] bg-white dark:bg-[#1A140B] p-4 sm:p-5 shadow-sm hover:shadow-md transition space-y-3.5"
                  >
                    {/* Top Row: Order #, Date, Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#2A2216] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-slate-900 dark:text-[#F7F1E8]">
                            #{order.order_number || order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <span className="text-[10px] rounded-full bg-slate-100 dark:bg-[#251E14] text-slate-600 dark:text-[#B8A896] px-2 py-0.5 font-semibold capitalize">
                            {order.fulfillment_method === 'pickup' ? 'Vendor Pickup' : 'Delivery'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 dark:text-[#8E7D6B] mt-0.5 flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formattedDate}
                        </p>
                      </div>

                      <div className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${badge.className}`}>
                        <BadgeIcon className="h-3 w-3" />
                        {badge.label}
                      </div>
                    </div>

                    {/* Order Items Preview */}
                    <div className="space-y-2">
                      {order.items?.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.product_image ? (
                              <img 
                                src={item.product_image} 
                                alt={item.product_name} 
                                className="h-10 w-10 rounded-xl object-cover border border-slate-100 dark:border-[#2A2216] shrink-0" 
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#251E14] text-slate-400 shrink-0">
                                <Package className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 dark:text-[#E8DDD0] truncate">
                                {item.product_name}
                              </p>
                              <p className="text-[11px] text-slate-400 dark:text-[#8E7D6B]">
                                Qty: {item.quantity} × {formatPrice(item.unit_price)}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-slate-900 dark:text-[#F7F1E8] shrink-0">
                            {formatPrice(item.total_price || (item.unit_price * item.quantity))}
                          </span>
                        </div>
                      ))}
                    </div>

                    <CustomerHandover orderId={order.id} />

                    {/* Bottom Summary & Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-[#2A2216] pt-3">
                      <div>
                        <span className="text-[11px] text-slate-400 dark:text-[#8E7D6B]">Total Amount: </span>
                        <span className="text-sm font-extrabold" style={{ color: ORANGE }}>
                          {formatPrice(order.total_amount)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {['paid', 'completed'].includes(order.payment_status || '') && (
                          <ReturnWindowAction orderId={order.id} onRequest={() => setReturnOrder(order)} />
                        )}


                        <button
                          aria-expanded={selectedOrder?.id === order.id}
                          aria-controls={`order-details-${order.id}`}
                          onClick={() => setSelectedOrder(selectedOrder?.id === order.id ? null : order)}
                          className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
                          style={{ backgroundColor: TEAL }}
                        >
                          <ChevronDown className={`h-3 w-3 transition-transform ${selectedOrder?.id === order.id ? "rotate-180" : ""}`} />
                          {selectedOrder?.id === order.id ? "Hide details" : "Details"}
                        </button>
                      </div>
                    </div>
                    {selectedOrder?.id === order.id && (
                      <div id={`order-details-${order.id}`} className="border-t pt-4">
                        <OrderDetails order={order} canReturn={false} onReturnRequest={() => setReturnOrder(order)} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Return Request Form */}
      {returnOrder && (
        <Dialog open onOpenChange={(open) => { if (!open) setReturnOrder(null); }}>
          <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl border-slate-200 p-5 sm:p-6 dark:border-[#3A2F20] dark:bg-[#151109]">
            <DialogHeader><DialogTitle>Request return</DialogTitle></DialogHeader>
            <ReturnRequestForm
              order={returnOrder}
              onSuccess={() => {
                loadOrders();
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
