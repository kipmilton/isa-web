import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Truck, 
  Package, 
  MapPin, 
  Calendar, 
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  ExternalLink
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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
  updated_at: string;
  order?: {
    id: string;
    order_number: string;
    total_amount: number;
    items?: Array<{
      product_name: string;
      quantity: number;
      unit_price: number;
    }>;
  };
}

interface MyShippingProps {
  user: any;
}

const MyShipping = ({ user }: MyShippingProps) => {
  const [shippingRecords, setShippingRecords] = useState<ShippingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadShippingRecords();
    }
  }, [user]);

  const loadShippingRecords = async () => {
    try {
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select('id')
        .eq('user_id', user.id);

      if (ordersError) {
        console.error('Error loading orders:', ordersError);
        setShippingRecords([]);
        return;
      }

      if (!orders || orders.length === 0) {
        setShippingRecords([]);
        setLoading(false);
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
            items:order_items (
              product_name,
              quantity,
              unit_price
            )
          )
        `)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading shipping records:', error);
        return;
      }

      const transformedData: ShippingRecord[] = (data || []).map((record: any) => ({
        id: record.id,
        order_id: record.order_id,
        carrier: record.carrier,
        tracking_number: record.tracking_number,
        tracking_url: record.tracking_url,
        status: record.status,
        shipping_method: record.shipping_method,
        estimated_delivery_date: record.estimated_delivery_date,
        actual_delivery_date: record.actual_delivery_date,
        created_at: record.created_at,
        updated_at: record.updated_at,
        order: record.order
      }));

      setShippingRecords(transformedData);
    } catch (error) {
      console.error('Error loading shipping data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'delivered':
        return <CheckCircle className="w-5 h-5 text-emerald-500" />;
      case 'in_transit':
      case 'shipped':
        return <Truck className="w-5 h-5 text-blue-500" />;
      case 'processing':
        return <Package className="w-5 h-5 text-amber-500" />;
      case 'cancelled':
        return <XCircle className="w-5 h-5 text-rose-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-slate-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'delivered':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';
      case 'in_transit':
      case 'shipped':
        return 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20';
      case 'processing':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20';
      case 'cancelled':
        return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20';
      default:
        return 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
    }
  };

  const formatStatus = (status: string) => {
    return status.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3">
        <div className="w-8 h-8 border-3 border-[#FF6A00] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading shipping records...</p>
      </div>
    );
  }

  if (shippingRecords.length === 0) {
    return (
      <Card className="border border-slate-200 dark:border-border bg-white dark:bg-card shadow-sm">
        <CardContent className="text-center py-12 px-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-orange-500/10 dark:bg-orange-950/40 text-[#FF6A00] flex items-center justify-center mx-auto">
            <Truck className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground">No Shipping Records Yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
              Your delivery history and active rider shipments will show up here once you place an order.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#FF6A00] text-white flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-foreground">My Shipping History</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Track packages and rider delivery details</p>
          </div>
        </div>
        <Badge variant="outline" className="text-xs font-semibold text-[#FF6A00] border-[#FF6A00]/30">
          {shippingRecords.length} {shippingRecords.length === 1 ? 'Shipment' : 'Shipments'}
        </Badge>
      </div>

      {/* Shipping Records List */}
      <div className="space-y-4">
        {shippingRecords.map((record) => (
          <Card key={record.id} className="border border-slate-200 dark:border-border bg-white dark:bg-card shadow-sm hover:shadow-md transition-shadow overflow-hidden">
            <CardContent className="p-5 space-y-4">
              {/* Header Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-border/60">
                <div className="flex items-center gap-3">
                  {getStatusIcon(record.status)}
                  <div>
                    <span className="text-base font-bold text-slate-900 dark:text-foreground">
                      Order #{record.order?.order_number || record.order_id.slice(-8)}
                    </span>
                    {record.tracking_number && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        Tracking: {record.tracking_number}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={`text-xs px-2.5 py-1 font-semibold border ${getStatusBadge(record.status)}`}>
                    {formatStatus(record.status)}
                  </Badge>
                  {record.tracking_url && (
                    <a 
                      href={record.tracking_url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-xs text-[#FF6A00] hover:underline flex items-center gap-1 font-medium ml-1"
                    >
                      Track <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Order Items Preview */}
              {record.order && (
                <div className="rounded-lg bg-slate-50 dark:bg-muted/40 p-3.5 space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>Items ({record.order.items?.length || 0})</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-foreground">
                      KES {record.order.total_amount.toLocaleString()}
                    </span>
                  </div>

                  {record.order.items && record.order.items.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {record.order.items.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                          <span className="truncate max-w-[220px]">{item.product_name} × {item.quantity}</span>
                          <span className="font-medium">KES {(item.unit_price * item.quantity).toLocaleString()}</span>
                        </div>
                      ))}
                      {record.order.items.length > 3 && (
                        <p className="text-[11px] text-[#FF6A00] font-medium pt-1">
                          +{record.order.items.length - 3} more items
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Shipping Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Carrier: <strong className="text-slate-900 dark:text-foreground font-semibold">{record.carrier || 'Rider Delivery'}</strong></span>
                </div>

                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Order Date: <strong className="text-slate-900 dark:text-foreground font-semibold">{new Date(record.created_at).toLocaleDateString()}</strong></span>
                </div>

                {record.estimated_delivery_date && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 sm:col-span-2">
                    <Clock className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400 shrink-0" />
                    <span>
                      {record.status === 'delivered' ? 'Delivered on: ' : 'Estimated delivery: '}
                      <strong className="text-slate-900 dark:text-foreground font-semibold">
                        {new Date(record.actual_delivery_date || record.estimated_delivery_date).toLocaleDateString()}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default MyShipping;