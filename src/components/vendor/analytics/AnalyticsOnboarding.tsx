// @ts-nocheck
import React, { useState } from "react";
import { 
  Store, 
  Key, 
  Lock, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  HelpCircle,
  Zap,
  ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { VendorAnalyticsService, AnalyticsConnectParams } from "@/services/vendorAnalyticsService";

interface AnalyticsOnboardingProps {
  onConnected: () => void;
}

export const AnalyticsOnboarding: React.FC<AnalyticsOnboardingProps> = ({ onConnected }) => {
  const [storeUrl, setStoreUrl] = useState("");
  const [consumerKey, setConsumerKey] = useState("");
  const [consumerSecret, setConsumerSecret] = useState("");
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; details?: any } | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);

  const validateInputs = (): AnalyticsConnectParams | null => {
    const trimmedUrl = storeUrl.trim();
    const trimmedKey = consumerKey.trim();
    const trimmedSecret = consumerSecret.trim();

    if (!trimmedUrl) {
      toast.error("Please enter your WooCommerce store URL.");
      return null;
    }

    if (!trimmedKey) {
      toast.error("Please enter your Consumer Key.");
      return null;
    }

    if (!trimmedSecret) {
      toast.error("Please enter your Consumer Secret.");
      return null;
    }

    return {
      storeUrl: trimmedUrl,
      consumerKey: trimmedKey,
      consumerSecret: trimmedSecret,
    };
  };

  const handleTestConnection = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const params = validateInputs();
    if (!params) return;

    setTesting(true);
    setTestResult(null);

    try {
      const res = await VendorAnalyticsService.testConnection(params);
      setTestResult({
        success: true,
        message: res.message || "✓ Connection successful!",
        details: res,
      });
      toast.success("✓ Connection test passed!");
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || "Connection failed. Check store URL and API keys.",
      });
      toast.error(err.message || "Connection failed.");
    } finally {
      setTesting(false);
    }
  };

  const handleConnectStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const params = validateInputs();
    if (!params) return;

    setConnecting(true);

    try {
      toast.info("Connecting store and synchronizing initial analytics...");
      await VendorAnalyticsService.connectStore(params);
      toast.success("✓ Store connected successfully!");
      onConnected();
    } catch (err: any) {
      toast.error(err.message || "Failed to connect store.");
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-4 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="pb-2 border-b border-gray-200">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
          Connect Your Ecommerce Store
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Connect your WooCommerce website to unlock real-time sales trends, order intelligence, top selling products, and inventory stock alerts right inside your MyPlug Vendor Portal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Setup Form */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-gray-200 shadow-sm bg-white">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Store className="w-5 h-5 text-orange-600" /> Store Connection Settings
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Enter your store URL and WooCommerce REST API keys. Credentials are stored securely server-side.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleConnectStore} className="space-y-4">
                {/* Platform Selector */}
                <div className="space-y-1.5">
                  <Label htmlFor="platform" className="text-xs font-semibold text-gray-700">
                    Store Platform
                  </Label>
                  <div className="p-3 border border-orange-200 bg-orange-50/50 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-purple-600 text-white flex items-center justify-center font-black text-sm">
                        Wo
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-900">WooCommerce / WordPress</p>
                        <p className="text-[11px] text-gray-500">REST API v3 Integration</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-orange-300 text-orange-700 bg-white text-[10px] font-bold">
                      Supported
                    </Badge>
                  </div>
                </div>

                {/* Store URL */}
                <div className="space-y-1.5">
                  <Label htmlFor="storeUrl" className="text-xs font-semibold text-gray-700">
                    Store URL *
                  </Label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="storeUrl"
                      type="url"
                      required
                      placeholder="https://yourstore.com"
                      value={storeUrl}
                      onChange={(e) => setStoreUrl(e.target.value)}
                      className="pl-9 h-10 text-xs rounded-xl border-gray-200 focus:border-orange-500 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                {/* Consumer Key */}
                <div className="space-y-1.5">
                  <Label htmlFor="consumerKey" className="text-xs font-semibold text-gray-700">
                    Consumer Key *
                  </Label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="consumerKey"
                      type="text"
                      required
                      placeholder="ck_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      value={consumerKey}
                      onChange={(e) => setConsumerKey(e.target.value)}
                      className="pl-9 h-10 text-xs font-mono rounded-xl border-gray-200 focus:border-orange-500 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                {/* Consumer Secret */}
                <div className="space-y-1.5">
                  <Label htmlFor="consumerSecret" className="text-xs font-semibold text-gray-700">
                    Consumer Secret *
                  </Label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      id="consumerSecret"
                      type="password"
                      required
                      placeholder="cs_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      value={consumerSecret}
                      onChange={(e) => setConsumerSecret(e.target.value)}
                      className="pl-9 h-10 text-xs font-mono rounded-xl border-gray-200 focus:border-orange-500 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                {/* Test Result Message */}
                {testResult && (
                  <div className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    testResult.success 
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}>
                    {testResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p className="font-semibold">{testResult.message}</p>
                      {testResult.details?.previewCount !== undefined && (
                        <p className="text-[11px] opacity-90">
                          Store URL: {testResult.details.storeUrl}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTestConnection}
                    disabled={testing || connecting}
                    className="h-10 border-gray-200 hover:bg-gray-50 text-xs font-semibold flex-1 rounded-xl"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin text-orange-600" />
                        Testing Connection...
                      </>
                    ) : (
                      "Test Connection"
                    )}
                  </Button>

                  <Button
                    type="submit"
                    disabled={testing || connecting}
                    className="h-10 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold flex-1 rounded-xl shadow-md shadow-orange-600/20"
                  >
                    {connecting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin text-white" />
                        Connecting & Syncing...
                      </>
                    ) : (
                      "Connect Store"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Instructions Sidebar */}
        <div className="space-y-6">
          <Card className="border-gray-200 shadow-sm bg-gradient-to-b from-gray-50 to-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-orange-600" /> Where to find keys
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-gray-600">
              <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                <li>Log in to your <strong>WordPress Admin Dashboard</strong>.</li>
                <li>Go to <strong>WooCommerce → Settings</strong>.</li>
                <li>Click the <strong>Advanced</strong> tab at the top.</li>
                <li>Click <strong>REST API</strong>.</li>
                <li>Click <strong>Add Key</strong>.</li>
                <li>Set Description: <code className="bg-gray-200 px-1 py-0.5 rounded text-[10px] font-mono">MyPlug Analytics</code>.</li>
                <li>Set Permissions: <strong>Read</strong> (or Read/Write).</li>
                <li>Click <strong>Generate API Key</strong>.</li>
                <li>Copy your <strong>Consumer Key</strong> and <strong>Consumer Secret</strong> and paste them here.</li>
              </ol>

              <div className="pt-2 border-t border-gray-100">
                <a
                  href="https://woocommerce.com/document/woocommerce-rest-api/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-orange-600 font-semibold hover:underline text-[11px]"
                >
                  Official WooCommerce Docs <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
