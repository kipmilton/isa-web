// @ts-nocheck
import React, { useEffect, useState } from "react";
import { 
  BarChart3, 
  Store, 
  RefreshCw, 
  Unplug, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ShoppingBag, 
  Boxes, 
  DollarSign,
  Zap,
  Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

import { 
  VendorAnalyticsService, 
  VendorIntegrationMetadata, 
  AnalyticsData 
} from "@/services/vendorAnalyticsService";

import { AnalyticsOnboarding } from "../analytics/AnalyticsOnboarding";
import { AnalyticsOverviewCards } from "../analytics/AnalyticsOverviewCards";
import { AnalyticsSalesChart } from "../analytics/AnalyticsSalesChart";
import { AnalyticsTopProducts } from "../analytics/AnalyticsTopProducts";
import { AnalyticsInventory } from "../analytics/AnalyticsInventory";
import { AnalyticsOrderBreakdown } from "../analytics/AnalyticsOrderBreakdown";
import { AnalyticsRevenueSummary } from "../analytics/AnalyticsRevenueSummary";

interface VendorAnalyticsProps {
  user: any;
}

const VendorAnalytics: React.FC<VendorAnalyticsProps> = ({ user }) => {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);

  const [connected, setConnected] = useState(false);
  const [integration, setIntegration] = useState<VendorIntegrationMetadata | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    loadDashboard();
  }, [user.id]);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await VendorAnalyticsService.fetchDashboard();
      setConnected(Boolean(res.connected));
      setIntegration(res.integration || null);
      setAnalytics(res.analytics || null);
    } catch (err: any) {
      console.error("Error loading vendor analytics dashboard:", err);
      toast.error(err.message || "Failed to load store analytics.");
    } finally {
      setLoading(false);
    }
  };

  const handleSyncData = async () => {
    setSyncing(true);
    try {
      toast.info("Synchronizing data with your WooCommerce store...");
      const res = await VendorAnalyticsService.syncData();
      setAnalytics(res.analytics);
      setIntegration((prev) => prev ? { ...prev, last_sync_at: new Date().toISOString() } : null);
      toast.success("✓ Analytics synchronized successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to synchronize store data.");
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnectStore = async () => {
    setDisconnecting(true);
    try {
      await VendorAnalyticsService.disconnectStore();
      toast.success("Store disconnected successfully.");
      setShowDisconnectModal(false);
      setConnected(false);
      setIntegration(null);
      setAnalytics(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to disconnect store.");
    } finally {
      setDisconnecting(false);
    }
  };

  const formatLastSync = (isoString: string | null) => {
    if (!isoString) return "Just now";
    try {
      const date = new Date(isoString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch {
      return "Recently";
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center p-8 space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-orange-600" />
        <p className="text-sm font-semibold text-gray-600">Loading your Business Intelligence Dashboard...</p>
      </div>
    );
  }

  if (!connected) {
    return <AnalyticsOnboarding onConnected={loadDashboard} />;
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Connected Header Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-orange-100 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                Store Analytics
              </h1>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-bold text-xs flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Connected
              </Badge>
              <Badge variant="outline" className="border-purple-200 bg-purple-50 text-purple-700 text-xs font-semibold">
                WooCommerce
              </Badge>
            </div>
            <p className="text-xs text-gray-500 font-medium mt-1 flex items-center gap-2">
              <span>Store: <strong className="text-gray-800 font-bold">{integration?.store_url}</strong></span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-gray-400" /> Last updated: {formatLastSync(analytics?.last_sync_at || integration?.last_sync_at)}
              </span>
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSyncData}
            disabled={syncing}
            className="h-9 border-gray-200 text-xs font-bold hover:bg-orange-50 hover:text-orange-600 hover:border-orange-300 transition-all rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncing ? "animate-spin text-orange-600" : ""}`} />
            {syncing ? "Refreshing..." : "Refresh Data"}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDisconnectModal(true)}
            className="h-9 text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-xl"
          >
            <Unplug className="w-3.5 h-3.5 mr-1.5" /> Disconnect
          </Button>
        </div>
      </div>

      {/* Main Tabbed Analytics View */}
      {analytics && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="bg-gray-100/80 p-1 rounded-xl h-11 border border-gray-200">
            <TabsTrigger value="overview" className="text-xs font-bold rounded-lg px-4 py-1.5 data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">
              <BarChart3 className="w-3.5 h-3.5 mr-1.5" /> Overview
            </TabsTrigger>
            <TabsTrigger value="sales" className="text-xs font-bold rounded-lg px-4 py-1.5 data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">
              <DollarSign className="w-3.5 h-3.5 mr-1.5" /> Sales & Revenue
            </TabsTrigger>
            <TabsTrigger value="inventory" className="text-xs font-bold rounded-lg px-4 py-1.5 data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">
              <Boxes className="w-3.5 h-3.5 mr-1.5" /> Inventory & Stock ({analytics.low_stock_count + analytics.out_of_stock_count})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: OVERVIEW */}
          <TabsContent value="overview" className="space-y-6">
            <AnalyticsOverviewCards analytics={analytics} />
            <AnalyticsSalesChart salesTrend={analytics.sales_trend} />
            <AnalyticsTopProducts topProducts={analytics.top_products} />
          </TabsContent>

          {/* TAB 2: SALES & REVENUE */}
          <TabsContent value="sales" className="space-y-6">
            <AnalyticsRevenueSummary analytics={analytics} />
            <AnalyticsOrderBreakdown analytics={analytics} />
            <AnalyticsSalesChart salesTrend={analytics.sales_trend} />
          </TabsContent>

          {/* TAB 3: INVENTORY */}
          <TabsContent value="inventory" className="space-y-6">
            <AnalyticsInventory analytics={analytics} />
          </TabsContent>
        </Tabs>
      )}

      {/* Disconnect Confirmation Modal */}
      <Dialog open={showDisconnectModal} onOpenChange={setShowDisconnectModal}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Unplug className="w-5 h-5 text-rose-600" /> Disconnect Store?
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500 leading-relaxed pt-1">
              Disconnecting will stop MyPlug from retrieving real-time sales and inventory data from <strong className="text-gray-800">{integration?.store_url}</strong>. You can reconnect your store at any time.
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDisconnectModal(false)}
              className="h-9 text-xs font-semibold rounded-xl"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDisconnectStore}
              disabled={disconnecting}
              className="h-9 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl"
            >
              {disconnecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin text-white" />
                  Disconnecting...
                </>
              ) : (
                "Disconnect Store"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorAnalytics;
