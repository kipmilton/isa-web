// @ts-nocheck
import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { OrderService } from "@/services/orderService";
import { OrderWithDetails } from "@/types/order";
import { format } from "date-fns";
import { Package, Truck, Eye, Download, Search, CheckCircle, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { generateVendorOrderPdf } from "@/utils/orderPdfGenerator";

interface VendorOrdersProps {
  vendorId: string;
}

const VendorOrders = ({ vendorId }: VendorOrdersProps) => {
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<OrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [confirmAcceptOpen, setConfirmAcceptOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [vendorPickupLocation, setVendorPickupLocation] = useState<{ county?: string; constituency?: string; ward?: string }>({});
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [deliveryByOrder, setDeliveryByOrder] = useState<Record<string, any>>({});
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchOrders();
    fetchVendorLocation();
  }, [vendorId]);

  useEffect(() => {
    filterOrders();
  }, [orders, searchTerm, statusFilter]);

  const fetchVendorLocation = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('county, constituency, ward')
        .eq('id', vendorId)
        .single();

      if (profile) {
        setVendorPickupLocation({
          county: profile.county || undefined,
          constituency: profile.constituency || undefined,
          ward: profile.ward || undefined
        });
      }
    } catch (error) {
      console.error('Error fetching vendor location:', error);
    }
  };

  const verifyVendorAuth = async () => {
    try {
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
    } catch (error) {
      console.warn('VendorOrders auth check failed:', error);
      return false;
    }
  };

  const fetchOrders = async () => {
    if (!(await verifyVendorAuth())) {
      setLoading(false);
      return;
    }

    try {
      const vendorOrders = await OrderService.getVendorOrders(vendorId);
      setOrders(vendorOrders);

      const orderIds = vendorOrders.map(o => o.id);
      if (orderIds.length) {
        const { data: deliveries } = await supabase
          .from('deliveries')
          .select('order_id,status,driver_name,driver_phone,vehicle_reg')
          .in('order_id', orderIds);
        setDeliveryByOrder(Object.fromEntries((deliveries ?? []).map((d: any) => [d.order_id, d])));
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterOrders = () => {
    let filtered = [...orders];

    if (searchTerm) {
      filtered = filtered.filter(order =>
        order.order_number?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    setFilteredOrders(filtered);
  };

  const handleAcceptOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setConfirmAcceptOpen(true);
  };

  // Vendor accepts a paid order -> starts preparing it.
  const acceptForPreparation = async (orderId: string) => {
    try {
      await supabase
        .from('orders')
        .update({ status: 'preparing', vendor_accepted_at: new Date().toISOString() })
        .eq('id', orderId);
      toast({ title: 'Order accepted', description: 'Prepare the package, then tap "Ready for Pickup".' });
      await fetchOrders();
    } catch (e: any) {
      toast({ title: 'Error', description: e?.message ?? 'Could not accept order', variant: 'destructive' });
    }
  };

  const rejectOrder = async (orderId: string) => {
    const reason = window.prompt('Why are you rejecting this order?') ?? '';
    if (!reason.trim()) return;
    try {
      await supabase
        .from('orders')
        .update({ status: 'vendor_rejected', vendor_rejection_reason: reason })
        .eq('id', orderId);
      toast({ title: 'Order rejected', description: 'Our team will follow up with the customer.' });
      await fetchOrders();
    } catch (e: any) {
      toast({ title: 'Error', description: e?.message ?? 'Could not reject order', variant: 'destructive' });
    }
  };

  // The only action that books the Little Cab rider.
  const markReadyForPickup = async (orderId: string) => {
    setDispatchingId(orderId);
    try {
      const { data, error } = await supabase.functions.invoke('little-cab-book', { body: { orderId } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: 'Rider requested', description: 'Little Cab is assigning a rider for this order.' });
      await fetchOrders();
    } catch (e: any) {
      toast({ title: 'Dispatch failed', description: e?.message ?? 'Could not request a rider', variant: 'destructive' });
    } finally {
      setDispatchingId(null);
    }
  };

  const confirmAcceptAndPackage = async () => {
    if (!selectedOrderId) return;

    try {
      await OrderService.updateOrderStatus(selectedOrderId, 'out_for_delivery');
      toast({
        title: "Order Accepted",
        description: "Order status updated to 'Out for Delivery'. Customer has been notified. Start packaging now!"
      });
      await fetchOrders();
    } catch (error) {
      console.error('Error updating order status:', error);
      toast({
        title: "Error",
        description: "Failed to update order status",
        variant: "destructive"
      });
    } finally {
      setConfirmAcceptOpen(false);
      setSelectedOrderId(null);
    }
  };

  const handleDownloadPdf = (order: OrderWithDetails) => {
    const items = (order.order_items || []).map(item => ({
      name: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      total: item.total_price,
      sku: item.product_sku
    }));

    const subtotal = items.reduce((sum, item) => sum + item.total, 0);

    generateVendorOrderPdf({
      orderId: order.id,
      orderNumber: order.order_number,
      orderDate: order.created_at ? format(new Date(order.created_at), 'MMM dd, yyyy HH:mm') : 'N/A',
      status: order.status,
      paymentStatus: order.payment_status || 'pending',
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'processing':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Processing</Badge>;
      case 'awaiting_vendor_acceptance':
        return <Badge variant="secondary" className="bg-amber-100 text-amber-800">Awaiting Acceptance</Badge>;
      case 'preparing':
        return <Badge variant="secondary" className="bg-indigo-100 text-indigo-800">Preparing</Badge>;
      case 'ready_for_pickup':
        return <Badge variant="secondary" className="bg-teal-100 text-teal-800">Ready for Pickup</Badge>;
      case 'dispatched':
      case 'driver_assigned':
        return <Badge variant="secondary" className="bg-cyan-100 text-cyan-800">Driver Assigned</Badge>;
      case 'in_transit':
        return <Badge variant="secondary" className="bg-purple-100 text-purple-800">In Transit</Badge>;
      case 'vendor_rejected':
        return <Badge variant="secondary" className="bg-red-100 text-red-800">Rejected</Badge>;
      case 'out_for_delivery':
        return <Badge variant="secondary" className="bg-purple-100 text-purple-800">Out for Delivery</Badge>;
      case 'delivered':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Delivered</Badge>;
      case 'cancelled':
        return <Badge variant="secondary" className="bg-red-100 text-red-800">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const pendingOrders = orders.filter(order => ['pending', 'awaiting_vendor_acceptance'].includes(order.status));
  const processingOrders = orders.filter(order => ['processing', 'preparing', 'ready_for_pickup'].includes(order.status));
  const completedOrders = orders.filter(order => ['delivered', 'out_for_delivery'].includes(order.status));

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading orders...</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Orders Management</h1>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">Total Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-2xl font-bold">{orders.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">Pending</CardTitle>
            <Package className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-2xl font-bold text-yellow-600">{pendingOrders.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">Processing</CardTitle>
            <Package className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-2xl font-bold text-blue-600">{processingOrders.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">Completed</CardTitle>
            <Truck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-2xl font-bold text-green-600">{completedOrders.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search by order number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="awaiting_vendor_acceptance">Awaiting Acceptance</SelectItem>
                <SelectItem value="preparing">Preparing</SelectItem>
                <SelectItem value="ready_for_pickup">Ready for Pickup</SelectItem>
                <SelectItem value="in_transit">In Transit</SelectItem>
                <SelectItem value="out_for_delivery">Out for Delivery</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">Orders ({filteredOrders.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {orders.length === 0 ? "No orders found for your products yet." : "No orders match your filters."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.order_number}</TableCell>
                      <TableCell>{order.order_items?.length || 0} items</TableCell>
                      <TableCell>{order.currency} {order.total_amount?.toLocaleString()}</TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell>
                        {order.created_at ? format(new Date(order.created_at), 'MMM dd, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/vendor-order/${order.id}`)}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadPdf(order)}
                          >
                            <Download className="w-3 h-3 mr-1" />
                            PDF
                          </Button>
                          {['awaiting_vendor_acceptance', 'paid', 'processing'].includes(order.status) && (
                            <>
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => acceptForPreparation(order.id)}
                              >
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Accept
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => rejectOrder(order.id)}>
                                Reject
                              </Button>
                            </>
                          )}
                          {order.status === 'preparing' && (
                            <Button
                              size="sm"
                              className="bg-primary"
                              disabled={dispatchingId === order.id}
                              onClick={() => markReadyForPickup(order.id)}
                            >
                              <Truck className="w-3 h-3 mr-1" />
                              {dispatchingId === order.id ? 'Requesting rider…' : 'Ready for Pickup'}
                            </Button>
                          )}
                          {deliveryByOrder[order.id] && (
                            <Badge variant="outline" className="self-center">
                              {String(deliveryByOrder[order.id].status).replace(/_/g, ' ')}
                              {deliveryByOrder[order.id].driver_name ? ` · ${deliveryByOrder[order.id].driver_name}` : ''}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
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
              The order status will change to "Out for Delivery".
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAcceptOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmAcceptAndPackage} className="bg-green-600 hover:bg-green-700">
              <CheckCircle className="w-4 h-4 mr-2" />
              Confirm & Accept Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorOrders;
