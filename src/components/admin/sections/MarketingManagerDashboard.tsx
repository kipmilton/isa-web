// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import MonthSwitcher, { MonthValue } from "@/components/employee/MonthSwitcher";
import KpiCard from "@/components/employee/KpiCard";

interface Props {
  userId: string;
  adminView?: boolean;
  scopeToUser?: boolean;
}

const monthWindow = (month: 1 | 2 | 3) => {
  // Pin Month 1 = current month, 2 = next, 3 = next+1 (signups count is a rough metric)
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + (month - 1), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + month, 1);
  return { start: start.toISOString(), end: end.toISOString() };
};

export default function MarketingManagerDashboard({ userId, adminView = false, scopeToUser = false }: Props) {
  const [month, setMonth] = useState<MonthValue>("all");
  const [formMonth, setFormMonth] = useState<1 | 2 | 3>(1);
  const [targets, setTargets] = useState<Record<string, number>>({});
  const [content, setContent] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [signups, setSignups] = useState(0);

  const [cForm, setCForm] = useState({
    platform: "Instagram",
    content_type: "Post",
    description: "",
    published_date: "",
    reach: 0,
    engagement_rate: 0,
    leads: 0,
  });
  const [kForm, setKForm] = useState({
    name: "",
    platform: "Instagram",
    budget_kes: 0,
    reach: 0,
    clicks: 0,
    leads: 0,
    conversion_rate: 0,
    status: "active",
  });

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any)
        .from("employee_targets_config")
        .select("*")
        .eq("role", "digital_marketing_manager");
      const map: Record<string, number> = {};
      (data || []).forEach((r: any) => {
        map[`${r.month}_${r.metric_key}`] = Number(r.target_value);
      });
      setTargets(map);
    })();
  }, []);

  useEffect(() => {
    loadAll();
  }, [month, userId, adminView, scopeToUser]);

  const loadAll = async () => {
    let cQ = (supabase as any).from("marketing_content_logs").select("*");
    let kQ = (supabase as any).from("marketing_campaign_logs").select("*");
    if (month !== "all") {
      cQ = cQ.eq("month", month);
      kQ = kQ.eq("month", month);
    }
    if (!adminView || scopeToUser) {
      cQ = cQ.eq("user_id", userId);
      kQ = kQ.eq("user_id", userId);
    }
    const [{ data: c }, { data: k }] = await Promise.all([
      cQ.order("created_at", { ascending: false }),
      kQ.order("created_at", { ascending: false }),
    ]);
    setContent(c || []);
    setCampaigns(k || []);

    if (month === "all") {
      const { count } = await (supabase as any)
        .from("customer_waitlist_surveys")
        .select("*", { count: "exact", head: true });
      setSignups(count || 0);
    } else {
      const { start, end } = monthWindow(month as 1 | 2 | 3);
      const { count } = await (supabase as any)
        .from("customer_waitlist_surveys")
        .select("*", { count: "exact", head: true })
        .gte("created_at", start)
        .lt("created_at", end);
      setSignups(count || 0);
    }
  };

  const kpis = useMemo(() => {
    const totalReach =
      content.reduce((s, x) => s + (x.reach || 0), 0) +
      campaigns.reduce((s, x) => s + (x.reach || 0), 0);
    const avgEng =
      content.length === 0
        ? 0
        : content.reduce((s, x) => s + Number(x.engagement_rate || 0), 0) / content.length;
    const leads =
      content.reduce((s, x) => s + (x.leads || 0), 0) +
      campaigns.reduce((s, x) => s + (x.leads || 0), 0);
    return {
      signups,
      content: content.length,
      campaigns: campaigns.length,
      reach: totalReach,
      engagement: Math.round(avgEng * 10) / 10,
      leads,
    };
  }, [content, campaigns, signups]);

  const t = (k: string) =>
    month === "all"
      ? [1, 2, 3].reduce((s, m) => s + (targets[`${m}_${k}`] || 0), 0)
      : targets[`${month}_${k}`] || 0;

  const submitContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMonth = month === "all" ? formMonth : month;
    const { error } = await (supabase as any).from("marketing_content_logs").insert({
      user_id: userId,
      month: targetMonth,
      ...cForm,
      published_date: cForm.published_date || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Content logged");
    setCForm({ ...cForm, description: "", reach: 0, engagement_rate: 0, leads: 0 });
    loadAll();
  };

  const submitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMonth = month === "all" ? formMonth : month;
    if (!kForm.name.trim()) return toast.error("Campaign name required");
    const { error } = await (supabase as any).from("marketing_campaign_logs").insert({
      user_id: userId,
      month: targetMonth,
      ...kForm,
    });
    if (error) return toast.error(error.message);
    toast.success("Campaign logged");
    setKForm({ ...kForm, name: "", budget_kes: 0, reach: 0, clicks: 0, leads: 0, conversion_rate: 0 });
    loadAll();
  };

  const removeContent = async (id: string) => {
    await (supabase as any).from("marketing_content_logs").delete().eq("id", id);
    setContent((p) => p.filter((x) => x.id !== id));
  };
  const removeCampaign = async (id: string) => {
    await (supabase as any).from("marketing_campaign_logs").delete().eq("id", id);
    setCampaigns((p) => p.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold">Digital Marketing Dashboard</h2>
          <p className="text-sm text-gray-500">Content, campaigns and waitlist growth.</p>
        </div>
        <MonthSwitcher value={month} onChange={setMonth} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Waitlist Signups" value={kpis.signups} target={t("signups")} showProgress />
        <KpiCard label="Content Published" value={kpis.content} target={t("content")} showProgress />
        <KpiCard label="Campaigns Run" value={kpis.campaigns} target={t("campaigns")} showProgress />
        <KpiCard label="Total Reach" value={kpis.reach.toLocaleString()} target={t("reach")} showProgress />
        <KpiCard label="Engagement" value={kpis.engagement} suffix="%" target={t("engagement_rate")} showProgress />
        <KpiCard label="Leads" value={kpis.leads} target={t("leads")} showProgress />
      </div>

      {!adminView && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Content form */}
          <form
            onSubmit={submitContent}
            className="bg-white border border-border/60 rounded-lg p-5 space-y-3"
          >
            <h3 className="font-semibold">Log content</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Platform</Label>
                <Input value={cForm.platform} onChange={(e) => setCForm({ ...cForm, platform: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <Input value={cForm.content_type} onChange={(e) => setCForm({ ...cForm, content_type: e.target.value })} />
              </div>
              <div className="space-y-1 col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={cForm.description}
                  onChange={(e) => setCForm({ ...cForm, description: e.target.value })}
                  rows={2}
                />
              </div>
              <div className="space-y-1">
                <Label>Published</Label>
                <Input
                  type="date"
                  value={cForm.published_date}
                  onChange={(e) => setCForm({ ...cForm, published_date: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Reach</Label>
                <Input
                  type="number"
                  value={cForm.reach}
                  onChange={(e) => setCForm({ ...cForm, reach: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Engagement %</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={cForm.engagement_rate}
                  onChange={(e) => setCForm({ ...cForm, engagement_rate: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Leads</Label>
                <Input
                  type="number"
                  value={cForm.leads}
                  onChange={(e) => setCForm({ ...cForm, leads: Number(e.target.value) })}
                />
              </div>
            </div>
            <Button
              type="submit"
              style={{ backgroundColor: "#F5A623" }}
              className="text-white hover:opacity-90"
            >
              Add content
            </Button>

            <div className="mt-3 space-y-1">
              {content.length === 0 ? (
                <p className="text-xs text-gray-500">No content logged this month.</p>
              ) : (
                content.map((c) => (
                  <div
                    key={c.id}
                    className="flex justify-between items-center text-sm py-1.5 border-t border-border/60"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{c.description || c.content_type}</div>
                      <div className="text-xs text-gray-500">
                        {c.platform} · reach {c.reach} · {c.engagement_rate}% · {c.leads} leads
                      </div>
                    </div>
                    <button onClick={() => removeContent(c.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </form>

          {/* Campaign form */}
          <form
            onSubmit={submitCampaign}
            className="bg-white border border-border/60 rounded-lg p-5 space-y-3"
          >
            <h3 className="font-semibold">Log campaign</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 col-span-2">
                <Label>Name</Label>
                <Input value={kForm.name} onChange={(e) => setKForm({ ...kForm, name: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label>Platform</Label>
                <Input value={kForm.platform} onChange={(e) => setKForm({ ...kForm, platform: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Budget (KES)</Label>
                <Input
                  type="number"
                  value={kForm.budget_kes}
                  onChange={(e) => setKForm({ ...kForm, budget_kes: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Reach</Label>
                <Input
                  type="number"
                  value={kForm.reach}
                  onChange={(e) => setKForm({ ...kForm, reach: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Clicks</Label>
                <Input
                  type="number"
                  value={kForm.clicks}
                  onChange={(e) => setKForm({ ...kForm, clicks: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Leads</Label>
                <Input
                  type="number"
                  value={kForm.leads}
                  onChange={(e) => setKForm({ ...kForm, leads: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Conversion %</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={kForm.conversion_rate}
                  onChange={(e) => setKForm({ ...kForm, conversion_rate: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Input value={kForm.status} onChange={(e) => setKForm({ ...kForm, status: e.target.value })} />
              </div>
            </div>
            <Button
              type="submit"
              style={{ backgroundColor: "#F5A623" }}
              className="text-white hover:opacity-90"
            >
              Add campaign
            </Button>

            <div className="mt-3 space-y-1">
              {campaigns.length === 0 ? (
                <p className="text-xs text-gray-500">No campaigns logged this month.</p>
              ) : (
                campaigns.map((c) => (
                  <div
                    key={c.id}
                    className="flex justify-between items-center text-sm py-1.5 border-t border-border/60"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{c.name}</div>
                      <div className="text-xs text-gray-500">
                        {c.platform} · KES {c.budget_kes} · reach {c.reach} · {c.leads} leads
                      </div>
                    </div>
                    <button onClick={() => removeCampaign(c.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
