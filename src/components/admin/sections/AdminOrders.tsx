// @ts-nocheck
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Search, Filter, Eye, Package, User, MapPin, Download, Phone, Mail, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { generateAdminOrderPdf } from "@/utils/orderPdfGenerator";
import { OrderService } from "@/services/orderService";

const AdminOrders = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [orderDetailsOpen, setOrderDetailsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    filterOrders();
  }, [orders, searchTerm, statusFilter, paymentStatusFilter]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            product_name,
            quantity,
            unit_price,
            total_price,
            product_id,
            product_sku,
            vendor_id
          ),
          profiles!orders_user_id_fkey (
            first_name,
            last_name,
            email,
            phone_number,
            county,
            constituency,
            ward
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch vendor info for each order
      const ordersWithVendors = await Promise.all((data || []).map(async (order) => {
        const vendorIds = [...new Set(order.order_items?.map((item: any) => item.vendor_id).filter(Boolean))];
        let vendorInfo = null;

        if (vendorIds.length > 0) {
          const { data: vendors } = await supabase
            .from('profiles')
            .select('id, first_name, last_name, brand_name, email, phone_number, county, constituency, ward')
            .in('id', vendorIds);

          if (vendors && vendors.length > 0) {
            vendorInfo = vendors.map(v => ({
              id: v.id,
              name: v.brand_name || `${v.first_name || ''} ${v.last_name || ''}`.trim() || 'Unknown Vendor',
              email: v.email,
              phone: v.phone_number,
              pickupLocation: {
                county: v.county || undefined,
                constituency: v.constituency || undefined,
                ward: v.ward || undefined
              }
            }));
          }
        }

        return { ...order, vendorInfo };
      }));

      setOrders(ordersWithVendors);
    } catch (error) {
      console.error('Error fetching orders:', error);
      const message = error instanceof Error ? error.message : error?.message || 'Unknown database error';
      setFetchError(message);
      toast({
        title: "Error",
        description: `Failed to fetch orders: ${message}`,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const filterOrders = () => {
    let filtered = [...orders];

    if (searchTerm) {
      filtered = filtered.filter(order =>
        order.order_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.profiles?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.profiles?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.profiles?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    if (paymentStatusFilter !== "all") {
      if (paymentStatusFilter === "incomplete") {
        filtered = filtered.filter(order => !['completed', 'paid'].includes(order.payment_status));
      } else if (paymentStatusFilter === "completed") {
        filtered = filtered.filter(order => ['completed', 'paid'].includes(order.payment_status));
      } else if (paymentStatusFilter === "failed") {
        filtered = filtered.filter(order => ['failed', 'cancelled', 'declined'].includes(order.payment_status) || order.status === 'failed');
      } else if (paymentStatusFilter === "pending") {
        filtered = filtered.filter(order => order.payment_status === 'pending' && order.status !== 'failed');
      } else {
        filtered = filtered.filter(order => order.payment_status === paymentStatusFilter);
      }
    }

    setFilteredOrders(filtered);
  };

  const handleOrderStatusUpdate = async (orderId: string, newStatus: string) => {
    try {
      await OrderService.updateOrderStatus(orderId, newStatus);

      toast({
        title: "Order Status Updated",
        description: `Order status has been updated to ${newStatus}. Customer has been notified.`
      });

      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev: any) => ({ ...prev, status: newStatus }));
      }
    } catch (error) {
      console.error('Error updating order status:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to update order status",
        variant: "destructive"
      });
    }
  };

  const handleDownloadPdf = (order: any) => {
    const items = (order.order_items || []).map((item: any) => ({
      name: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      total: item.total_price || item.unit_price * item.quantity,
      sku: item.product_sku
    }));

    const subtotal = items.reduce((sum: number, item: any) => sum + item.total, 0);
    const customerName = order.profiles?.first_name && order.profiles?.last_name
      ? `${order.profiles.first_name} ${order.profiles.last_name}`
      : order.customer_email?.split('@')[0] || 'Customer';

    generateAdminOrderPdf({
      orderId: order.id,
      orderNumber: order.order_number || order.id?.slice(0, 8),
      orderDate: order.created_at ? format(new Date(order.created_at), 'MMM dd, yyyy HH:mm') : 'N/A',
      status: order.status,
      paymentStatus: order.payment_status || 'pending',
      items,
      subtotal,
      deliveryFee: order.delivery_fee || order.shipping_amount || 0,
      totalAmount: order.total_amount,
      packagingGuidelines: order.packaging_guidelines,
      customerRequests: order.customer_additional_requests || order.notes,
      customerName,
      customerEmail: order.profiles?.email || order.customer_email,
      customerPhone: order.profiles?.phone_number || order.customer_phone,
      deliveryAddress: order.delivery_location_address || order.notes,
      deliveryLocation: {
        county: order.profiles?.county,
        constituency: order.profiles?.constituency,
        ward: order.profiles?.ward
      },
      vendorInfo: order.vendorInfo?.[0],
      paymentMethod: order.payment_method
    });
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'completed':
      case 'delivered':
        return 'default';
      case 'pending':
        return 'secondary';
      case 'processing':
        return 'outline';
      case 'out_for_delivery':
        return 'default';
      case 'failed':
      case 'cancelled':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'out_for_delivery':
        return 'bg-purple-100 text-purple-800';
      case 'delivered':
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return '';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0).replace('KSh', 'KSh ');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-lg">Loading orders...</div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <Card role="alert">
        <CardHeader><CardTitle>Orders could not be loaded</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p>The database request failed. Order totals are unavailable.</p>
          <p className="text-sm text-destructive">{fetchError}</p>
          <Button onClick={fetchOrders}>Retry loading orders</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Order Management</h1>
        <p className="text-muted-foreground mt-2">View and manage all platform orders (vendors only see paid orders)</p>
        <Button variant="outline" className="mt-3" onClick={fetchOrders}>Refresh orders</Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setPaymentStatusFilter("all"); setStatusFilter("all"); }}>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Total Created Orders</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1">{orders.length}</h3>
            <p className="text-xs text-slate-500 mt-1">All platform checkouts</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow bg-emerald-50/50 border-emerald-200" onClick={() => { setPaymentStatusFilter("completed"); setStatusFilter("all"); }}>
          <CardContent className="pt-6">
            <p className="text-sm font-semibold text-emerald-700">✅ Paid Orders (Vendor Visible)</p>
            <h3 className="text-2xl font-bold text-emerald-800 mt-1">
              {orders.filter(o => ['completed', 'paid'].includes(o.payment_status)).length}
            </h3>
            <p className="text-xs text-emerald-600 mt-1">Successfully completed checkouts</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow bg-red-50/50 border-red-200" onClick={() => { setPaymentStatusFilter("failed"); setStatusFilter("all"); }}>
          <CardContent className="pt-6">
            <p className="text-sm font-semibold text-red-700">❌ Failed Payment Attempts</p>
            <h3 className="text-2xl font-bold text-red-800 mt-1">
              {orders.filter(o => ['failed', 'cancelled', 'declined'].includes(o.payment_status) || o.status === 'failed').length}
            </h3>
            <p className="text-xs text-red-600 mt-1">Checkout failed / payment not completed</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow bg-amber-50/50 border-amber-200" onClick={() => { setPaymentStatusFilter("pending"); setStatusFilter("all"); }}>
          <CardContent className="pt-6">
            <p className="text-sm font-semibold text-amber-700">⏳ Pending Payment</p>
            <h3 className="text-2xl font-bold text-amber-800 mt-1">
              {orders.filter(o => o.payment_status === 'pending' && o.status !== 'failed').length}
            </h3>
            <p className="text-xs text-amber-600 mt-1">Awaiting checkout payment</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search orders..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Order Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="out_for_delivery">Out for Delivery</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Payment Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payments</SelectItem>
                <SelectItem value="completed">✅ Complete (Paid)</SelectItem>
                <SelectItem value="incomplete">⚠️ Incomplete (Unpaid)</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
                setPaymentStatusFilter("all");
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            All Orders ({filteredOrders.length} of {orders.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    {order.order_number || order.id?.slice(0, 8)}
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {order.profiles?.first_name && order.profiles?.last_name 
                          ? `${order.profiles.first_name} ${order.profiles.last_name}`
                          : order.customer_email?.split('@')[0] || 'N/A'
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {order.profiles?.email || order.customer_email || 'N/A'}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="font-bold">{formatCurrency(order.total_amount)}</span>
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadgeClass(order.payment_status || 'pending')}>
                      {order.payment_status || 'pending'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadgeClass(order.status)}>
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {order.created_at 
                      ? format(new Date(order.created_at), 'MMM dd, yyyy')
                      : 'N/A'
                    }
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedOrder(order);
                          setOrderDetailsOpen(true);
                        }}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadPdf(order)}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      {order.status === 'pending' && order.payment_status === 'completed' && (
                        <Button
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={() => handleOrderStatusUpdate(order.id, 'processing')}
                        >
                          Process
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          
          {filteredOrders.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              {orders.length === 0 ? "No orders found" : "No orders match your filters"}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Order Details Dialog */}
      <Dialog open={orderDetailsOpen} onOpenChange={setOrderDetailsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Order Details - {selectedOrder?.order_number}</DialogTitle>
            <DialogDescription>
              Complete order information including customer and vendor details
            </DialogDescription>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-6">
              {/* Status Actions */}
              <div className="flex flex-wrap gap-2 p-4 bg-muted rounded-lg">
                <span className="font-medium mr-2">Update Status:</span>
                {selectedOrder.payment_status !== 'completed' && (
                  <Badge variant="destructive">Payment not completed — status updates disabled</Badge>
                )}
                {selectedOrder.payment_status === 'completed' && selectedOrder.status === 'pending' && (
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleOrderStatusUpdate(selectedOrder.id, 'processing')}
                  >
                    Process Order
                  </Button>
                )}
                {selectedOrder.payment_status === 'completed' && selectedOrder.status === 'processing' && (
                  <Button
                    size="sm"
                    className="bg-purple-600 hover:bg-purple-700"
                    onClick={() => handleOrderStatusUpdate(selectedOrder.id, 'out_for_delivery')}
                  >
                    Mark Out for Delivery
                  </Button>
                )}
                {selectedOrder.payment_status === 'completed' && selectedOrder.status === 'out_for_delivery' && (
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => handleOrderStatusUpdate(selectedOrder.id, 'delivered')}
                  >
                    Mark Delivered
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadPdf(selectedOrder)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download PDF
                </Button>
              </div>

              {/* Order & Customer Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">Order Information</span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Order Number:</span>
                      <span className="font-medium">{selectedOrder.order_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Date:</span>
                      <span className="font-medium">
                        {selectedOrder.created_at 
                          ? format(new Date(selectedOrder.created_at), 'MMM dd, yyyy HH:mm')
                          : 'N/A'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge className={getStatusBadgeClass(selectedOrder.status)}>
                        {selectedOrder.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Payment:</span>
                      <Badge className={getStatusBadgeClass(selectedOrder.payment_status || 'pending')}>
                        {selectedOrder.payment_status || 'pending'}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Method:</span>
                      <span className="font-medium">{selectedOrder.payment_method || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">Customer Information</span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Name:</span>
                      <span className="font-medium">
                        {selectedOrder.profiles?.first_name && selectedOrder.profiles?.last_name 
                          ? `${selectedOrder.profiles.first_name} ${selectedOrder.profiles.last_name}`
                          : 'Not provided'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Mail className="w-3 h-3" /> Email:
                      </span>
                      <span className="font-medium">{selectedOrder.profiles?.email || selectedOrder.customer_email || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3" /> Phone:
                      </span>
                      <span className="font-medium">{selectedOrder.profiles?.phone_number || selectedOrder.customer_phone || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Delivery Address - Full details for admin */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-blue-800">Delivery Address</span>
                </div>
                <p className="text-sm text-blue-700">
                  {selectedOrder.delivery_location_address || selectedOrder.notes || 'Not provided'}
                </p>
                {(selectedOrder.profiles?.county || selectedOrder.profiles?.constituency) && (
                  <p className="text-xs text-blue-600 mt-1">
                    Location: {[
                      selectedOrder.profiles?.county,
                      selectedOrder.profiles?.constituency,
                      selectedOrder.profiles?.ward
                    ].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>

              {/* Vendor Information */}
              {selectedOrder.vendorInfo && selectedOrder.vendorInfo.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Store className="w-4 h-4 text-orange-600" />
                    <span className="font-semibold text-orange-800">Vendor Information</span>
                  </div>
                  {selectedOrder.vendorInfo.map((vendor: any, index: number) => (
                    <div key={index} className="text-sm text-orange-700 space-y-1">
                      <p><strong>Name:</strong> {vendor.name}</p>
                      {vendor.email && <p><strong>Email:</strong> {vendor.email}</p>}
                      {vendor.phone && <p><strong>Phone:</strong> {vendor.phone}</p>}
                      {vendor.pickupLocation && (
                        <p><strong>Pickup Location:</strong> {[vendor.pickupLocation.county, vendor.pickupLocation.constituency, vendor.pickupLocation.ward].filter(Boolean).join(', ') || 'Not set'}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Order Items */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">Order Items</span>
                </div>
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedOrder.order_items?.map((item: any, index: number) => (
                        <TableRow key={index}>
                          <TableCell className="font-medium">{item.product_name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{item.product_sku || '-'}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{formatCurrency(item.unit_price)}</TableCell>
                          <TableCell>{formatCurrency(item.total_price || item.unit_price * item.quantity)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Special Requests */}
              {(selectedOrder.packaging_guidelines || selectedOrder.customer_additional_requests || selectedOrder.notes) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <h4 className="font-semibold text-amber-800 mb-2">Special Requests / Notes</h4>
                  {selectedOrder.packaging_guidelines && (
                    <p className="text-sm text-amber-700 mb-1">
                      <strong>Packaging:</strong> {selectedOrder.packaging_guidelines}
                    </p>
                  )}
                  {selectedOrder.customer_additional_requests && (
                    <p className="text-sm text-amber-700 mb-1">
                      <strong>Requests:</strong> {selectedOrder.customer_additional_requests}
                    </p>
                  )}
                  {selectedOrder.notes && !selectedOrder.customer_additional_requests && (
                    <p className="text-sm text-amber-700">
                      <strong>Notes:</strong> {selectedOrder.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Order Total */}
              <div className="flex justify-end">
                <div className="text-right space-y-2 bg-muted p-4 rounded-lg">
                  <div className="flex justify-between gap-8 text-sm">
                    <span>Subtotal:</span>
                    <span>{formatCurrency(selectedOrder.subtotal || selectedOrder.total_amount - (selectedOrder.delivery_fee || 0))}</span>
                  </div>
                  <div className="flex justify-between gap-8 text-sm">
                    <span>Delivery:</span>
                    <span>{formatCurrency(selectedOrder.delivery_fee || selectedOrder.shipping_amount || 0)}</span>
                  </div>
                  <div className="flex justify-between gap-8 text-lg font-bold border-t pt-2">
                    <span>Total:</span>
                    <span>{formatCurrency(selectedOrder.total_amount)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminOrders;
