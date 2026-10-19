import VendorRiderStatus from '@/components/vendor/VendorRiderStatus';
import { useVendorOrders } from "@/hooks/useVendorOrders";
import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { OrderService } from '@/services/orderService';
import { OrderWithDetails } from '@/types/order';
import { format } from "date-fns";
import { Package, Truck, ChevronDown, Clock, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCatalogRefresh } from "@/hooks/useCatalogRefresh";
import { useBackDismiss } from "@/hooks/useBackDismiss";
import VendorOrderDetail from "./vendor/VendorOrderDetail";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

interface VendorOrdersProps {
  vendorId: string;
  theme?: "light" | "dark";
}

const VendorOrders = ({ vendorId, theme = "light" }: VendorOrdersProps) => {
  const { orderId } = useParams<{ orderId: string }>();
  const openedOrderId = useRef<string | null>(null);
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const liveOrders = useVendorOrders(vendorId);
  useEffect(() => { if (liveOrders.data) void fetchOrders(); }, [liveOrders.data]);
  const { toast } = useToast();

  const refreshRevision = useCatalogRefresh();
  const isDark = theme === "dark";

  useEffect(() => {
    if (vendorId) {
      fetchOrders();
    }
  }, [vendorId, refreshRevision]);

  useEffect(() => {
    if (!orderId) { openedOrderId.current = null; return; }
    if (loading || openedOrderId.current === orderId) return;
    openedOrderId.current = orderId;
    if (orders.some(order => order.id === orderId)) setSelectedOrderId(orderId);
    else toast({ title: "Order unavailable", description: "This order could not be found in your store.", variant: "destructive" });
  }, [orderId, orders, loading, toast]);

  const verifyVendorAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || user.id !== vendorId) {
      toast({
        title: "Access Denied",
        description: "Unauthorized access to orders.",
        variant: "destructive"
      });
      return false;
    }
    return true;
  };

  const fetchOrders = async () => {
    if (!vendorId) {
      setLoading(false);
      return;
    }
    
    if (!(await verifyVendorAuth())) {
      setLoading(false);
      return;
    }

    try {
      const vendorOrders = await OrderService.getVendorOrders(vendorId);
      setOrders(vendorOrders || []);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">Pending</span>;
      case 'paid':
      case 'awaiting_vendor_acceptance':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300">Awaiting Action</span>;
      case 'processing':
      case 'preparing':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">Preparing</span>;
      case 'ready_for_pickup':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">Ready for Pickup</span>;
      case 'driver_assigned':
      case 'out_for_delivery':
      case 'in_transit':
      case 'shipped':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300">In Transit</span>;
      case 'delivered':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-800 dark:bg-green-950/80 dark:text-green-300">Delivered</span>;
      case 'cancelled':
      case 'vendor_rejected':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300">Cancelled</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">{status}</span>;
    }
  };

  const awaitingActionOrders = orders.filter(order => ['paid', 'awaiting_vendor_acceptance', 'pending'].includes(order.status));
  const activeOrders = orders.filter(order => ['processing', 'preparing', 'ready_for_pickup', 'in_transit', 'driver_assigned', 'shipped', 'out_for_delivery'].includes(order.status));
  const completedOrders = orders.filter(order => order.status === 'delivered');

  const filteredOrders = orders.filter(order => {
    if (statusTab === "awaiting" && !['paid', 'awaiting_vendor_acceptance', 'pending'].includes(order.status)) return false;
    if (statusTab === "active" && !['processing', 'preparing', 'ready_for_pickup', 'in_transit', 'driver_assigned', 'shipped', 'out_for_delivery'].includes(order.status)) return false;
    if (statusTab === "completed" && order.status !== 'delivered') return false;
    if (statusTab === "cancelled" && !['cancelled', 'vendor_rejected'].includes(order.status)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const num = (order.order_number || '').toLowerCase();
      const name = `${(order.user as any)?.first_name || ''} ${(order.user as any)?.last_name || ''}`.toLowerCase();
      return num.includes(q) || name.includes(q);
    }
    return true;
  });

  useBackDismiss(!!selectedOrderId, () => setSelectedOrderId(null), 10);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading orders...</p>
      </div>
    );
  }


  return (
    <div className="space-y-6">
      {!selectedOrderId && <VendorRiderStatus />}
      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Orders</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <Package className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">{orders.length}</p>
        </div>

        <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Awaiting Action</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-50 dark:bg-orange-950/60" style={{ color: ORANGE }}>
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-extrabold" style={{ color: ORANGE }}>{awaitingActionOrders.length}</p>
        </div>

        <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">In Progress</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Package className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-extrabold text-blue-600 dark:text-blue-400">{activeOrders.length}</p>
        </div>

        <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Delivered</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/60" style={{ color: TEAL }}>
              <Truck className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-extrabold" style={{ color: TEAL }}>{completedOrders.length}</p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="rounded-2xl p-4 border bg-white dark:bg-[#1F1911] border-slate-200/80 dark:border-[#3A2F20] shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-1.5 pb-1 sm:pb-0">
            {[
              { id: "all", label: "All Orders" },
              { id: "awaiting", label: `Awaiting (${awaitingActionOrders.length})` },
              { id: "active", label: "In Progress" },
              { id: "completed", label: "Delivered" },
              { id: "cancelled", label: "Cancelled" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusTab(tab.id)}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition"
                style={{
                  backgroundColor: statusTab === tab.id ? ORANGE : (isDark ? "#2A2218" : "#F3EDE4"),
                  color: statusTab === tab.id ? "white" : (isDark ? "#F7F1E8" : "#1F1B16")
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative min-w-0 sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by order #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full pl-8 pr-4 py-1.5 text-xs border bg-slate-50 dark:bg-[#151109] border-slate-200 dark:border-[#3A2F20] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
          </div>
        </div>

        {/* Orders List / Table */}
        {filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
            <Package className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-medium">No orders found matching this filter.</p>
          </div>
        ) : (
          <div className="space-y-3 min-w-0">
            {filteredOrders.map(order => {
              const expanded = selectedOrderId === order.id;
              const items = (order.items || []).filter(item => item.vendor_id === vendorId);
              return (
                <section key={order.id} className="min-w-0 rounded-xl border border-slate-200 dark:border-[#3A2F20] p-3 sm:p-4">
                  <button type="button" aria-expanded={expanded} aria-controls={`vendor-order-${order.id}`}
                    onClick={() => setSelectedOrderId(expanded ? null : order.id)}
                    className="w-full text-left space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sm break-all">#{order.order_number || order.id.slice(0, 8)}</span>
                      {getStatusBadge(order.status)}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span>{items.reduce((sum, item) => sum + item.quantity, 0)} items</span>
                      <span className="font-bold text-right text-orange-600">KSh {Number(order.total_amount).toLocaleString()}</span>
                      <span>{format(new Date(order.created_at), 'MMM dd, yyyy')}</span>
                      <span className="flex items-center justify-end gap-1">{expanded ? 'Hide details' : 'Details'}<ChevronDown className={`h-4 w-4 shrink-0 ${expanded ? 'rotate-180' : ''}`} /></span>
                    </div>
                    {order.is_gift && <p className="text-xs font-bold text-orange-600">Gift packaging requested</p>}
                  </button>
                  {expanded && <div id={`vendor-order-${order.id}`} className="mt-4 border-t pt-4 min-w-0">
                    <VendorOrderDetail orderId={order.id} vendorId={vendorId} onBack={() => setSelectedOrderId(null)} onUpdated={fetchOrders} embedded />
                  </div>}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorOrders;
