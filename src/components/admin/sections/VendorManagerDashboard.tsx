// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import MonthSwitcher, { MonthValue } from "@/components/employee/MonthSwitcher";
import KpiCard from "@/components/employee/KpiCard";

const CATEGORIES = [
  "Fashion & Apparel",
  "Beauty & Personal Care",
  "Electronics & Gadgets",
  "Home & Living",
  "Gifts & Corporate Gifting",
  "Retail Store",
  "E-Commerce Business",
  "Experiences & Activities",
];

const STATUS_COLORS: Record<string, string> = {
  onboarded: "bg-green-100 text-green-800",
  accepted: "bg-yellow-100 text-yellow-800",
  refused: "bg-red-100 text-red-800",
  undecided: "bg-amber-100 text-amber-800",
};

interface Props {
  userId: string;
  /** When true, fetch every employee's logs (admin view). Otherwise just current user. */
  adminView?: boolean;
  scopeToUser?: boolean;
}

export default function VendorManagerDashboard({ userId, adminView = false, scopeToUser = false }: Props) {
  const [month, setMonth] = useState<MonthValue>("all");
  const [formMonth, setFormMonth] = useState<1 | 2 | 3>(1);
  const [targets, setTargets] = useState<Record<string, number>>({});
  const [logs, setLogs] = useState<any[]>([]);
  const [form, setForm] = useState({
    brand_name: "",
    contact_email: "",
    phone: "",
    outreach_count: 1,
    status: "undecided",
    category: CATEGORIES[0],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadTargets();
  }, []);

  useEffect(() => {
    loadLogs();
  }, [month, userId, adminView, scopeToUser]);

  const loadTargets = async () => {
    const { data } = await (supabase as any)
      .from("employee_targets_config")
      .select("*")
      .eq("role", "vendor_manager");
    const map: Record<string, number> = {};
    (data || []).forEach((r: any) => {
      map[`${r.month}_${r.metric_key}`] = Number(r.target_value);
    });
    setTargets(map);
  };

  const loadLogs = async () => {
    let q = (supabase as any)
      .from("vendor_manager_logs")
      .select("*")
      .order("created_at", { ascending: false });
    if (month !== "all") q = q.eq("month", month);
    if (!adminView || scopeToUser) q = q.eq("user_id", userId);
    const { data, error } = await q;
    if (error) {
      console.error(error);
      return;
    }
    setLogs(data || []);
  };

  const target = (key: string) =>
    month === "all"
      ? [1, 2, 3].reduce((s, m) => s + (targets[`${m}_${key}`] || 0), 0)
      : targets[`${month}_${key}`] || 0;

  const kpis = useMemo(() => {
    const onboarded = logs.filter((l) => l.status === "onboarded").length;
    const accepted = logs.filter((l) => l.status === "accepted").length;
    const refused = logs.filter((l) => l.status === "refused").length;
    const outreach = logs.reduce((s, l) => s + (l.outreach_count || 0), 0);
    const onboardTarget = target("onboarded");
    return {
      logged: logs.length,
      onboarded,
      onboardTarget,
      remaining: Math.max(0, onboardTarget - onboarded),
      outreach,
      outreachTarget: target("outreach"),
      accepted,
      refused,
    };
  }, [logs, targets, month]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.brand_name.trim()) {
      toast.error("Brand name is required");
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any).from("vendor_manager_logs").insert({
      user_id: userId,
      month: month === "all" ? formMonth : month,
      ...form,
      outreach_count: Number(form.outreach_count) || 0,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Vendor logged");
    setForm({
      brand_name: "",
      contact_email: "",
      phone: "",
      outreach_count: 1,
      status: "undecided",
      category: CATEGORIES[0],
    });
    loadLogs();
  };

  const remove = async (id: string) => {
    const { error } = await (supabase as any)
      .from("vendor_manager_logs")
      .delete()
      .eq("id", id);
    if (error) return toast.error(error.message);
    setLogs((prev) => prev.filter((l) => l.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold">Vendor Manager Dashboard</h2>
          <p className="text-sm text-gray-500">Track outreach and onboarding progress.</p>
        </div>
        <MonthSwitcher value={month} onChange={setMonth} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Vendors Logged" value={kpis.logged} />
        <KpiCard
          label="Onboarded"
          value={kpis.onboarded}
          target={kpis.onboardTarget}
          showProgress
        />
        <KpiCard label="Target Remaining" value={kpis.remaining} target={kpis.onboardTarget} />
        <KpiCard
          label="Calls / Outreach"
          value={kpis.outreach}
          target={kpis.outreachTarget}
          showProgress
        />
        <KpiCard label="Accepted" value={kpis.accepted} />
        <KpiCard label="Refused" value={kpis.refused} />
      </div>

      {!adminView && (
        <form
          onSubmit={submit}
          className="bg-white border border-border/60 rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div className="md:col-span-2">
            <h3 className="font-semibold mb-1">Log a vendor interaction</h3>
            <p className="text-sm text-gray-500">
              Saved under your account for Month {month === "all" ? formMonth : month}.
            </p>
          </div>
          {month === "all" && (
            <div className="space-y-1 md:col-span-2">
              <Label>Log into month</Label>
              <Select
                value={String(formMonth)}
                onValueChange={(v) => setFormMonth(Number(v) as 1 | 2 | 3)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Month 1</SelectItem>
                  <SelectItem value="2">Month 2</SelectItem>
                  <SelectItem value="3">Month 3</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label>Brand name</Label>
            <Input
              value={form.brand_name}
              onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Contact email</Label>
            <Input
              type="email"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Phone number</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Calls / outreach made</Label>
            <Input
              type="number"
              min={0}
              value={form.outreach_count}
              onChange={(e) => setForm({ ...form, outreach_count: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="undecided">Undecided</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="refused">Refused</SelectItem>
                <SelectItem value="onboarded">Onboarded</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <Button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: "#F5A623" }}
              className="text-white hover:opacity-90"
            >
              {saving ? "Saving..." : "Add vendor"}
            </Button>
          </div>
        </form>
      )}

      <div className="bg-white border border-border/60 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border/60">
          <h3 className="font-semibold">Vendor pipeline — Month {month}</h3>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No vendors logged yet.</div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-gray-600">
                  <tr>
                    <th className="px-4 py-2">Brand</th>
                    <th className="px-4 py-2">Category</th>
                    <th className="px-4 py-2">Contact</th>
                    <th className="px-4 py-2">Calls</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-t border-border/60">
                      <td className="px-4 py-2 font-medium">{l.brand_name}</td>
                      <td className="px-4 py-2 text-gray-600">{l.category}</td>
                      <td className="px-4 py-2 text-gray-600">
                        {l.contact_email || l.phone || "—"}
                      </td>
                      <td className="px-4 py-2">{l.outreach_count}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            STATUS_COLORS[l.status]
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        {(!adminView || l.user_id === userId) && (
                          <button
                            onClick={() => remove(l.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile */}
            <div className="md:hidden divide-y divide-border/60">
              {logs.map((l) => (
                <div key={l.id} className="p-4 flex justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{l.brand_name}</div>
                    <div className="text-xs text-gray-500">{l.category}</div>
                    <div className="text-xs text-gray-500 truncate">
                      {l.contact_email || l.phone || "—"} · {l.outreach_count} calls
                    </div>
                    <span
                      className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-xs ${
                        STATUS_COLORS[l.status]
                      }`}
                    >
                      {l.status}
                    </span>
                  </div>
                  {(!adminView || l.user_id === userId) && (
                    <button onClick={() => remove(l.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
