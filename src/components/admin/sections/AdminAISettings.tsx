// @ts-nocheck
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Brain, Zap, Clock, BarChart3, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

const MODEL_OPTIONS = [
  { value: "gpt-4o", label: "GPT-4o (OpenAI)", provider: "OpenAI" },
  { value: "deepseek-chat", label: "DeepSeek Chat", provider: "DeepSeek" },
  { value: "kimi-k2", label: "Kimi K2.5 (Moonshot AI)", provider: "Moonshot" },
  { value: "kimi-k2.5", label: "Kimi K2.5 (Moonshot AI)", provider: "Moonshot" },
  { value: "kimi-k2.6", label: "Kimi K2.6 (Moonshot AI)", provider: "Moonshot" },
  { value: "kimi-k2-thinking", label: "Kimi K2 Thinking (Moonshot AI)", provider: "Moonshot" },
];

const SETTING_KEYS = ["active_ai_model", "chat_model", "search_model", "summary_model"];

const FEATURE_KEYS = [
  { key: "chat_model", label: "Chat Model" },
  { key: "search_model", label: "Search Model" },
  { key: "summary_model", label: "Summary Model" },
];

interface AISettings {
  [key: string]: string;
}

interface AIStats {
  total_requests_today: number;
  success_rate: number;
  avg_response_time_ms: number;
  total_tokens: number;
  by_model: Record<string, { requests: number; tokens: number }>;
}

const AdminAISettings = () => {
  const [settings, setSettings] = useState<AISettings>({});
  const [stats, setStats] = useState<AIStats>({ total_requests_today: 0, success_rate: 0, avg_response_time_ms: 0, total_tokens: 0, by_model: {} });
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value, updated_at, updated_by")
        .in("key", SETTING_KEYS);
      if (error) throw error;
      const map: AISettings = {};
      data?.forEach((row: any) => {
        map[row.key] = row.value;
        if (row.key === "active_ai_model") {
          map._last_changed_by = row.updated_by || "";
          map._last_changed_at = row.updated_at || "";
        }
      });
      setSettings(map);
    } catch (err) {
      console.error("Failed to fetch AI settings:", err);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from("ai_request_logs")
        .select("model_used, success, response_time_ms, tokens_used")
        .gte("created_at", todayStart.toISOString());

      if (error) throw error;
      const rows = data || [];
      const total = rows.length;
      const successes = rows.filter(r => r.success).length;
      const avgMs = total > 0 ? rows.reduce((s, r) => s + (r.response_time_ms || 0), 0) / total : 0;
      const totalTokens = rows.reduce((s, r) => s + (r.tokens_used || 0), 0);

      const byModel: Record<string, { requests: number; tokens: number }> = {};
      rows.forEach(r => {
        const m = r.model_used || "unknown";
        if (!byModel[m]) byModel[m] = { requests: 0, tokens: 0 };
        byModel[m].requests++;
        byModel[m].tokens += r.tokens_used || 0;
      });

      setStats({
        total_requests_today: total,
        success_rate: total > 0 ? (successes / total) * 100 : 0,
        avg_response_time_ms: avgMs,
        total_tokens: totalTokens,
        by_model: byModel,
      });
    } catch (err) {
      console.error("Failed to fetch AI stats:", err);
    }
  }, []);

  const updateSetting = useCallback(async (key: string, value: string) => {
    setSwitching(key);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("app_settings")
        .upsert({ key, value, updated_by: user?.id || null, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) throw error;
      toast.success(`Model updated to ${MODEL_OPTIONS.find(m => m.value === value)?.label || value}`);
      await fetchSettings();
    } catch (err) {
      console.error("Failed to update AI setting:", err);
      toast.error("Failed to update model setting");
    } finally {
      setSwitching(null);
    }
  }, [fetchSettings]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchSettings(), fetchStats()]);
      setLoading(false);
    };
    load();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [fetchSettings, fetchStats]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeModel = settings.active_ai_model || "gpt-4o";
  const byModel = stats.by_model || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">AI Model Management</h2>
          <p className="text-sm text-muted-foreground">Manage which AI model powers customer chats across web & mobile</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { fetchSettings(); fetchStats(); }}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Brain className="w-5 h-5" /> Active Model</CardTitle>
          <CardDescription>This model is used for all customer chats. Changes take effect immediately.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Select
              value={activeModel}
              onValueChange={(v) => updateSetting("active_ai_model", v)}
              disabled={switching === "active_ai_model"}
            >
              <SelectTrigger className="w-full sm:w-[260px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODEL_OPTIONS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {switching === "active_ai_model" && <Loader2 className="w-4 h-4 animate-spin" />}
            <Badge variant={activeModel === "gpt-4o" ? "default" : "secondary"}>
              {MODEL_OPTIONS.find(m => m.value === activeModel)?.provider || "Unknown"}
            </Badge>
          </div>
          {settings._last_changed_at && (
            <p className="text-xs text-muted-foreground">
              Last changed {settings._last_changed_at ? `on ${new Date(settings._last_changed_at).toLocaleString()}` : ""}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Zap className="w-5 h-5" /> Per-Feature Model Selection</CardTitle>
          <CardDescription>Override the active model for specific features.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FEATURE_KEYS.map(({ key, label }) => (
              <div key={key} className="space-y-2">
                <label className="text-sm font-medium">{label}</label>
                <Select
                  value={settings[key] || activeModel}
                  onValueChange={(v) => updateSetting(key, v)}
                  disabled={switching === key}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_OPTIONS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><BarChart3 className="w-5 h-5" /> Live Usage Dashboard</CardTitle>
          <CardDescription>Auto-refreshes every 30 seconds</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Requests Today" value={stats.total_requests_today ?? 0} />
            <StatCard label="Success Rate" value={`${(stats.success_rate ?? 0).toFixed(1)}%`} />
            <StatCard label="Avg Response" value={`${Math.round(stats.avg_response_time_ms ?? 0)} ms`} icon={<Clock className="w-4 h-4" />} />
            <StatCard label="Total Tokens" value={(stats.total_tokens ?? 0).toLocaleString()} />
          </div>

          {Object.keys(byModel).length > 0 ? (
            <div>
              <h4 className="text-sm font-medium mb-3">Breakdown by Model</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(byModel).map(([model, data]: [string, any]) => (
                  <div key={model} className="border rounded-lg p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{MODEL_OPTIONS.find(m => m.value === model)?.label || model}</span>
                      <Badge variant="outline">{data.requests ?? 0} requests</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{(data.tokens ?? 0).toLocaleString()} tokens used</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">No usage data available yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const StatCard = ({ label, value, icon }: { label: string; value: string | number; icon?: React.ReactNode }) => (
  <div className="border rounded-lg p-4 text-center">
    <div className="flex items-center justify-center gap-1 mb-1">
      {icon}
      <span className="text-2xl font-bold">{value}</span>
    </div>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

export default AdminAISettings;
