// @ts-nocheck
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Row {
  user_id: string;
  role: string;
  name: string;
  email: string;
  vendorsLogged: number;
  onboarded: number;
  calls: number;
  accepted: number;
  refused: number;
  onboardTarget: number;
  contentLogged: number;
  campaignsRun: number;
  reach: number;
  leads: number;
  signupsTarget: number;
}

export default function AdminTeamPerformance() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    const { data: admins } = await (supabase as any)
      .from("admin_roles")
      .select("user_id, role")
      .in("role", ["vendor_manager", "digital_marketing_manager"])
      .eq("is_active", true);

    const { data: targetsRows } = await (supabase as any)
      .from("employee_targets_config")
      .select("*")
      .eq("month", 1);
    const targets: Record<string, number> = {};
    (targetsRows || []).forEach((r: any) => (targets[`${r.role}_${r.metric_key}`] = Number(r.target_value)));

    const userIds = (admins || []).map((a: any) => a.user_id);
    const { data: profiles } = await (supabase as any)
      .from("profiles")
      .select("id, first_name, last_name, email")
      .in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
    const profMap: Record<string, any> = {};
    (profiles || []).forEach((p: any) => (profMap[p.id] = p));

    const [{ data: vLogs }, { data: cLogs }, { data: kLogs }] = await Promise.all([
      (supabase as any).from("vendor_manager_logs").select("user_id, status, outreach_count").eq("month", 1),
      (supabase as any).from("marketing_content_logs").select("user_id, reach, leads").eq("month", 1),
      (supabase as any).from("marketing_campaign_logs").select("user_id, reach, leads").eq("month", 1),
    ]);

    const out: Row[] = (admins || []).map((a: any) => {
      const v = (vLogs || []).filter((x: any) => x.user_id === a.user_id);
      const c = (cLogs || []).filter((x: any) => x.user_id === a.user_id);
      const k = (kLogs || []).filter((x: any) => x.user_id === a.user_id);
      const p = profMap[a.user_id] || {};
      return {
        user_id: a.user_id,
        role: a.role,
        name: `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email || a.user_id.slice(0, 8),
        email: p.email || "",
        vendorsLogged: v.length,
        onboarded: v.filter((x: any) => x.status === "onboarded").length,
        calls: v.reduce((s: number, x: any) => s + (x.outreach_count || 0), 0),
        accepted: v.filter((x: any) => x.status === "accepted").length,
        refused: v.filter((x: any) => x.status === "refused").length,
        onboardTarget: targets["vendor_manager_onboarded"] || 0,
        contentLogged: c.length,
        campaignsRun: k.length,
        reach: c.reduce((s, x) => s + (x.reach || 0), 0) + k.reduce((s, x) => s + (x.reach || 0), 0),
        leads: c.reduce((s, x) => s + (x.leads || 0), 0) + k.reduce((s, x) => s + (x.leads || 0), 0),
        signupsTarget: targets["digital_marketing_manager_signups"] || 0,
      };
    });
    setRows(out);
    setLoading(false);
  };

  if (loading) return <div className="p-6 text-sm text-gray-500">Loading team performance…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Team Performance</h2>
        <p className="text-sm text-gray-500">Month 1 progress across vendor and marketing managers.</p>
      </div>
      <div className="bg-white border border-border/60 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Vendors / Content</th>
              <th className="px-3 py-2">Onboarded / Campaigns</th>
              <th className="px-3 py-2">Calls / Signups</th>
              <th className="px-3 py-2">Accepted / Reach</th>
              <th className="px-3 py-2">Refused / Leads</th>
              <th className="px-3 py-2 min-w-[160px]">Month 1 Progress</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-6 text-gray-500">
                  No vendor_manager or digital_marketing_manager team members yet. Add one from Admin Management.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const isVm = r.role === "vendor_manager";
                const pct = isVm
                  ? r.onboardTarget > 0
                    ? Math.min(100, Math.round((r.onboarded / r.onboardTarget) * 100))
                    : 0
                  : r.signupsTarget > 0
                  ? Math.min(100, Math.round((r.leads / r.signupsTarget) * 100))
                  : 0;
                return (
                  <tr key={r.user_id} className="border-t border-border/60">
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-gray-500">{r.email}</div>
                    </td>
                    <td className="px-3 py-2 capitalize">{r.role.replace(/_/g, " ")}</td>
                    <td className="px-3 py-2">{isVm ? r.vendorsLogged : r.contentLogged}</td>
                    <td className="px-3 py-2">{isVm ? r.onboarded : r.campaignsRun}</td>
                    <td className="px-3 py-2">{isVm ? r.calls : "—"}</td>
                    <td className="px-3 py-2">{isVm ? r.accepted : r.reach.toLocaleString()}</td>
                    <td className="px-3 py-2">{isVm ? r.refused : r.leads}</td>
                    <td className="px-3 py-2">
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#F5A623]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">{pct}%</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
