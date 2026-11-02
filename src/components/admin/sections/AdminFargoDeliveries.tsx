import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { 
  Truck, 
  MapPin, 
  CheckCircle2, 
  Clock, 
  Search, 
  ExternalLink, 
  Phone, 
  Package, 
  User, 
  Copy, 
  AlertCircle 
} from 'lucide-react';

export default function AdminFargoDeliveries() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [waybillRef, setWaybillRef] = useState('');
  const [trackingLink, setTrackingLink] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('driver_assigned');
  const [auditNote, setAuditNote] = useState('');
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const loadFargoOrders = async () => {
    setLoading(true);
    try {
      // 1. Fetch estimates where courier_provider is 'fargo'
      const { data: estData, error: estErr } = await (supabase as any)
        .from('delivery_estimates')
        .select(`
          id,
          order_id,
          vendor_id,
          customer_id,
          fee_kes,
          pickup_address,
          dropoff_address,
          shipping_destination,
          dhl_quote,
          created_at
        `)
        .eq('courier_provider', 'fargo')
        .order('created_at', { ascending: false });

      if (estErr) throw estErr;
      if (!estData || estData.length === 0) {
        setOrders([]);
        setLoading(false);
        return;
      }

      const orderIds = Array.from(new Set(estData.map((e: any) => e.order_id).filter(Boolean)));
      if (orderIds.length === 0) {
        setOrders([]);
        setLoading(false);
        return;
      }

      // 2. Fetch full order records
      const { data: ordersData, error: ordErr } = await (supabase as any)
        .from('orders')
        .select(`
          id,
          order_number,
          user_id,
          status,
          payment_status,
          total_amount,
          created_at,
          customer_name,
          customer_phone,
          recipient_name,
          delivery_location_address,
          order_items (
            product_name,
            quantity,
            vendor_id
          )
        `)
        .in('id', orderIds)
        .order('created_at', { ascending: false });

      if (ordErr) throw ordErr;

      // 3. Fetch fulfillments for vendor acceptance
      const { data: fulData } = await (supabase as any)
        .from('vendor_fulfillments')
        .select('order_id, vendor_id, acceptance, booking_state, parcel_status')
        .in('order_id', orderIds);

      // 4. Fetch deliveries to check existing bookings
      const { data: delData } = await (supabase as any)
        .from('deliveries')
        .select('id, order_id, vendor_id, status, courier_provider, courier_reference, tracking_url')
        .in('order_id', orderIds);

      // 5. Fetch profiles for vendor details
      const vendorIds = Array.from(new Set(estData.map((e: any) => e.vendor_id).filter(Boolean)));
      const { data: vendorProfiles } = await (supabase as any)
        .from('profiles')
        .select('id, first_name, last_name, company, phone_number')
        .in('id', vendorIds);

      // Combine rows
      const combined = estData.map((est: any) => {
        const order = ordersData?.find((o: any) => o.id === est.order_id);
        const fulfillment = fulData?.find(
          (f: any) => f.order_id === est.order_id && f.vendor_id === est.vendor_id
        );
        const delivery = delData?.find(
          (d: any) => d.order_id === est.order_id && d.vendor_id === est.vendor_id
        );
        const vendor = vendorProfiles?.find((v: any) => v.id === est.vendor_id);
        const items = order?.order_items?.filter((it: any) => it.vendor_id === est.vendor_id) || [];

        return {
          estimate: est,
          order,
          fulfillment,
          delivery,
          vendor,
          items,
        };
      });

      setOrders(combined);
    } catch (err: any) {
      console.error('Error loading Fargo orders:', err);
      toast({
        title: 'Error loading Fargo deliveries',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFargoOrders();
    const timer = setInterval(() => void loadFargoOrders(), 30000);
    return () => clearInterval(timer);
  }, []);

  const openBookingModal = (row: any) => {
    setSelectedOrder(row);
    setWaybillRef(row.delivery?.courier_reference || '');
    setTrackingLink(row.delivery?.tracking_url || '');
    setDeliveryStatus(row.delivery?.status || 'in_transit');
    setAuditNote('');
    setBookingModalOpen(true);
  };

  const handleSaveFargoBooking = async () => {
    if (!selectedOrder) return;
    if (!waybillRef.trim()) {
      toast({ title: 'Waybill Reference Required', description: 'Enter the Fargo consignment / waybill number.', variant: 'destructive' });
      return;
    }
    if (!auditNote.trim()) {
      toast({ title: 'Audit Note Required', description: 'Please add a brief note about the booking.', variant: 'destructive' });
      return;
    }

    setBusy(true);
    try {
      const { error } = await (supabase as any).rpc('admin_delivery_record_codes', {
        p_order_id: selectedOrder.order.id,
        p_vendor_id: selectedOrder.estimate.vendor_id,
        p_provider: 'fargo',
        p_reference: waybillRef.trim(),
        p_tracking_url: trackingLink.trim() || `https://www.fargocourier.co.ke/tracking?waybill=${encodeURIComponent(waybillRef.trim())}`,
        p_status: deliveryStatus,
        p_note: auditNote.trim(),
        p_reconciled: true,
      });

      if (error) throw error;

      toast({
        title: 'Fargo Booking Saved!',
        description: `Waybill ${waybillRef.trim()} linked. Customer can now track their delivery.`,
      });

      setBookingModalOpen(false);
      void loadFargoOrders();
    } catch (err: any) {
      toast({
        title: 'Could not record Fargo booking',
        description: err.message || 'Error occurred while saving.',
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredOrders = orders.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.order?.order_number?.toLowerCase().includes(q) ||
      r.order?.customer_name?.toLowerCase().includes(q) ||
      r.vendor?.company?.toLowerCase().includes(q) ||
      r.estimate?.dropoff_address?.toLowerCase().includes(q) ||
      r.delivery?.courier_reference?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Truck className="h-5 w-5 text-orange-600" />
            Fargo Countrywide Deliveries
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Process manual Fargo bookings, inspect vendor pickup & customer drop-off details, and attach tracking waybills.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadFargoOrders()}>
          Refresh
        </Button>
      </div>

      {/* Quick Info Alert */}
      <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3.5 text-xs text-orange-950 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-200 space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-orange-600 shrink-0" />
          Fargo Manual Booking Workflow:
        </p>
        <p className="opacity-90 leading-relaxed">
          1. Wait for vendor acceptance and confirmed payment. &bull; 2. Click "Book Delivery" to review the pickup & destination info. &bull; 3. Contact Fargo Courier or book via their portal/depot. &bull; 4. Paste the Fargo Waybill / Tracking Link below. It will immediately show up on the customer's orders & tracking tab.
        </p>
      </div>

      {/* Search Input */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 bg-white dark:bg-slate-900">
        <Search className="h-4 w-4 text-slate-400 shrink-0" />
        <Input
          placeholder="Search by order number, customer, vendor, town, or waybill..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-0 bg-transparent p-0 h-auto text-xs sm:text-sm focus-visible:ring-0 shadow-none"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading Fargo orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          <Package className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="font-semibold text-sm">No Fargo Countrywide Deliveries Found</p>
          <p className="text-xs text-slate-400 mt-1">
            Orders placed under Standard Countrywide delivery will appear here.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((row) => {
            const isAccepted = row.fulfillment?.acceptance === 'accepted';
            const isPaid = ['paid', 'completed'].includes(row.order?.payment_status);
            const isBooked = Boolean(row.delivery?.courier_reference);

            return (
              <Card key={row.estimate.id} className="p-4 space-y-3.5 border-slate-200 dark:border-slate-800 shadow-sm">
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground">
                      {row.order?.order_number || 'Order'}
                    </span>
                    <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 text-[10px]">
                      Fargo Standard
                    </Badge>
                    {isBooked ? (
                      <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Booked: {row.delivery?.courier_reference}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px] gap-1">
                        <Clock className="w-3 h-3" /> Awaiting Manual Booking
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(row.estimate.created_at).toLocaleString()}
                  </span>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground font-medium">Vendor Status:</span>
                  <Badge variant={isAccepted ? 'default' : 'outline'} className={isAccepted ? 'bg-emerald-600' : 'text-amber-700 border-amber-300'}>
                    {isAccepted ? 'Accepted ✓' : row.fulfillment?.acceptance || 'Pending Acceptance'}
                  </Badge>

                  <span className="text-muted-foreground font-medium ml-2">Payment:</span>
                  <Badge variant={isPaid ? 'default' : 'destructive'} className={isPaid ? 'bg-emerald-600' : ''}>
                    {row.order?.payment_status || 'unpaid'}
                  </Badge>

                  <span className="text-muted-foreground font-medium ml-2">Delivery Fee:</span>
                  <span className="font-bold text-orange-600">
                    KES {row.estimate.fee_kes?.toLocaleString() || 0}
                  </span>
                </div>

                {/* Pickup & Dropoff details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  {/* Vendor Pickup */}
                  <div className="space-y-1">
                    <p className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-orange-500" /> Vendor Pickup Location:
                    </p>
                    <p className="font-medium text-foreground">
                      {row.vendor?.company || row.vendor?.first_name ? `${row.vendor?.company || ''} (${row.vendor?.first_name || ''})` : 'Vendor Store'}
                    </p>
                    {row.vendor?.phone_number && (
                      <p className="text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {row.vendor.phone_number}
                      </p>
                    )}
                    <p className="text-slate-600 dark:text-slate-400">
                      {row.estimate.pickup_address || 'Vendor primary pickup depot'}
                    </p>
                  </div>

                  {/* Customer Drop-off */}
                  <div className="space-y-1">
                    <p className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-blue-500" /> Customer Destination:
                    </p>
                    <p className="font-medium text-foreground">
                      {row.order?.recipient_name || row.order?.customer_name || 'Customer'}
                    </p>
                    {row.order?.customer_phone && (
                      <p className="text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {row.order.customer_phone}
                      </p>
                    )}
                    <p className="text-slate-600 dark:text-slate-400">
                      {row.estimate.dropoff_address || row.order?.delivery_location_address}
                    </p>
                    {row.estimate.dhl_quote?.branch && (
                      <p className="text-orange-700 font-semibold">
                        Destination Fargo Branch: {row.estimate.dhl_quote.branch} ({row.estimate.dhl_quote.route} route)
                      </p>
                    )}
                  </div>
                </div>

                {/* Items in parcel */}
                {row.items?.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Items: </span>
                    {row.items.map((i: any) => `${i.quantity} × ${i.product_name}`).join(', ')}
                  </div>
                )}

                {/* Tracking if booked */}
                {row.delivery?.tracking_url && (
                  <div className="flex items-center gap-2 text-xs pt-1">
                    <span className="font-medium">Tracking Link:</span>
                    <a
                      href={row.delivery.tracking_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-orange-600 underline flex items-center gap-1 truncate max-w-sm"
                    >
                      {row.delivery.tracking_url}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                {/* Action button */}
                <div className="flex justify-end pt-2 border-t dark:border-slate-800">
                  <Button
                    size="sm"
                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs gap-1.5"
                    onClick={() => openBookingModal(row)}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    {isBooked ? 'Update Fargo Booking & Waybill' : 'Book Fargo Delivery'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Manual Booking Modal */}
      <Dialog open={bookingModalOpen} onOpenChange={setBookingModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-orange-600" />
              Record Fargo Courier Booking
            </DialogTitle>
            <DialogDescription>
              {selectedOrder?.order?.order_number} · Fargo Countrywide Parcel
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-4 text-xs">
              {/* Pickup & Destination snapshot card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900 p-3 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Pickup: </span>
                    <span>{selectedOrder.estimate.pickup_address}</span>
                  </div>
                </div>
                <div className="flex justify-between items-start border-t pt-1.5 dark:border-slate-800">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Drop-off: </span>
                    <span>{selectedOrder.estimate.dropoff_address}</span>
                  </div>
                </div>
                <div className="flex justify-between items-center border-t pt-1.5 text-orange-700 font-semibold dark:border-slate-800">
                  <span>Branch: {selectedOrder.estimate.dhl_quote?.branch}</span>
                  <span>Fee Charged: KES {selectedOrder.estimate.fee_kes?.toLocaleString()}</span>
                </div>
              </div>

              {/* Waybill / Consignment Input */}
              <div className="space-y-1">
                <label className="font-semibold text-foreground text-xs">
                  Fargo Waybill / Consignment Reference *
                </label>
                <Input
                  placeholder="e.g. FGO-8921094 or Waybill #"
                  value={waybillRef}
                  onChange={(e) => setWaybillRef(e.target.value)}
                  className="text-xs"
                />
              </div>

              {/* Tracking URL */}
              <div className="space-y-1">
                <label className="font-semibold text-foreground text-xs">
                  Tracking Link (visible to customer)
                </label>
                <Input
                  type="url"
                  placeholder="https://www.fargocourier.co.ke/tracking?waybill=..."
                  value={trackingLink}
                  onChange={(e) => setTrackingLink(e.target.value)}
                  className="text-xs"
                />
              </div>

              {/* Delivery Status */}
              <div className="space-y-1">
                <label className="font-semibold text-foreground text-xs">
                  Delivery Status
                </label>
                <select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="driver_assigned">Courier Dispatched / Assigned</option>
                  <option value="picked_up">Picked Up from Vendor</option>
                  <option value="in_transit">In Transit (Countrywide)</option>
                  <option value="delivered">Delivered to Customer / Depot</option>
                  <option value="delivery_failed">Delivery Failed / Pending</option>
                </select>
              </div>

              {/* Audit Note */}
              <div className="space-y-1">
                <label className="font-semibold text-foreground text-xs">
                  Internal Audit Note *
                </label>
                <Input
                  placeholder="e.g. Consignment dropped at Fargo Industrial Area depot by vendor."
                  value={auditNote}
                  onChange={(e) => setAuditNote(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 text-xs"
                  onClick={() => setBookingModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white text-xs"
                  onClick={handleSaveFargoBooking}
                  disabled={busy}
                >
                  {busy ? 'Saving...' : 'Save & Publish Tracking'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
