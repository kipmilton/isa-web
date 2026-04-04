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
  { value: "gpt-4o", label: "GPT-4o (OpenAI)" },
  { value: "deepseek-chat", label: "DeepSeek Chat" },
];

const FEATURE_KEYS = [
  { key: "chat_model", label: "Chat Model" },
  { key: "search_model", label: "Search Model" },
  { key: "summary_model", label: "Summary Model" },
];

interface AISettings {
  active_ai_model?: string;
  chat_model?: string;
  search_model?: string;
  summary_model?: string;
  last_changed_by?: string;
  last_changed_at?: string;
  [key: string]: any;
}

interface AIStats {
  total_requests_today?: number;
  success_rate?: number;
  avg_response_time_ms?: number;
  total_tokens?: number;
  by_model?: Record<string, { requests: number; tokens: number }>;
}

const AdminAISettings = () => {
  const [settings, setSettings] = useState<AISettings>({});
  const [stats, setStats] = useState<AIStats>({});
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState<string | null>(null);

  const callEdgeFunction = useCallback(async (body: any) => {
    const { data, error } = await supabase.functions.invoke("myplug-chat", { body });
    if (error) throw error;
    return data;
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await callEdgeFunction({ action: "get_ai_settings" });
      setSettings(data?.settings || data || {});
    } catch (err) {
      console.error("Failed to fetch AI settings:", err);
    }
  }, [callEdgeFunction]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await callEdgeFunction({ action: "get_ai_stats" });
      setStats(data?.stats || data || {});
    } catch (err) {
      console.error("Failed to fetch AI stats:", err);
    }
  }, [callEdgeFunction]);

  const updateSetting = useCallback(async (key: string, value: string) => {
    setSwitching(key);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await callEdgeFunction({
        action: "update_ai_setting",
        key,
        value,
        userId: user?.id,
      });
      toast.success(`Model updated to ${MODEL_OPTIONS.find(m => m.value === value)?.label || value}`);
      await fetchSettings();
    } catch (err) {
      console.error("Failed to update AI setting:", err);
      toast.error("Failed to update model setting");
    } finally {
      setSwitching(null);
    }
  }, [callEdgeFunction, fetchSettings]);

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

      {/* Active Model Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Brain className="w-5 h-5" /> Active Model</CardTitle>
          <CardDescription>This model is used for all customer chats. Changes take effect immediately — no redeploy needed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Select
              value={activeModel}
              onValueChange={(v) => updateSetting("active_ai_model", v)}
              disabled={switching === "active_ai_model"}
            >
              <SelectTrigger className="w-[260px]">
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
              {activeModel === "gpt-4o" ? "OpenAI" : "DeepSeek"}
            </Badge>
          </div>
          {settings.last_changed_by && (
            <p className="text-xs text-muted-foreground">
              Last changed by {settings.last_changed_by}{settings.last_changed_at ? ` on ${new Date(settings.last_changed_at).toLocaleString()}` : ""}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Per-Feature Model Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Zap className="w-5 h-5" /> Per-Feature Model Selection</CardTitle>
          <CardDescription>Override the active model for specific features. Leave on the same model to use the global setting.</CardDescription>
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

      {/* Usage Dashboard */}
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

          {Object.keys(byModel).length > 0 && (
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
          )}

          {Object.keys(byModel).length === 0 && (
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
