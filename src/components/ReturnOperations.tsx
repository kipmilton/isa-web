// @ts-nocheck
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getFriendlyErrorMessage } from '@/lib/friendlyErrors';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  RotateCcw, 
  Search, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Package, 
  Truck, 
  Key, 
  RefreshCw,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function ReturnOperations({ vendor = false }: { vendor?: boolean }) {
  const [rows, setRows] = useState<any[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [vendorChecked, setVendorChecked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Fargo Return Booking State (Admin)
  const [fargoModalOpen, setFargoModalOpen] = useState(false);
  const [selectedFargoReturn, setSelectedFargoReturn] = useState<any | null>(null);
  const [fargoWaybill, setFargoWaybill] = useState('');
  const [fargoTrackingUrl, setFargoTrackingUrl] = useState('');
  const [fargoStatus, setFargoStatus] = useState('driver_assigned');
  const [fargoNotes, setFargoNotes] = useState('');
  const [savingFargo, setSavingFargo] = useState(false);

  const openFargoReturnModal = (row: any) => {
    setSelectedFargoReturn(row);
    setFargoWaybill(row.tracking_reference || '');
    setFargoTrackingUrl(row.tracking_url || (row.tracking_reference ? 'https://www.fargocourier.co.ke/tracking?waybill=' + encodeURIComponent(row.tracking_reference) : ''));
    setFargoStatus(row.parcel_status || 'driver_assigned');
    setFargoNotes(row.notes || 'Admin arranged Fargo Courier return drop-off/collection');
    setFargoModalOpen(true);
  };

  const handleSaveFargoReturn = async () => {
    if (!selectedFargoReturn) return;
    if (!fargoWaybill.trim()) {
      toast.error('Please enter the Fargo consignment / waybill reference');
      return;
    }

    setSavingFargo(true);
    try {
      const { data, error: rpcErr } = await (supabase as any).rpc('admin_book_fargo_return', {
        p_return_id: selectedFargoReturn.return_id,
        p_waybill_ref: fargoWaybill.trim(),
        p_tracking_url: fargoTrackingUrl.trim(),
        p_status: fargoStatus,
        p_admin_notes: fargoNotes.trim() || 'Fargo Courier return recorded by admin'
      });

      if (rpcErr) throw rpcErr;

      toast.success('Fargo return booked! Waybill: ' + fargoWaybill.trim());
      setFargoModalOpen(false);
      setSelectedFargoReturn(null);
      await load();
      window.dispatchEvent(new Event('myplug:return-updated'));
    } catch (err: any) {
      console.error('Fargo return error:', err);
      toast.error(err.message || 'Failed to record Fargo return');
    } finally {
      setSavingFargo(false);
    }
  };

  const handleSyncLiveCode = async (returnId: string) => {
    setSyncingId(returnId);
    try {
      const { data, error: syncErr } = await (supabase as any).rpc('sync_return_collection', {
        p_return_id: returnId
      });
      if (syncErr) throw syncErr;
      await load();
      toast.success('Live courier code verified & updated from rider trip');
    } catch (err: any) {
      console.warn('Sync notice:', err);
      await load();
      toast.info('Fetched latest updates');
    } finally {
      setSyncingId(null);
    }
  };

  // Admin Manual Return Form State
  const [orderQuery, setOrderQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [orderData, setOrderData] = useState<any>(null);
  const [overrideReason, setOverrideReason] = useState('Defective product / customer return request');
  const [overrideNotes, setOverrideNotes] = useState('Admin authorized return collection after 24h window');
  const [autoApprove, setAutoApprove] = useState(true);
  const [submittingOverride, setSubmittingOverride] = useState(false);
  const [overrideSuccess, setOverrideSuccess] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const { data, error: rpcErr } = await (supabase as any).rpc('return_collection_list');
      if (rpcErr) {
        setError(rpcErr.message);
      } else {
        setRows(data || []);
        setError('');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load returns list');
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 20000);
    return () => clearInterval(timer);
  }, [load]);

  // Handle Admin Action (Approve) or Vendor Action (Received)
  async function act(row: any, receipt: boolean) {
    if (receipt && !vendorChecked[row.return_id]) {
      toast.error('Please confirm that you have physically received and checked the returned parcel.');
      return;
    }

    setBusy(row.return_id);
    setError('');
    try {
      if (!receipt && !notes[row.return_id]?.trim()) {
        throw new Error('Please enter approval notes before proceeding.');
      }

      const defaultNote = receipt ? 'Vendor confirmed returned parcel physically received and checked' : 'Admin approved return';
      const actionNotes = notes[row.return_id]?.trim() || defaultNote;

      const { error: rpcErr } = await (supabase as any).rpc(
        receipt ? 'confirm_return_receipt' : 'approve_return_collection',
        {
          p_return_id: row.return_id,
          p_notes: actionNotes
        }
      );

      if (rpcErr) throw rpcErr;

      toast.success(
        receipt 
          ? (row.courier_provider === 'dhl' ? 'Return receipt confirmed.' : 'Return confirmed received! Trip end code is now revealed.') 
          : 'Return approved. Collection is being arranged.'
      );

      await load();
      window.dispatchEvent(new Event('myplug:return-updated'));
      window.dispatchEvent(new Event('myplug:delivery-updated'));
    } catch (e: any) {
      setError(e.message || 'Unable to process return');
      toast.error(e.message || 'Action failed');
    } finally {
      setBusy(null);
    }
  }

  // Admin: Look up order details by Order Number
  const handleLookupOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanNum = orderQuery.trim().toUpperCase();
    if (!cleanNum) {
      toast.error('Please enter an order number (e.g. OR2610170002)');
      return;
    }

    setLookupLoading(true);
    setError('');
    setOrderData(null);
    setOverrideSuccess(null);

    try {
      const { data, error: lookupErr } = await (supabase as any).rpc('admin_lookup_return_order', {
        p_order_number: cleanNum
      });

      if (lookupErr) throw lookupErr;

      if (!data || !data.found) {
        toast.error(data?.error || `Order ${cleanNum} not found`);
        return;
      }

      setOrderData(data);
      toast.success(`Order ${cleanNum} retrieved`);
    } catch (err: any) {
      console.error('Lookup error:', err);
      toast.error(err.message || 'Failed to lookup order');
    } finally {
      setLookupLoading(false);
    }
  };

  // Admin: Submit manual return override
  const handleAuthorizeReturn = async () => {
    if (!orderData?.order_number) return;
    setSubmittingOverride(true);
    setError('');

    try {
      const { data, error: rpcErr } = await (supabase as any).rpc('admin_authorize_manual_return', {
        p_order_number: orderData.order_number,
        p_reason: overrideReason.trim(),
        p_notes: overrideNotes.trim(),
        p_auto_approve: autoApprove
      });

      if (rpcErr) throw rpcErr;

      setOverrideSuccess(data);
      toast.success(
        autoApprove 
          ? `Return for ${orderData.order_number} authorized & collection booked!`
          : `Return for ${orderData.order_number} placed in Pending status.`
      );

      setOrderData(null);
      setOrderQuery('');
      await load();
      window.dispatchEvent(new Event('myplug:return-updated'));
    } catch (err: any) {
      console.error('Authorize error:', err);
      const friendly = getFriendlyErrorMessage(err, 'We could not process this return right now. Please try again.');
      toast.error(friendly);
      setError(friendly);
    } finally {
      setSubmittingOverride(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Admin Manual Override Form (>24h window) */}
      {!vendor && (
        <Card className="border-orange-200 bg-gradient-to-br from-orange-50/50 via-white to-amber-50/30 dark:border-orange-950 dark:from-orange-950/20 dark:via-black dark:to-background shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-orange-600">
              <RotateCcw className="h-5 w-5" />
              <CardTitle className="text-lg font-bold">Manual Return Authorization (Support Override / &gt;24h)</CardTitle>
            </div>
            <p className="text-xs text-muted-foreground">
              Authorize and book returns for customers after the 24-hour return window has closed. Enter the order number to automatically schedule courier collection, notify the customer and vendor, credit the customer wallet, and deduct the vendor balance.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleLookupOrder} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Enter Order Number (e.g. OR2610170002)"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  className="pl-9 font-mono uppercase bg-white dark:bg-black"
                />
              </div>
              <Button type="submit" disabled={lookupLoading || !orderQuery.trim()} className="bg-orange-500 hover:bg-orange-600 text-white">
                {lookupLoading ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
                Lookup Order
              </Button>
            </form>

            {/* Display Looked Up Order Summary */}
            {orderData && (
              <div className="rounded-xl border border-orange-200 bg-white p-4 space-y-3 dark:border-orange-900/50 dark:bg-black/40">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <div>
                    <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100">
                      Order #{orderData.order_number}
                    </h4>
                    <p className="text-xs text-muted-foreground">Placed on {new Date(orderData.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs capitalize">{orderData.payment_status}</Badge>
                    <Badge variant="outline" className="text-xs capitalize">{orderData.order_status}</Badge>
                    {orderData.courier_provider && (
                      <Badge className="bg-orange-100 text-orange-800 text-xs uppercase">{orderData.courier_provider}</Badge>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-900">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">Customer</p>
                    <p className="text-gray-900 dark:text-gray-100">{orderData.customer?.name || 'Customer'}</p>
                    <p className="text-muted-foreground">{orderData.customer?.phone}</p>
                    <p className="text-muted-foreground truncate">{orderData.customer?.email}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-900">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">Vendor</p>
                    <p className="text-gray-900 dark:text-gray-100">{orderData.vendor?.brand_name || 'Vendor'}</p>
                    <p className="text-muted-foreground">{orderData.vendor?.phone}</p>
                    <p className="text-muted-foreground truncate">{orderData.vendor?.email}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-900">
                    <p className="font-semibold text-gray-700 dark:text-gray-300">Return Item</p>
                    <p className="font-medium text-gray-900 dark:text-gray-100 truncate">{orderData.item?.product_name || 'Item'}</p>
                    <p className="text-orange-600 font-bold">Qty {orderData.item?.quantity || 1} · KSh {Number(orderData.item?.total_price || 0).toLocaleString()}</p>
                  </div>
                </div>

                {orderData.existing_return && (
                  <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                    <p className="font-semibold">Existing Return Found (Status: {orderData.existing_return.status})</p>
                    <p>Authorizing will reset and reschedule collection with the new instructions.</p>
                  </div>
                )}

                <div className="space-y-3 pt-2">
                  <div>
                    <Label className="text-xs font-semibold">Return Reason</Label>
                    <Input
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="e.g. Defective product / customer return request"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Admin / Support Notes</Label>
                    <Textarea
                      rows={2}
                      value={overrideNotes}
                      onChange={(e) => setOverrideNotes(e.target.value)}
                      placeholder="e.g. Admin authorized return collection and full refund after 24h window"
                      className="mt-1 text-xs"
                    />
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <Checkbox
                      id="autoApprove"
                      checked={autoApprove}
                      onCheckedChange={(checked) => setAutoApprove(!!checked)}
                    />
                    <label htmlFor="autoApprove" className="text-xs font-medium cursor-pointer">
                      Immediately book courier collection and notify customer & vendor
                    </label>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      onClick={handleAuthorizeReturn}
                      disabled={submittingOverride}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold text-xs py-2"
                    >
                      {submittingOverride ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                      {autoApprove ? 'Authorize & Book Return Collection' : 'Create Return (Leave in Pending)'}
                    </Button>
                    <Button variant="outline" onClick={() => setOrderData(null)} className="text-xs">
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {overrideSuccess && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Return successfully authorized for #{overrideSuccess.order_number}!
                </p>
                <p className="mt-1">
                  Status: <strong>{overrideSuccess.status}</strong> · Refund: <strong>KSh {Number(overrideSuccess.total_price || 0).toLocaleString()}</strong>. Courier collection is queued and notifications have been triggered.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Returns & Collections List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">
              {vendor ? 'Customer Returns & Parcel Receipts' : 'Active Returns and Collections'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {vendor 
                ? 'When a customer return arrives, inspect the returned parcel carefully. For rider returns, provide the 4-digit Trip End Code to the rider to complete delivery; DHL returns are tracked automatically.' 
                : 'Admin approval schedules collection from the customer to the vendor. Refunds credit the customer wallet and deduct the vendor balance upon receipt.'}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} className="text-xs">
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!rows.length ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No active returns found.
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => (
              <article
                key={r.return_id}
                className="rounded-2xl border bg-white p-4 space-y-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <div>
                    <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-2">
                      <Package className="h-4 w-4 text-orange-500" />
                      {r.order_number ? `#${r.order_number} · ` : ''}{r.product_name || 'Order Item'}
                    </h4>
                    <p className="text-xs text-muted-foreground">Return ID: {r.return_id}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={r.status === 'approved' ? 'default' : r.status === 'completed' ? 'secondary' : 'outline'} className="capitalize text-xs">
                      {r.status}
                    </Badge>
                    <Badge variant="outline" className="capitalize text-xs">
                      {r.return_type || 'refund'}
                    </Badge>
                  </div>
                </div>

                <div className="text-xs space-y-1 text-gray-700 dark:text-gray-300">
                  <p><span className="font-semibold">Reason:</span> {r.reason || 'None specified'}</p>
                  {r.message && <p><span className="font-semibold">Customer details:</span> {r.message}</p>}
                  {r.notes && <p><span className="font-semibold">Notes:</span> {r.notes}</p>}
                </div>

                {/* Collection & Tracking Status */}
                <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1.5 dark:bg-zinc-900">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-blue-500" />
                      Collection: {r.collection_state === 'not_required' ? 'No courier collection requested' : (r.collection_state || 'Awaiting approval')}
                      {r.parcel_status ? ` · ${r.parcel_status.replace(/_/g, ' ')}` : ''}
                    </span>
                    {r.courier_provider && (
                      <span className="text-[10px] font-bold text-muted-foreground">
                        {r.courier_provider === 'little_cab' ? 'Rider' : r.courier_provider === 'dhl' ? 'DHL Express' : r.courier_provider}
                      </span>
                    )}
                  </div>

                  {r.last_error && (
                    <p className="text-amber-700 dark:text-amber-400 font-medium">Notice: {r.last_error}</p>
                  )}

                  {r.refund_amount && (
                    <p className="text-green-700 dark:text-green-400 font-semibold">
                      Wallet refund amount: KSh {Number(r.refund_amount).toLocaleString()}
                    </p>
                  )}

                  {r.received_at && (
                    <p className="text-muted-foreground">
                      Received & confirmed on {new Date(r.received_at).toLocaleString()}
                    </p>
                  )}

                  {r.tracking_reference && (
                    <p>
                      {r.courier_provider === 'fargo' ? 'Fargo Courier return tracking: ' : 'DHL return tracking: '}
                      <a
                        className="underline text-orange-600 inline-flex items-center gap-1 font-semibold"
                        href={r.tracking_url || (r.courier_provider === 'fargo' ? 'https://www.fargocourier.co.ke/tracking?waybill=' + encodeURIComponent(r.tracking_reference) : 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=' + encodeURIComponent(r.tracking_reference))}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {r.tracking_reference} <ExternalLink className="h-3 w-3" />
                      </a>
                    </p>
                  )}

                  {/* Customer View: Start Code */}
                  {r.start_code && (
                    <div className="space-y-2">
                      <div className="rounded-lg bg-orange-100 p-3 text-orange-900 font-semibold text-center dark:bg-orange-950 dark:text-orange-200">
                        Rider Pickup Code: <span className="font-mono text-base font-bold tracking-widest">{r.start_code}</span>
                        <p className="text-xs font-normal mt-0.5">Give this code to the rider picking up your return.</p>
                      </div>
                      <div className="rounded-xl border border-blue-200/70 bg-blue-50/80 p-3 text-xs text-blue-950 leading-relaxed space-y-1 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                        <p className="font-semibold text-blue-900 dark:text-blue-100">Rider pickup guidance:</p>
                        <p>• The rider's app only displays the return drop-off destination after they enter this code and start the trip.</p>
                        <p>• If the rider asks where to deliver before starting, inform them that the destination appears immediately on their screen once the trip begins. If uncomfortable, the rider can cancel to assign another rider.</p>
                      </div>
                    </div>
                  )}

                  
                </div>

                                {/* Actions & Status: Vendor Trip End Code Instructions or Admin Approval */}
                {vendor ? (
                  <div className="space-y-2 border-t pt-3">
                    {r.end_code ? (
                      <div className="rounded-xl border border-green-200 bg-green-50/90 p-4 space-y-2.5 text-center dark:border-green-900 dark:bg-green-950/40">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-green-800 dark:text-green-300">
                            <Key className="h-4 w-4 text-green-600" />
                            <span className="text-xs font-bold uppercase tracking-wider">Courier Trip End Code</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={syncingId === r.return_id}
                            onClick={() => void handleSyncLiveCode(r.return_id)}
                            className="h-7 px-2 text-[11px] font-bold text-green-700 hover:text-green-800 hover:bg-green-100 dark:text-green-300 dark:hover:bg-green-900"
                            title="Fetch latest code from rider trip"
                          >
                            <RefreshCw className={`h-3 w-3 mr-1 ${syncingId === r.return_id ? 'animate-spin' : ''}`} />
                            {syncingId === r.return_id ? 'Checking...' : 'Fetch latest code'}
                          </Button>
                        </div>
                        <div className="font-mono text-2xl font-black tracking-widest text-green-700 dark:text-green-300 py-1.5 px-5 bg-white dark:bg-zinc-900 rounded-lg inline-block border border-green-300 dark:border-green-800 shadow-sm">
                          {r.end_code}
                        </div>
                        <p className="text-xs text-green-800 dark:text-green-300 max-w-md mx-auto">
                          When the rider arrives with your parcel, inspect the returned item carefully. Once satisfied, give this 4-digit code to the rider. The ride and return delivery will complete automatically once the rider enters it.
                        </p>
                      </div>
                    ) : (r.courier_provider === 'dhl' || r.courier_provider === 'fargo') ? (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 space-y-2">
                        <div className="flex items-center gap-2">
                          <Truck className="h-4 w-4 text-blue-600 shrink-0" />
                          <span>
                            {r.courier_provider === 'fargo' ? 'Fargo Courier' : 'DHL Express'} return parcel. 
                            Waybill: <strong>{r.tracking_reference || 'Pending'}</strong>
                          </span>
                        </div>
                        {r.can_receive && !r.received_at && (
                          <div className="pt-2 border-t border-blue-200 dark:border-blue-900/60 space-y-2">
                            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-slate-800 dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={!!vendorChecked[r.return_id]}
                                onChange={(e) => setVendorChecked({ ...vendorChecked, [r.return_id]: e.target.checked })}
                                className="rounded text-orange-500"
                              />
                              I have physically received and inspected the returned parcel.
                            </label>
                            <Button
                              size="sm"
                              disabled={!vendorChecked[r.return_id] || busy === r.return_id}
                              onClick={() => void act(r, true)}
                              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold text-xs"
                            >
                              {busy === r.return_id ? <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />}
                              Confirm Return Received & Release Customer Refund
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : r.status === 'completed' || r.received_at ? (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                        <span>Return delivered and completed successfully.</span>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 flex items-center gap-2">
                        <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                        <span>Trip end code will appear here as soon as the collection rider is dispatched.</span>
                      </div>
                    )}
                  </div>
                ) : (
                  (!vendor && r.courier_provider === 'fargo' && r.status !== 'completed' && r.status !== 'rejected') ? (
                    <div className="border-t pt-3 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Fargo Return Waybill: <strong>{r.tracking_reference || 'Not booked yet'}</strong></span>
                      <Button size="sm" variant="outline" onClick={() => openFargoReturnModal(r)} className="text-xs border-orange-300 text-orange-600">
                        <Truck className="h-3.5 w-3.5 mr-1" />
                        Update Fargo Waybill / Status
                      </Button>
                    </div>
                  ) : r.status === 'pending' && (
                    <div className="space-y-2.5 border-t pt-3">
                      <div className="space-y-2">
                        <Textarea
                          aria-label={'Notes for return ' + r.return_id}
                          value={notes[r.return_id] || ''}
                          onChange={(e) => setNotes({ ...notes, [r.return_id]: e.target.value })}
                          placeholder="Approval notes (e.g. Approved return for rider collection and refund)"
                          rows={2}
                          className="text-xs"
                        />
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Button
                            disabled={busy !== null}
                            onClick={() => void act(r, false)}
                            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs py-2"
                          >
                            {busy === r.return_id ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                            Approve Return & Dispatch Collection
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => openFargoReturnModal(r)}
                            className="border-orange-300 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30 text-xs font-semibold"
                          >
                            <Truck className="h-3.5 w-3.5 mr-1 text-orange-500" />
                            Book with Fargo Courier
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    
      {/* Fargo Return Booking Dialog */}
      <Dialog open={fargoModalOpen} onOpenChange={setFargoModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-orange-500" />
              Fargo Courier Return Booking
            </DialogTitle>
          </DialogHeader>
          {selectedFargoReturn && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-xl bg-orange-50/70 p-3 dark:bg-orange-950/30 space-y-1">
                <p className="font-semibold text-orange-900 dark:text-orange-200">
                  Return #{selectedFargoReturn.order_number || selectedFargoReturn.return_id.slice(0, 8)}: {selectedFargoReturn.product_name}
                </p>
                <p className="text-muted-foreground">Reason: {selectedFargoReturn.reason}</p>
                {selectedFargoReturn.message && <p className="text-muted-foreground">Details: {selectedFargoReturn.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Fargo Consignment / Waybill #</Label>
                <Input
                  placeholder="e.g. FRG-RET-98213"
                  value={fargoWaybill}
                  onChange={(e) => {
                    setFargoWaybill(e.target.value);
                    if (!fargoTrackingUrl || fargoTrackingUrl.includes('fargocourier.co.ke')) {
                      setFargoTrackingUrl('https://www.fargocourier.co.ke/tracking?waybill=' + encodeURIComponent(e.target.value.trim()));
                    }
                  }}
                  className="font-mono text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Fargo Tracking URL</Label>
                <Input
                  placeholder="https://www.fargocourier.co.ke/tracking?waybill=..."
                  value={fargoTrackingUrl}
                  onChange={(e) => setFargoTrackingUrl(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Return Parcel Status</Label>
                <select
                  value={fargoStatus}
                  onChange={(e) => setFargoStatus(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="driver_assigned">Booking Confirmed (Awaiting Drop-off / Collection)</option>
                  <option value="picked_up">Parcel Collected by Fargo</option>
                  <option value="in_transit">In Transit to Vendor Depot</option>
                  <option value="delivered">Delivered to Vendor (Ready for inspection)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Admin Notes for Customer & Vendor</Label>
                <Textarea
                  rows={2}
                  placeholder="e.g. Fargo collection booked. Customer drop-off at nearest branch or await rider."
                  value={fargoNotes}
                  onChange={(e) => setFargoNotes(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  onClick={handleSaveFargoReturn}
                  disabled={savingFargo || !fargoWaybill.trim()}
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs py-2"
                >
                  {savingFargo ? <RefreshCw className="h-4 w-4 animate-spin mr-1.5" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
                  Save Fargo Return Booking
                </Button>
                <Button variant="outline" onClick={() => setFargoModalOpen(false)} className="text-xs">
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

