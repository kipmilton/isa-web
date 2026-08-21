// @ts-nocheck
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ChevronDown, ChevronUp, ExternalLink, TrendingUp, Users, BarChart3 } from "lucide-react";
import VendorManagerDashboard from "./VendorManagerDashboard";
import MarketingManagerDashboard from "./MarketingManagerDashboard";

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
  // Track which row has its detail panel open (user_id string or null)
  const [openDetail, setOpenDetail] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const trackedRoles = ["vendor_manager", "digital_marketing_manager"];

    const { data: employees } = await (supabase as any)
      .from("employees")
      .select("user_id, employee_role, first_name, last_name, status")
      .in("employee_role", trackedRoles)
      .eq("status", "active")
      .not("user_id", "is", null);

    const { data: adminRoleRows } = await (supabase as any)
      .from("admin_roles")
      .select("user_id, role")
      .in("role", trackedRoles)
      .eq("is_active", true);

    const adminsByKey = new Map<string, any>();
    (employees || []).forEach((e: any) => {
      adminsByKey.set(`${e.user_id}:${e.employee_role}`, {
        user_id: e.user_id,
        role: e.employee_role,
        employeeName: `${e.first_name || ""} ${e.last_name || ""}`.trim(),
      });
    });
    (adminRoleRows || []).forEach((a: any) => {
      const key = `${a.user_id}:${a.role}`;
      if (!adminsByKey.has(key)) adminsByKey.set(key, a);
    });
    const admins = Array.from(adminsByKey.values());

    const { data: targetsRows } = await (supabase as any)
      .from("employee_targets_config")
      .select("*");
    const targets: Record<string, number> = {};
    (targetsRows || []).forEach((r: any) => {
      const key = `${r.role}_${r.metric_key}`;
      targets[key] = (targets[key] || 0) + Number(r.target_value);
    });

    const userIds = admins.map((a: any) => a.user_id);
    const { data: profiles } = await (supabase as any)
      .from("profiles")
      .select("id, first_name, last_name, email")
      .in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
    const profMap: Record<string, any> = {};
    (profiles || []).forEach((p: any) => (profMap[p.id] = p));

    const [{ data: vLogs }, { data: cLogs }, { data: kLogs }] = await Promise.all([
      (supabase as any).from("vendor_manager_logs").select("user_id, status, outreach_count"),
      (supabase as any).from("marketing_content_logs").select("user_id, reach, leads"),
      (supabase as any).from("marketing_campaign_logs").select("user_id, reach, leads"),
    ]);

    const out: Row[] = admins.map((a: any) => {
      const v = (vLogs || []).filter((x: any) => x.user_id === a.user_id);
      const c = (cLogs || []).filter((x: any) => x.user_id === a.user_id);
      const k = (kLogs || []).filter((x: any) => x.user_id === a.user_id);
      const p = profMap[a.user_id] || {};
      return {
        user_id: a.user_id,
        role: a.role,
        name: a.employeeName || `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email || a.user_id.slice(0, 8),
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

  const toggleDetail = (userId: string) => {
    setOpenDetail(prev => (prev === userId ? null : userId));
  };

  if (loading) return (
    <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
      <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
      Loading team performance…
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Team Performance</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Overall progress across vendor and marketing managers.
          Click <strong>View Details</strong> on any row to see their full dashboard.
        </p>
      </div>

      {/* Summary table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Team Member</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Role</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Vendors / Content</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Onboarded / Campaigns</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Calls / Reach</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Accepted / Leads</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide min-w-[140px]">Progress</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600 text-xs uppercase tracking-wide">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-10 text-gray-400 text-sm">
                  No vendor_manager or digital_marketing_manager team members yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const isVm = r.role === "vendor_manager";
                const isOpen = openDetail === r.user_id;
                const pct = isVm
                  ? r.onboardTarget > 0
                    ? Math.min(100, Math.round((r.onboarded / r.onboardTarget) * 100))
                    : 0
                  : r.signupsTarget > 0
                  ? Math.min(100, Math.round((r.leads / r.signupsTarget) * 100))
                  : 0;

                return (
                  <>
                    {/* Summary row */}
                    <tr
                      key={r.user_id}
                      className={`transition-colors ${isOpen ? "bg-blue-50/60" : "hover:bg-gray-50"}`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            isVm ? "bg-orange-100 text-orange-700" : "bg-purple-100 text-purple-700"
                          }`}>
                            {r.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-gray-900">{r.name}</div>
                            <div className="text-xs text-gray-400">{r.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                          isVm
                            ? "bg-orange-100 text-orange-700"
                            : "bg-purple-100 text-purple-700"
                        }`}>
                          {isVm ? <Users className="w-3 h-3" /> : <BarChart3 className="w-3 h-3" />}
                          {isVm ? "Vendor Manager" : "Social Media Mgr"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700 font-medium">{isVm ? r.vendorsLogged : r.contentLogged}</td>
                      <td className="px-4 py-3 text-gray-700 font-medium">{isVm ? r.onboarded : r.campaignsRun}</td>
                      <td className="px-4 py-3 text-gray-700 font-medium">{isVm ? r.calls : r.reach.toLocaleString()}</td>
                      <td className="px-4 py-3 text-gray-700 font-medium">{isVm ? r.accepted : r.leads}</td>
                      <td className="px-4 py-3">
                        <div className="w-full">
                          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${isVm ? "bg-orange-400" : "bg-purple-400"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-xs text-gray-500 mt-1">{pct}% of target</div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleDetail(r.user_id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            isOpen
                              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                              : "bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50"
                          }`}
                        >
                          {isOpen
                            ? <><ChevronUp className="w-3.5 h-3.5" /> Hide</>
                            : <><ExternalLink className="w-3.5 h-3.5" /> View Details</>
                          }
                        </button>
                      </td>
                    </tr>

                    {/* Inline detail drawer */}
                    {isOpen && (
                      <tr key={`${r.user_id}-detail`}>
                        <td colSpan={8} className="p-0">
                          <div className="border-t border-blue-100 bg-gray-50/80">
                            {/* Detail header strip */}
                            <div className="px-6 py-3 flex items-center justify-between border-b border-blue-100 bg-blue-50">
                              <div className="flex items-center gap-2 text-sm font-medium text-blue-800">
                                <TrendingUp className="w-4 h-4" />
                                Full dashboard for <strong>{r.name}</strong>
                                <span className="text-blue-600 font-normal">—</span>
                                <span className="text-blue-600 font-normal text-xs">
                                  {isVm ? "Vendor Manager" : "Social Media Manager"}
                                </span>
                              </div>
                              <button
                                onClick={() => setOpenDetail(null)}
                                className="text-xs text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1"
                              >
                                <ChevronUp className="w-3.5 h-3.5" /> Collapse
                              </button>
                            </div>

                            {/* Embedded dashboard */}
                            <div className="px-6 py-4">
                              {isVm ? (
                                <VendorManagerDashboard
                                  userId={r.user_id}
                                  adminView={true}
                                  scopeToUser={true}
                                />
                              ) : (
                                <MarketingManagerDashboard
                                  userId={r.user_id}
                                  adminView={true}
                                  scopeToUser={true}
                                />
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
