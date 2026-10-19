import { useState, useEffect } from "react";
import { 
  X, 
  Truck, 
  Package, 
  MapPin, 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Copy, 
  Check,
  ExternalLink,
  ChevronRight
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";
import { useToast } from "@/hooks/use-toast";

interface MyShippingModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
}

interface ShippingRecord {
  id: string;
  order_id: string;
  carrier: string;
  tracking_number?: string;
  tracking_url?: string;
  status: string;
  shipping_method: string;
  estimated_delivery_date?: string;
  actual_delivery_date?: string;
  created_at: string;
  order?: {
    id: string;
    order_number: string;
    total_amount: number;
    shipping_address?: any;
    items?: Array<{
      product_name: string;
      quantity: number;
      unit_price: number;
    }>;
  };
}

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

export default function MyShippingModal({ isOpen, onClose, user }: MyShippingModalProps) {
  const [shippingRecords, setShippingRecords] = useState<ShippingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { formatPrice } = useCurrency();
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && user?.id) {
      loadShippingRecords();
    }
  }, [isOpen, user]);

  const loadShippingRecords = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select('id')
        .eq('user_id', user.id);

      if (ordersError || !orders || orders.length === 0) {
        setShippingRecords([]);
        return;
      }

      const orderIds = orders.map(o => o.id);

      const { data, error } = await supabase
        .from('shipping')
        .select(`
          *,
          order:orders (
            id,
            order_number,
            total_amount,
            shipping_address,
            items:order_items (
              product_name,
              quantity,
              unit_price
            )
          )
        `)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setShippingRecords(data as any[]);
      }
    } catch (error) {
      console.error("Error loading shipping data:", error);
    } finally {
      setLoading(false);
    }
  };

  const copyTrackingNumber = (trackingNum: string, recordId: string) => {
    navigator.clipboard.writeText(trackingNum);
    setCopiedId(recordId);
    toast({
      title: "Tracking Number Copied",
      description: trackingNum
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end animate-in fade-in duration-200">
      <div 
        className="fixed inset-x-0 top-12 sm:top-16 bottom-0 z-50 flex flex-col mx-auto w-full max-w-3xl bg-white dark:bg-[#151109] rounded-t-[2rem] shadow-2xl border-t border-x border-slate-200 dark:border-[#3A2F20] overflow-hidden animate-in slide-in-from-bottom duration-300"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#2A2216] bg-white/95 dark:bg-[#151109]/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F7F1E8]">My Shipping</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E7D6B]">Track shipments & rider deliveries</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-[#251E14] text-slate-500 hover:text-slate-900 dark:text-[#B8A896] dark:hover:text-[#F7F1E8] transition hover:scale-105"
            aria-label="Close Shipping"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <div className="h-8 w-8 rounded-full border-3 border-[#FF6A00] border-t-transparent animate-spin" />
              <p className="text-xs text-slate-400 dark:text-[#8E7D6B]">Loading shipping records...</p>
            </div>
          ) : shippingRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-500/10 dark:bg-[#122336] text-blue-500">
                <Truck className="h-8 w-8 stroke-[1.5]" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-[#F7F1E8]">No Shipments Yet</h3>
              <p className="text-xs text-slate-500 dark:text-[#8E7D6B] max-w-xs">
                Your delivery tracking and shipping receipts will appear here once an order is dispatched.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {shippingRecords.map((record) => {
                const isDelivered = record.status?.toLowerCase() === 'delivered';
                const isInTransit = ['in_transit', 'shipped', 'out_for_delivery'].includes(record.status?.toLowerCase());

                return (
                  <div 
                    key={record.id}
                    className="rounded-3xl border border-slate-200/80 dark:border-[#3A2F20] bg-white dark:bg-[#1A140B] p-5 shadow-sm space-y-4"
                  >
                    {/* Header: Carrier & Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#2A2216] pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#251E14] text-[#FF6A00]">
                          <Package className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-[#F7F1E8] capitalize">
                            {record.carrier?.replace(/_/g, ' ') || 'MyPlug Logistics'}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-[#8E7D6B]">
                            Order #{record.order?.order_number || record.order_id?.slice(0, 8)}
                          </p>
                        </div>
                      </div>

                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                        isDelivered 
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                          : isInTransit
                            ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                      }`}>
                        {isDelivered ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {record.status?.replace(/_/g, ' ').toUpperCase() || 'PROCESSING'}
                      </span>
                    </div>

                    {/* Tracking Info & Estimated Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {record.tracking_number && (
                        <div className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-[#251E14] px-3.5 py-2.5 border border-slate-100 dark:border-[#3A2F20]">
                          <div>
                            <span className="text-[10px] text-slate-400 dark:text-[#8E7D6B] block">Tracking Code</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-[#E8DDD0]">{record.tracking_number}</span>
                          </div>
                          <button
                            onClick={() => copyTrackingNumber(record.tracking_number!, record.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                            title="Copy code"
                          >
                            {copiedId === record.id ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                          </button>
                        </div>
                      )}

                      <div className="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-[#251E14] px-3.5 py-2.5 border border-slate-100 dark:border-[#3A2F20]">
                        <Calendar className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 dark:text-[#8E7D6B] block">Estimated Delivery</span>
                          <span className="font-semibold text-slate-800 dark:text-[#E8DDD0]">
                            {record.estimated_delivery_date 
                              ? new Date(record.estimated_delivery_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                              : '2-4 business days'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Step Timeline Indicator */}
                    <div className="pt-2">
                      <div className="relative flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-[#8E7D6B]">
                        <div className="flex flex-col items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <div className="h-3 w-3 rounded-full bg-emerald-500" />
                          <span>Placed</span>
                        </div>
                        <div className={`flex flex-col items-center gap-1 ${isInTransit || isDelivered ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                          <div className={`h-3 w-3 rounded-full ${isInTransit || isDelivered ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#3A2F20]'}`} />
                          <span>In Transit</span>
                        </div>
                        <div className={`flex flex-col items-center gap-1 ${isDelivered ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                          <div className={`h-3 w-3 rounded-full ${isDelivered ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#3A2F20]'}`} />
                          <span>Delivered</span>
                        </div>
                      </div>
                    </div>

                    {/* Order Items Preview */}
                    {record.order?.items && record.order.items.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-[#2A2216] pt-3 text-xs space-y-1 text-slate-600 dark:text-[#B8A896]">
                        <p className="font-semibold text-slate-800 dark:text-[#E8DDD0]">Order Items:</p>
                        {record.order.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>{it.product_name} × {it.quantity}</span>
                            <span className="font-semibold">{formatPrice(it.unit_price * it.quantity)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
