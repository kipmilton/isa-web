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
      .select(`*, order_items(*, products!inner(vendor_id))`)
      .eq('order_items.products.vendor_id', vendorId);

    if (error) {
      setBalance({ available: 0, pending: 0, lifetime: 0 });
      return;
    }

    let available = 0;
    let pending = 0;
    let lifetime = 0;
    const COMMISSION = 0.1;

    for (const order of orders || []) {
      const items = (order.order_items || []).filter((it: any) => it.products?.vendor_id === vendorId);
      const total = items.reduce((s: number, it: any) => s + (it.total_price || 0), 0);
      const net = total * (1 - COMMISSION);
      if (order.status === 'completed') {
        available += net;
        lifetime += net;
      } else {
        pending += net;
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
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Wallet</h1>
          <p className="text-sm text-gray-500 mt-1">Automatic payouts on the 14th & 30th of every month.</p>
        </div>
      </div>

      {/* Hero: Next payout */}
      <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-orange-500 via-orange-500 to-rose-500 text-white">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -left-10 -bottom-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <CardContent className="relative p-6 md:p-8">
          <div className="grid md:grid-cols-2 gap-6 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> Automatic payout
              </div>
              <div className="mt-4 text-white/80 text-sm">Available balance</div>
              <div className="mt-1 text-4xl md:text-5xl font-bold tracking-tight">
                KES {balance.available.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div className="mt-2 text-sm text-white/80">
                Pending clearance:{" "}
                <span className="font-semibold text-white">
                  KES {balance.pending.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 backdrop-blur p-5 border border-white/20">
              <div className="flex items-center gap-2 text-white/80 text-xs uppercase tracking-wide">
                <CalendarClock className="h-4 w-4" /> Next payout
              </div>
              <div className="mt-2 text-2xl font-bold">
                {format(nextPayout, "EEEE, MMM d")}
              </div>
              <div className="mt-1 text-sm text-white/85">
                {daysUntil === 0 ? "Today" : daysUntil === 1 ? "Tomorrow" : `In ${daysUntil} days`}
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-white/70">Sending to</div>
                  <div className="text-sm font-medium truncate">
                    {maskedMpesa || "Not set yet"}
                  </div>
                </div>
                <Dialog open={isMethodDialogOpen} onOpenChange={(o) => { setIsMethodDialogOpen(o); if (o) setEditingMpesa(mpesaNumber); }}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="secondary" className="bg-white text-orange-600 hover:bg-white/90">
                      <Pencil className="h-3.5 w-3.5 mr-1.5" />
                      {mpesaNumber ? "Change" : "Set up"}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Payout method</DialogTitle>
                      <DialogDescription>
                        We'll send your earnings to this M-Pesa number on the 14th and 30th of every month.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                      <Label htmlFor="mpesa">M-Pesa number</Label>
                      <Input
                        id="mpesa"
                        inputMode="tel"
                        value={editingMpesa}
                        onChange={(e) => setEditingMpesa(e.target.value)}
                        placeholder="e.g. 0712 345 678"
                      />
                      <p className="text-xs text-gray-500 flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Only you and the MyPlug payouts team can see this number.
                      </p>
                    </div>
                    <DialogFooter>
                      <Button variant="ghost" onClick={() => setIsMethodDialogOpen(false)}>Cancel</Button>
                      <Button onClick={savePayoutMethod} disabled={saving}>
                        {saving ? "Saving…" : "Save"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Secondary stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Lifetime earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {balance.lifetime.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
            <p className="text-xs text-muted-foreground mt-1">After MyPlug fees</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Available balance</CardTitle>
            <Wallet className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {balance.available.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
            <p className="text-xs text-muted-foreground mt-1">Included in your next payout</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Pending clearance</CardTitle>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {balance.pending.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
            <p className="text-xs text-muted-foreground mt-1">From orders in progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Early withdrawal */}
      <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-white">
        <CardContent className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
              <Zap className="h-5 w-5 text-orange-600" />
            </div>
            <div className="text-sm">
              <div className="font-semibold text-gray-900">Need your money before the 14th or 30th?</div>
              <p className="mt-0.5 text-gray-600 max-w-xl">
                Request an early withdrawal and our finance team will review it. Approved amounts are paid to your
                M-Pesa and deducted from your available balance.
              </p>
              {reservedAmount > 0 && (
                <p className="mt-1 text-xs text-orange-700">
                  KES {reservedAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })} is currently reserved by
                  an open request.
                </p>
              )}
            </div>
          </div>

          <Dialog open={isRequestOpen} onOpenChange={setIsRequestOpen}>
            <DialogTrigger asChild>
              <Button
                className="bg-orange-600 hover:bg-orange-700 shrink-0"
                disabled={!!pendingRequest || balance.available <= 0}
              >
                {pendingRequest ? "Request under review" : "Request early withdrawal"}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request early withdrawal</DialogTitle>
                <DialogDescription>
                  Available now: KES {balance.available.toLocaleString(undefined, { maximumFractionDigits: 0 })} · Paid
                  to {maskedMpesa || "your M-Pesa number"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (KES)</Label>
                  <Input
                    id="amount"
                    inputMode="numeric"
                    value={requestAmount}
                    onChange={(e) => setRequestAmount(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="e.g. 5000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason">Reason (optional)</Label>
                  <Input
                    id="reason"
                    value={requestReason}
                    onChange={(e) => setRequestReason(e.target.value)}
                    placeholder="Restocking inventory"
                  />
                </div>
                <p className="text-xs text-gray-500 flex items-start gap-1.5">
                  <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  Requests are reviewed by the MyPlug finance team. You'll see the outcome in your payout history.
                </p>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setIsRequestOpen(false)}>Cancel</Button>
                <Button onClick={submitEarlyRequest} disabled={requesting} className="bg-orange-600 hover:bg-orange-700">
                  {requesting ? "Submitting…" : "Submit request"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      {/* Info banner */}
      <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
        <Info className="h-5 w-5 text-gray-500 mt-0.5 shrink-0" />
        <div className="text-sm text-gray-700">
          <div className="font-medium text-gray-900">Automatic payouts</div>
          <p className="mt-0.5">
            MyPlug automatically pays out your cleared balance to your M-Pesa on the <strong>14th</strong> and{" "}
            <strong>30th</strong> of every month. Just keep your payout number up to date.
          </p>
        </div>
      </div>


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
