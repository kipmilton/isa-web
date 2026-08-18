// @ts-nocheck
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Wallet, Check, X, Loader2, Search, Clock, BadgeCheck, Banknote,
} from "lucide-react";
import { format } from "date-fns";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-blue-100 text-blue-800",
  completed: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700",
};

const money = (n: number) =>
  `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

interface Props {
  currentUserId: string;
  role?: string;
}

const AdminWithdrawalRequests = ({ currentUserId, role }: Props) => {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<any>(null);
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("withdrawals")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast({ title: "Could not load requests", description: error.message, variant: "destructive" });
      setRows([]);
      setLoading(false);
      return;
    }

    const ids = [...new Set((data || []).map((r: any) => r.vendor_id))];
    let profileMap: Record<string, any> = {};
    if (ids.length) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, brand_name, business_name, first_name, last_name")
        .in("id", ids);
      profileMap = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
    }

    setRows((data || []).map((r: any) => ({ ...r, vendor: profileMap[r.vendor_id] })));
    setLoading(false);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const vendorName = (r: any) =>
    r.vendor?.brand_name ||
    r.vendor?.business_name ||
    [r.vendor?.first_name, r.vendor?.last_name].filter(Boolean).join(" ") ||
    r.vendor?.email ||
    "Unknown vendor";

  const submitDecision = async () => {
    if (!active || !decision) return;
    setSaving(true);

    const payload =
      decision === "approve"
        ? {
            status: "completed",
            reviewed_by: currentUserId,
            reviewed_at: new Date().toISOString(),
            review_notes: notes || null,
            processed_at: new Date().toISOString(),
            paid_at: new Date().toISOString(),
          }
        : {
            status: "rejected",
            reviewed_by: currentUserId,
            reviewed_at: new Date().toISOString(),
            review_notes: notes || null,
          };

    const { error } = await supabase.from("withdrawals").update(payload).eq("id", active.id);
    setSaving(false);

    if (error) {
      toast({ title: "Action failed", description: error.message, variant: "destructive" });
      return;
    }

    toast({
      title: decision === "approve" ? "Payout approved" : "Request rejected",
      description:
        decision === "approve"
          ? `${money(active.amount)} marked as paid and deducted from the vendor's balance.`
          : "The vendor has been notified in their wallet.",
    });
    setActive(null);
    setDecision(null);
    setNotes("");
    load();
  };

  const filtered = rows
    .filter((r) => (tab === "all" ? true : tab === "pending" ? r.status === "pending" : r.status !== "pending"))
    .filter((r) =>
      !query ? true : `${vendorName(r)} ${r.vendor?.email ?? ""} ${r.mpesa_number ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );

  const pendingTotal = rows
    .filter((r) => r.status === "pending")
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const paidTotal = rows
    .filter((r) => r.status === "completed")
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Withdrawal Requests</h1>
        <p className="text-sm text-slate-500 mt-1">
          Vendor early-payout requests. Approving marks the amount as paid and deducts it from their balance.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Awaiting review</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">{money(pendingTotal)}</div>
            <p className="text-xs text-slate-500 mt-1">
              {rows.filter((r) => r.status === "pending").length} request(s)
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Paid out</CardTitle>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">{money(paidTotal)}</div>
            <p className="text-xs text-slate-500 mt-1">Lifetime early payouts</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Total requests</CardTitle>
            <Wallet className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-slate-900">{rows.length}</div>
            <p className="text-xs text-slate-500 mt-1">All time</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="processed">Processed</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search vendor…"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-16 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <BadgeCheck className="h-10 w-10 mx-auto text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">No withdrawal requests here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>M-Pesa</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div className="font-medium text-slate-900">{vendorName(r)}</div>
                        <div className="text-xs text-slate-500">{r.vendor?.email}</div>
                      </TableCell>
                      <TableCell className="font-semibold">{money(r.amount)}</TableCell>
                      <TableCell className="text-sm text-slate-600">{r.mpesa_number}</TableCell>
                      <TableCell className="max-w-[220px] text-sm text-slate-600 truncate">
                        {r.reason || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {r.created_at ? format(new Date(r.created_at), "d MMM yyyy") : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${STATUS_STYLES[r.status] ?? "bg-slate-100 text-slate-600"} border-0 capitalize`}>
                          {r.status === "completed" ? "Paid" : r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {r.status === "pending" ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700"
                              onClick={() => { setActive(r); setDecision("approve"); setNotes(""); }}
                            >
                              <Check className="h-3.5 w-3.5 mr-1" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-200 hover:bg-red-50"
                              onClick={() => { setActive(r); setDecision("reject"); setNotes(""); }}
                            >
                              <X className="h-3.5 w-3.5 mr-1" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {r.reviewed_at ? format(new Date(r.reviewed_at), "d MMM yyyy") : "—"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!active} onOpenChange={(o) => { if (!o) { setActive(null); setDecision(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decision === "approve" ? "Approve early payout" : "Reject request"}
            </DialogTitle>
            <DialogDescription>
              {active && (
                <>
                  {vendorName(active)} — <strong>{money(active.amount)}</strong> to {active.mpesa_number}.
                  {decision === "approve"
                    ? " This marks the payout as paid and deducts it from their available balance."
                    : " The vendor will see this request as rejected."}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={decision === "approve" ? "Optional note (e.g. M-Pesa reference)" : "Reason for rejection"}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setActive(null); setDecision(null); }}>Cancel</Button>
            <Button
              onClick={submitDecision}
              disabled={saving}
              className={decision === "approve" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {decision === "approve" ? "Approve & mark paid" : "Reject request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminWithdrawalRequests;
