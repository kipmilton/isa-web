// @ts-nocheck
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Wallet, CalendarClock, Sparkles, ShieldCheck, Pencil, Info, TrendingUp, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, differenceInCalendarDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { CommissionService } from "@/services/commissionService";

interface Payout {
  id: string;
  amount: number;
  status: string;
  mpesa_number: string;
  created_at: string;
  processed_at?: string | null;
}

interface VendorWalletProps {
  vendorId: string;
}

/** Compute the next automatic payout date (14th or 30th, whichever is next). */
function getNextPayoutDate(from: Date = new Date()): Date {
  const y = from.getFullYear();
  const m = from.getMonth();
  const day = from.getDate();

  // Last day of current month (handles Feb/30-day months for the "30th" cycle)
  const lastDayThisMonth = new Date(y, m + 1, 0).getDate();
  const secondCycleDay = Math.min(30, lastDayThisMonth);

  if (day < 14) return new Date(y, m, 14);
  if (day < secondCycleDay) return new Date(y, m, secondCycleDay);
  // Roll to next month, 14th
  return new Date(y, m + 1, 14);
}

const VendorWallet = ({ vendorId }: VendorWalletProps) => {
  const [balance, setBalance] = useState({ available: 0, pending: 0, lifetime: 0 });
  const [reservedAmount, setReservedAmount] = useState(0);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [mpesaNumber, setMpesaNumber] = useState("");
  const [editingMpesa, setEditingMpesa] = useState("");
  const [isMethodDialogOpen, setIsMethodDialogOpen] = useState(false);
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [requestAmount, setRequestAmount] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const pendingRequest = payouts.find((p: any) => p.status === 'pending' || p.status === 'approved');


  const nextPayout = getNextPayoutDate();
  const daysUntil = differenceInCalendarDays(nextPayout, new Date());

  useEffect(() => {
    fetchWalletData();
    fetchPayouts();
    fetchPayoutMethod();
  }, [vendorId]);

  const fetchWalletData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.id !== vendorId) return;
    } catch { return; }

    const { data: orders, error } = await supabase
      .from('orders')
      .select(`*, order_items(*, products!inner(vendor_id, category, subcategory, commission_percentage))`)
      .eq('order_items.products.vendor_id', vendorId)
      .in('payment_status', ['completed', 'paid']);

    if (error) {
      setBalance({ available: 0, pending: 0, lifetime: 0 });
      return;
    }

    let available = 0;
    let pending = 0;
    let lifetime = 0;

    for (const order of orders || []) {
      const items = (order.order_items || []).filter((it: any) => it.products?.vendor_id === vendorId);
      for (const it of items) {
        const itemTotal = it.total_price || ((it.unit_price || 0) * (it.quantity || 1));
        const rate = it.products?.commission_percentage != null 
          ? Number(it.products.commission_percentage) 
          : CommissionService.getCategoryCommissionRate(it.products?.category, it.products?.subcategory);
        const net = itemTotal * (1 - (rate / 100));

        if (order.status === 'completed') {
          available += net;
          lifetime += net;
        } else {
          pending += net;
        }
      }
    }

    const { data: paid } = await supabase
      .from('withdrawals')
      .select('amount, status')
      .eq('vendor_id', vendorId)
      .in('status', ['completed', 'pending', 'approved']);

    const paidOut = (paid || [])
      .filter((w: any) => w.status === 'completed')
      .reduce((s: number, w: any) => s + Number(w.amount), 0);
    const reserved = (paid || [])
      .filter((w: any) => w.status !== 'completed')
      .reduce((s: number, w: any) => s + Number(w.amount), 0);

    available = Math.max(0, available - paidOut - reserved);

    setBalance({ available, pending, lifetime });
    setReservedAmount(reserved);
  };


  const fetchPayouts = async () => {
    const { data, error } = await supabase
      .from('withdrawals')
      .select('*')
      .eq('vendor_id', vendorId)
      .order('created_at', { ascending: false });
    if (!error) setPayouts(data || []);
  };

  const fetchPayoutMethod = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('preferences, phone_number')
      .eq('id', vendorId)
      .single();
    let prefs: any = data?.preferences;
    if (typeof prefs === 'string') { try { prefs = JSON.parse(prefs); } catch { prefs = {}; } }
    const payout = prefs?.payout || {};
    setMpesaNumber(payout.mpesa_number || data?.phone_number || '');
  };

  const savePayoutMethod = async () => {
    if (!editingMpesa || editingMpesa.replace(/\D/g, '').length < 10) {
      toast({ title: "Invalid number", description: "Enter a valid M-Pesa number.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { data } = await supabase.from('profiles').select('preferences').eq('id', vendorId).single();
    let prefs: any = data?.preferences;
    if (typeof prefs === 'string') { try { prefs = JSON.parse(prefs); } catch { prefs = {}; } }
    prefs = prefs || {};
    prefs.payout = { mpesa_number: editingMpesa, last_updated: new Date().toISOString() };
    const { error } = await supabase.from('profiles').update({ preferences: prefs }).eq('id', vendorId);
    setSaving(false);
    if (error) {
      toast({ title: "Could not save", description: error.message, variant: "destructive" });
      return;
    }
    setMpesaNumber(editingMpesa);
    setIsMethodDialogOpen(false);
    toast({ title: "Payout method updated", description: "Your future automatic payouts will go to this number." });
  };

  const submitEarlyRequest = async () => {
    const amount = Number(requestAmount);
    if (!mpesaNumber) {
      toast({ title: "Add a payout number", description: "Set up your M-Pesa number first.", variant: "destructive" });
      return;
    }
    if (!amount || amount <= 0) {
      toast({ title: "Enter an amount", description: "Amount must be greater than zero.", variant: "destructive" });
      return;
    }
    if (amount > balance.available) {
      toast({ title: "Amount too high", description: "You can't request more than your available balance.", variant: "destructive" });
      return;
    }

    setRequesting(true);
    const { error } = await supabase.from('withdrawals').insert({
      vendor_id: vendorId,
      amount,
      mpesa_number: mpesaNumber,
      status: 'pending',
      request_type: 'early',
      reason: requestReason || null,
    });
    setRequesting(false);

    if (error) {
      toast({ title: "Request failed", description: error.message, variant: "destructive" });
      return;
    }

    setIsRequestOpen(false);
    setRequestAmount("");
    setRequestReason("");
    toast({ title: "Request submitted", description: "Our finance team will review it shortly." });
    fetchPayouts();
    fetchWalletData();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Paid</Badge>;
      case 'approved':  return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Approved</Badge>;
      case 'pending':   return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Under review</Badge>;
      case 'rejected':  return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Rejected</Badge>;
      case 'failed':    return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Failed</Badge>;
      default:          return <Badge variant="secondary">{status}</Badge>;
    }
  };


  const maskedMpesa = mpesaNumber
    ? mpesaNumber.replace(/^(\+?\d{3})\d+(\d{3})$/, '$1••••$2')
    : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Wallet & Payouts</h1>
          <p className="text-xs text-gray-500 mt-1">
            Automatic payouts are processed on the <strong>14th</strong> and <strong>30th</strong> of every month.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* M-Pesa Setup Dialog */}
          <Dialog open={isMethodDialogOpen} onOpenChange={(o) => { setIsMethodDialogOpen(o); if (o) setEditingMpesa(mpesaNumber); }}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="h-9 text-xs font-semibold border-gray-200 hover:bg-gray-50 rounded-xl">
                <Pencil className="h-3.5 w-3.5 mr-1.5 text-gray-500" />
                {mpesaNumber ? "Update M-Pesa" : "Set M-Pesa Number"}
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle className="text-base font-bold">M-Pesa Payout Number</DialogTitle>
                <DialogDescription className="text-xs text-gray-500">
                  Your earnings will be automatically transferred to this M-Pesa number on payout dates.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <Label htmlFor="mpesa" className="text-xs font-semibold text-gray-700">M-Pesa Number</Label>
                <Input
                  id="mpesa"
                  inputMode="tel"
                  value={editingMpesa}
                  onChange={(e) => setEditingMpesa(e.target.value)}
                  placeholder="0712345678"
                  className="h-10 text-xs rounded-xl border-gray-200"
                />
                <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Your payout details are securely protected and encrypted.
                </p>
              </div>
              <DialogFooter className="pt-2">
                <Button variant="ghost" size="sm" onClick={() => setIsMethodDialogOpen(false)} className="h-9 text-xs">Cancel</Button>
                <Button size="sm" onClick={savePayoutMethod} disabled={saving} className="h-9 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl">
                  {saving ? "Saving…" : "Save Number"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Early Withdrawal Dialog */}
          <Dialog open={isRequestOpen} onOpenChange={setIsRequestOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                className="h-9 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl shadow-sm"
                disabled={!!pendingRequest || balance.available <= 0}
              >
                <Zap className="h-3.5 w-3.5 mr-1.5" />
                {pendingRequest ? "Request Pending" : "Early Withdrawal"}
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle className="text-base font-bold">Request Early Withdrawal</DialogTitle>
                <DialogDescription className="text-xs text-gray-500">
                  Available for withdrawal: <strong className="text-gray-900 font-bold">KES {balance.available.toLocaleString()}</strong>
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="amount" className="text-xs font-semibold text-gray-700">Amount (KES)</Label>
                  <Input
                    id="amount"
                    inputMode="numeric"
                    value={requestAmount}
                    onChange={(e) => setRequestAmount(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="e.g. 5000"
                    className="h-10 text-xs rounded-xl border-gray-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reason" className="text-xs font-semibold text-gray-700">Reason (Optional)</Label>
                  <Input
                    id="reason"
                    value={requestReason}
                    onChange={(e) => setRequestReason(e.target.value)}
                    placeholder="Restocking inventory"
                    className="h-10 text-xs rounded-xl border-gray-200"
                  />
                </div>
                <p className="text-[11px] text-gray-400 flex items-start gap-1.5">
                  <Info className="h-3.5 w-3.5 text-gray-400 mt-0.5 shrink-0" />
                  Requests are reviewed by the MyPlug finance team and transferred directly to your M-Pesa ({maskedMpesa || "Not set"}).
                </p>
              </div>
              <DialogFooter className="pt-2">
                <Button variant="ghost" size="sm" onClick={() => setIsRequestOpen(false)} className="h-9 text-xs">Cancel</Button>
                <Button size="sm" onClick={submitEarlyRequest} disabled={requesting} className="h-9 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl">
                  {requesting ? "Submitting…" : "Submit Request"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Clean 3-Metric Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Available Balance */}
        <Card className="border-gray-200 shadow-sm bg-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Available Balance</span>
              <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-gray-900 tracking-tight">
                KES {balance.available.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[11px] text-gray-400 font-medium mt-1">
                Ready for next payout or withdrawal
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Pending Clearance */}
        <Card className="border-gray-200 shadow-sm bg-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Pending Clearance</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-gray-900 tracking-tight">
                KES {balance.pending.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[11px] text-gray-400 font-medium mt-1">
                From active / processing orders
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Lifetime Earnings */}
        <Card className="border-gray-200 shadow-sm bg-white rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Lifetime Earnings</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-gray-900 tracking-tight">
                KES {balance.lifetime.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[11px] text-gray-400 font-medium mt-1">
                Total earnings net of commission
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Automatic Payout Schedule & Details */}
      <Card className="border-gray-200 shadow-sm bg-white rounded-2xl">
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900">Next Scheduled Payout</h3>
                <p className="text-xs text-gray-600 font-medium mt-0.5">
                  <strong className="text-gray-900">{format(nextPayout, "EEEE, MMMM d, yyyy")}</strong> ({daysUntil === 0 ? "Today" : daysUntil === 1 ? "Tomorrow" : `in ${daysUntil} days`})
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Payout Recipient: <span className="font-semibold text-gray-700">{maskedMpesa || "No M-Pesa number configured"}</span>
                </p>
              </div>
            </div>

            {reservedAmount > 0 && (
              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold px-3 py-1.5 self-start sm:self-auto">
                KES {reservedAmount.toLocaleString()} Pending Review
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>


      {/* Payout history */}
      <Card>
        <CardHeader>
          <CardTitle>Payout history</CardTitle>
        </CardHeader>
        <CardContent>
          {payouts.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              <CalendarClock className="mx-auto h-10 w-10 text-gray-300 mb-2" />
              <p className="text-sm">No payouts yet.</p>
              <p className="text-xs text-gray-400 mt-1">Your first automatic payout will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Sent to</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Processed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payouts.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{format(new Date(p.created_at), 'MMM dd, yyyy')}</TableCell>
                      <TableCell className="font-medium">KES {Number(p.amount).toLocaleString()}</TableCell>
                      <TableCell className="text-sm text-gray-600">{p.mpesa_number}</TableCell>
                      <TableCell>{getStatusBadge(p.status)}</TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {p.processed_at ? format(new Date(p.processed_at), 'MMM dd, yyyy') : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VendorWallet;
