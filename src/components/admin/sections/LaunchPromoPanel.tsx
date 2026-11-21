import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Copy, ExternalLink, Ticket, Gift, Percent, Save, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface PromoCodeRow {
  id: string;
  code: string;
  campaign_slug: string | null;
  description: string | null;
  discount_percent: number;
  max_discount_kes: number | null;
  max_uses_per_user: number | null;
  max_total_uses: number | null;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
}

const SITE_ORIGIN = "https://www.myplug.co.ke";

export default function LaunchPromoPanel() {
  const { toast } = useToast();
  const [promo, setPromo] = useState<PromoCodeRow | null>(null);
  const [redemptionCount, setRedemptionCount] = useState(0);
  const [totalDiscountKes, setTotalDiscountKes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [discountPercent, setDiscountPercent] = useState("5");
  const [maxDiscountKes, setMaxDiscountKes] = useState("");
  const [maxUsesPerUser, setMaxUsesPerUser] = useState("");
  const [maxTotalUses, setMaxTotalUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: promoRow, error } = await (supabase as any)
        .from("promo_codes")
        .select("*")
        .eq("code", "MYPLUG5")
        .maybeSingle();

      if (!error && promoRow) {
        setPromo(promoRow);
        setDiscountPercent(String(promoRow.discount_percent ?? 5));
        setMaxDiscountKes(promoRow.max_discount_kes != null ? String(promoRow.max_discount_kes) : "");
        setMaxUsesPerUser(promoRow.max_uses_per_user != null ? String(promoRow.max_uses_per_user) : "");
        setMaxTotalUses(promoRow.max_total_uses != null ? String(promoRow.max_total_uses) : "");
        setExpiresAt(promoRow.expires_at ? new Date(promoRow.expires_at).toISOString().slice(0, 16) : "");
        setIsActive(Boolean(promoRow.is_active));

        const { data: redemptions } = await (supabase as any)
          .from("promo_code_redemptions")
          .select("discount_amount")
          .eq("promo_code_id", promoRow.id);

        const rows = Array.isArray(redemptions) ? redemptions : [];
        setRedemptionCount(rows.length);
        setTotalDiscountKes(rows.reduce((sum: number, r: any) => sum + Number(r.discount_amount || 0), 0));
      }
    } catch (e) {
      console.error("Failed to load launch promo:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const copyLink = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link Copied", description: `${label} copied to clipboard.` });
    } catch {
      toast({ title: "Copy failed", description: url, variant: "destructive" });
    }
  };

  const handleSave = async () => {
    if (!promo) return;
    setSaving(true);
    try {
      const pct = Number(discountPercent);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 50) {
        throw new Error("Discount percent must be between 0.01 and 50.");
      }
      const { error } = await (supabase as any)
        .from("promo_codes")
        .update({
          discount_percent: pct,
          max_discount_kes: maxDiscountKes.trim() ? Number(maxDiscountKes) : null,
          max_uses_per_user: maxUsesPerUser.trim() ? Number(maxUsesPerUser) : null,
          max_total_uses: maxTotalUses.trim() ? Number(maxTotalUses) : null,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : promo.expires_at,
          is_active: isActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", promo.id);

      if (error) throw error;
      toast({ title: "Launch Promo Updated", description: `${promo.code} settings saved.` });
      await loadData();
    } catch (e: any) {
      toast({ title: "Update Failed", description: e.message || "Could not update promo code.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const campaignLinks = [
    {
      title: "Parking Ticket Prank (Poster QR)",
      subtitle: "Shows the VOID parking ticket prank reveal + MYPLUG5 copy pill",
      url: `${SITE_ORIGIN}/promo/ticket`,
      previewPath: "/promo/ticket",
      icon: Ticket,
    },
    {
      title: "Community & Waitlist Launch Gift",
      subtitle: "Shows 'We're live!' launch gift + MYPLUG5 copy pill for waitlist & users",
      url: `${SITE_ORIGIN}/promo/launch`,
      previewPath: "/promo/launch",
      icon: Gift,
    },
  ];

  return (
    <Card className="rounded-2xl border border-orange-200/70 dark:border-orange-900/50 bg-gradient-to-br from-orange-50/60 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 shadow-sm">
      <CardContent className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                <Percent className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Launch Campaign Links &amp; Promo Code
              </h2>
              <Badge className={isActive ? "bg-emerald-600 text-white" : "bg-slate-400 text-white"}>
                {isActive ? "Active" : "Paused"}
              </Badge>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Share these temporary 1-month launch links on posters, emails, or WhatsApp. Normal app/website visits are unaffected.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="rounded-xl self-start sm:self-auto">
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Shareable Campaign Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaignLinks.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.url} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <span className="p-2 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Input value={item.url} readOnly className="text-xs font-mono bg-slate-50 dark:bg-slate-900" />
                  <Button type="button" size="sm" variant="outline" onClick={() => copyLink(item.url, item.title)}>
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                  </Button>
                  <Button type="button" size="sm" variant="ghost" asChild>
                    <a href={item.previewPath} target="_blank" rel="noopener noreferrer" title="Preview page">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Promo Code Settings & Live Stats */}
        {promo ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 font-mono font-bold text-sm">
                  {promo.code}
                </span>
                <span className="text-xs text-slate-500">
                  Redemptions: <strong className="text-slate-900 dark:text-white">{redemptionCount}</strong>
                </span>
                <span className="text-xs text-slate-500">
                  Total Discounted: <strong className="text-slate-900 dark:text-white">KES {totalDiscountKes.toLocaleString()}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="launch-promo-active" className="text-xs font-medium">Campaign Active</Label>
                <Switch id="launch-promo-active" checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <Label className="text-xs">Discount %</Label>
                <Input type="number" step="0.5" min="1" max="50" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Max KES / Order (optional)</Label>
                <Input type="number" placeholder="Uncapped" value={maxDiscountKes} onChange={(e) => setMaxDiscountKes(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Max Uses / User (optional)</Label>
                <Input type="number" placeholder="Unlimited" value={maxUsesPerUser} onChange={(e) => setMaxUsesPerUser(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Max Total Uses (optional)</Label>
                <Input type="number" placeholder="Unlimited" value={maxTotalUses} onChange={(e) => setMaxTotalUses(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Expires At (UTC)</Label>
                <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={saving} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl">
                <Save className="w-4 h-4 mr-1.5" />
                {saving ? "Saving..." : "Save Promo Settings"}
              </Button>
            </div>
          </div>
        ) : !loading ? (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Run the <code>20261120160000_launch_promo_codes.sql</code> migration in Supabase to activate the <code>MYPLUG5</code> promo code controls.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
