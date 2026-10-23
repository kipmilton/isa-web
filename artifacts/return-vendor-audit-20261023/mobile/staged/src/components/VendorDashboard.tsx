import VendorPendingOrderPrompt from '@/components/vendor/VendorPendingOrderPrompt';
import { useVendorOrders } from "@/hooks/useVendorOrders";
import { vendorOrderMetrics, vendorPeriodStart, awaitingVendor } from "@/lib/vendorOrderMetrics";
import VendorOrderAlerts, { VendorRecentOrders } from "@/components/vendor/VendorOrderAlerts";
import { useBackDismiss } from "@/hooks/useBackDismiss";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Menu, X, Home, Store, Package, RotateCcw, Wallet, Star, Ticket,
  Headset, Settings, Sun, Moon, LogOut, Clock, TrendingUp, Pencil,
  ChevronLeft, Upload, Loader2, Check, ShieldCheck, ShoppingCart, Image as ImageIcon
} from "lucide-react";
import { useTheme } from "next-themes";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// Lazy-loaded Sub-components for optimal performance
const VendorProductManagement = React.lazy(() => import("./VendorProductManagement"));
const VendorOrders = React.lazy(() => import("./VendorOrders"));
const VendorReviews = React.lazy(() => import("./VendorReviews"));
const VendorPayments = React.lazy(() => import("./VendorPayments"));
const VendorWallet = React.lazy(() => import("./VendorWallet"));
const VendorSettings = React.lazy(() => import("./VendorSettings"));
const VendorSubscription = React.lazy(() => import("./VendorSubscription"));
const VendorReturns = React.lazy(() => import("./vendor/sections/VendorReturns"));
const VendorSupport = React.lazy(() => import("./vendor/VendorSupport"));

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";
const NAVY = "#12294B";
const RED = "#E24B4A";

function tokens(theme: "light" | "dark") {
  const dark = theme === "dark";
  return {
    dark,
    bg: dark ? "#151109" : "#FFFFFF",
    cardBg: dark ? "#1F1911" : "#FAF8F5",
    border: dark ? "#3A2F20" : "#EFE7DD",
    text: dark ? "#F7F1E8" : "#1F1B16",
    subtext: dark ? "#B8A896" : "#6B645C",
    panelBg: dark ? "#1F1911" : "#FFFFFF",
  };
}

const FILTERS = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "all", label: "All time" },
];

const NAV_ITEMS = [
  { id: "home", icon: Home, label: "Home" },
  { id: "store", icon: Store, label: "My store" },
  { id: "orders", icon: Package, label: "Orders" },
  { id: "returns", icon: RotateCcw, label: "Returns" },
  { id: "payments", icon: Wallet, label: "Payments" },
  { id: "reviews", icon: Star, label: "Customer reviews" },
  { id: "wallet", icon: Wallet, label: "Wallet" },
  { id: "support", icon: Headset, label: "Tickets" },
  { id: "settings", icon: Settings, label: "Settings" },
];

interface VendorDashboardProps {
  user: any;
  onLogout: () => void;
  onSwitchToCustomer?: () => void;
}

interface AnalyticsData {
  earnings: number;
  pending: number;
  sold: number;
  listed: number;
  rating: number;
  response: string;
  trend: number[];
}

export default function VendorDashboard({ user, onLogout, onSwitchToCustomer }: VendorDashboardProps) {
  const { toast } = useToast();
  const { theme: nextTheme, setTheme: setNextTheme, resolvedTheme } = useTheme();
  
  // Theme state
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("myplug_vendor_theme") as "light" | "dark" | null;
    if (saved) return saved;
    return (resolvedTheme === "dark" || nextTheme === "dark") ? "dark" : "light";
  });
  const T = tokens(theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme === "dark" ? "dark" : "light";
    localStorage.setItem("myplug_vendor_theme", theme);
    if (setNextTheme) {
      setNextTheme(theme);
    }
  }, [theme, setNextTheme]);

  // Navigation section
  const [activeSection, setActiveSection] = useState<string>(() => {
    return localStorage.getItem("myplug_vendor_active_section") || "home";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useBackDismiss(sidebarOpen, () => setSidebarOpen(false));

  const vendorOrders = useVendorOrders(user?.id);
  const pendingOrderCount = vendorOrders.orders.filter(awaitingVendor).length;
  // Time filter for home analytics
  const [filter, setFilter] = useState<string>("all");

  // Vendor Profile info
  const [profile, setProfile] = useState<{
    vendorName: string;
    logoSrc: string;
    storeDescription: string;
  }>({
    vendorName: user?.brand_name || user?.company || user?.name || "My Store",
    logoSrc: user?.logo_url || user?.avatar_url || "",
    storeDescription: user?.store_description || user?.preferences?.store_description || "Welcome to our store! Browse our verified products below."
  });

  // Edit Store Info Modal state
  const [isEditingStore, setIsEditingStore] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLogoUrl, setEditLogoUrl] = useState("");
  const [newLogoFile, setNewLogoFile] = useState<File | null>(null);
  const [savingStoreInfo, setSavingStoreInfo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Live analytics state
  const [analytics, setAnalytics] = useState<Record<string, AnalyticsData>>({
    today: { earnings: 0, pending: 0, sold: 0, listed: 0, rating: 0, response: "Not tracked", trend: [0, 0, 0, 0, 0, 0, 0] },
    week: { earnings: 0, pending: 0, sold: 0, listed: 0, rating: 0, response: "Not tracked", trend: [0, 0, 0, 0, 0, 0, 0] },
    month: { earnings: 0, pending: 0, sold: 0, listed: 0, rating: 0, response: "Not tracked", trend: [0, 0, 0, 0, 0, 0, 0] },
    all: { earnings: 0, pending: 0, sold: 0, listed: 0, rating: 0, response: "Not tracked", trend: [0, 0, 0, 0, 0, 0, 0] },
  });

  // Top Product & Storefront Products
  const [topProduct, setTopProduct] = useState<{
    id?: string;
    name: string;
    unitsSold: number;
    revenue: number;
    image?: string | null;
  } | null>(null);

  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Save active section
  useEffect(() => {
    if (activeSection) {
      localStorage.setItem("myplug_vendor_active_section", activeSection);
    }
  }, [activeSection]);

  // Load Vendor Profile Details
  useEffect(() => {
    if (!user?.id) return;

    (supabase as any)
      .from("profiles")
      .select("id, brand_name, company, logo_url, avatar_url, first_name, last_name, store_description, preferences")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }: any) => {
        if (data) {
          const vName = data.brand_name || data.company || 
            (data.first_name && data.last_name ? `${data.first_name} ${data.last_name}` : data.first_name) ||
            user.name || "My Store";
          
          let prefsDesc: string | null = null;
          if (data.preferences) {
            try {
              const parsed = typeof data.preferences === 'string' ? JSON.parse(data.preferences) : data.preferences;
              prefsDesc = parsed?.store_description || null;
            } catch {
              prefsDesc = null;
            }
          }
          const vDesc = data.store_description || prefsDesc || "Welcome to our store! Browse our verified products below.";
          const vLogo = data.logo_url || data.avatar_url || "";

          setProfile({
            vendorName: vName,
            logoSrc: vLogo,
            storeDescription: vDesc
          });
        }
      })
      .catch((err: any) => console.error("Error loading vendor profile:", err));
  }, [user?.id]);

  // Fetch Vendor Stats, Orders, and Products
  useEffect(() => {
    if (!user?.id) return;
    fetchVendorStatsAndProducts();
  }, [user?.id, vendorOrders.data]);

  const fetchVendorStatsAndProducts = async () => {
    setLoadingData(true);
    try {
      // 1. Fetch vendor products
      const { data: products } = await supabase
        .from("products")
        .select("id, name, price, main_image, images, rating, review_count, is_active, created_at")
        .eq("vendor_id", user.id)
        .order("created_at", { ascending: false });

      const productList = products || [];
      const activeProducts = productList.filter((p: any) => p.is_active !== false);
      setStoreProducts(activeProducts.slice(0, 4));

      // Calculate rating
      const ratedProducts = productList.filter((p: any) => Number(p.rating || p.average_rating) > 0);
      const avgRating = ratedProducts.length > 0
        ? Number((ratedProducts.reduce((sum: number, p: any) => sum + Number(p.rating || p.average_rating), 0) / ratedProducts.length).toFixed(1))
        : 0.0;

      const items = vendorOrders.orders.filter((o:any)=>!['cancelled','refunded','vendor_rejected','failed'].includes(o.status)).flatMap((o: any) => (o.items || []).map((i: any) => ({...i,order_id:o.id,orders:o})));

      // Calculate metrics per timeframe
      const now = new Date();
      const startOfToday = vendorPeriodStart('today', now);
      const startOfWeek = vendorPeriodStart('week', now);
      const startOfMonth = vendorPeriodStart('month', now);

      const computeMetrics = (sinceMs: number) => {
        const filteredItems = items.filter((it: any) => {
          const itemDate = new Date(it.orders?.created_at || it.created_at).getTime();
          return itemDate >= sinceMs;
        });

        const earnings = filteredItems.reduce((acc: number, it: any) => acc + (Number(it.total_price) || 0), 0);
        const sold = filteredItems.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0);

        // Pending orders count in this timeframe
        const uniqueOrders = new Map<string, any>();
        filteredItems.forEach((it: any) => {
          if (it.orders) uniqueOrders.set(it.orders.id, it.orders);
        });
        const pending = Array.from(uniqueOrders.values()).filter(awaitingVendor).length;

        // Daily trend (last 7 days)
        const dailyCounts = [0, 0, 0, 0, 0, 0, 0];
        filteredItems.forEach((it: any) => {
          const date = new Date(it.orders?.created_at || it.created_at);
          const day = date.getDay(); // 0 is Sun, 1 is Mon...
          const idx = (day + 6) % 7; // Convert to Mon (0) - Sun (6)
          dailyCounts[idx] += Number(it.total_price) || 1;
        });

        // Ensure trend has visual baseline if empty
        const finalTrend = dailyCounts;

        return {
          earnings,
          pending,
          sold,
          listed: activeProducts.length,
          rating: avgRating,
          response: "Not tracked",
          trend: finalTrend
        };
      };

      setAnalytics({
        today: computeMetrics(startOfToday),
        week: computeMetrics(startOfWeek),
        month: computeMetrics(startOfMonth),
        all: computeMetrics(0)
      });

      // 3. Compute Top Product
      const productSalesMap: Record<string, { unitsSold: number; revenue: number }> = {};
      items.forEach((it: any) => {
        if (!it.product_id) return;
        if (!productSalesMap[it.product_id]) {
          productSalesMap[it.product_id] = { unitsSold: 0, revenue: 0 };
        }
        productSalesMap[it.product_id].unitsSold += Number(it.quantity) || 1;
        productSalesMap[it.product_id].revenue += Number(it.total_price) || 0;
      });

      let topPId: string | null = null;
      let maxRev = -1;
      Object.entries(productSalesMap).forEach(([pId, val]) => {
        if (val.revenue > maxRev) {
          maxRev = val.revenue;
          topPId = pId;
        }
      });

      if (topPId) {
        const matchingProduct = productList.find((p: any) => p.id === topPId);
        if (matchingProduct) {
          setTopProduct({
            id: matchingProduct.id,
            name: matchingProduct.name,
            unitsSold: productSalesMap[topPId].unitsSold,
            revenue: productSalesMap[topPId].revenue,
            image: matchingProduct.main_image || (Array.isArray(matchingProduct.images) ? matchingProduct.images[0] : null)
          });
        }
      } else { setTopProduct(null); }

    } catch (error) {
      console.error("Error fetching vendor stats:", error);
    } finally {
      setLoadingData(false);
    }
  };

  // Open Edit Store Info Modal
  const handleOpenEditStore = () => {
    setEditName(profile.vendorName);
    setEditDescription(profile.storeDescription);
    setEditLogoUrl(profile.logoSrc);
    setNewLogoFile(null);
    setIsEditingStore(true);
  };

  // Upload Logo to Supabase Storage
  const uploadLogoFile = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop() || 'png';
    const filePath = `vendor-logos/${user.id}/logo-${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, {
        cacheControl: '31536000',
        upsert: true
      });

    if (uploadError) {
      const { error: avatarError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '31536000',
          upsert: true
        });
      if (avatarError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      return data.publicUrl;
    }

    const { data } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  // Save Store Info
  const handleSaveStoreInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      toast({
        title: "Store Name Required",
        description: "Please enter a valid store name.",
        variant: "destructive"
      });
      return;
    }

    setSavingStoreInfo(true);
    try {
      let finalLogo = editLogoUrl;
      if (newLogoFile) {
        finalLogo = await uploadLogoFile(newLogoFile);
      }

      // Fetch existing preferences
      const { data: curProfile } = await supabase
        .from("profiles")
        .select("preferences")
        .eq("id", user.id)
        .maybeSingle();

      let currentPreferences = curProfile?.preferences || {};
      if (typeof currentPreferences === 'string') {
        try { currentPreferences = JSON.parse(currentPreferences); } catch { currentPreferences = {}; }
      }

      const updatedPreferences = {
        ...(currentPreferences && typeof currentPreferences === 'object' && !Array.isArray(currentPreferences) ? currentPreferences : {}),
        store_description: editDescription.trim()
      };

      // Update profiles table
      const { error } = await supabase
        .from("profiles")
        .update({
          brand_name: editName.trim(),
          company: editName.trim(),
          logo_url: finalLogo,
          avatar_url: finalLogo,
          store_description: editDescription.trim(),
          preferences: updatedPreferences
        })
        .eq("id", user.id);

      if (error) throw error;

      // Update state
      setProfile({
        vendorName: editName.trim(),
        logoSrc: finalLogo,
        storeDescription: editDescription.trim()
      });

      setIsEditingStore(false);
      toast({
        title: "Storefront Updated",
        description: "Your store name, logo, and description have been updated.",
      });
    } catch (err: any) {
      console.error("Error updating store info:", err);
      toast({
        title: "Update Failed",
        description: err.message || "Failed to update store info. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSavingStoreInfo(false);
    }
  };

  const actualMetrics = vendorOrderMetrics(vendorOrders.orders, filter);
  const currentAnalytics = {...(analytics[filter] || analytics.all), earnings:actualMetrics.totalSales,pending:actualMetrics.pendingOrders,sold:actualMetrics.productsSold};
  const maxTrend = Math.max(...currentAnalytics.trend, 1);

  // Greeting based on time
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? "Good morning," : currentHour < 18 ? "Good afternoon," : "Good evening,";

  return (
    <div className={`min-h-screen w-full transition-colors font-sans antialiased ${theme === "dark" ? "dark" : ""}`} style={{ backgroundColor: T.bg }}>
      <VendorPendingOrderPrompt vendorId={user.id} onOpenOrders={() => setActiveSection('orders')} />
      
      {/* Sub-Section View (Orders, Store, Reviews, Wallet, Payments, Returns, Support, Settings) */}
      {activeSection !== "home" ? (
        <div className="mx-auto w-full max-w-5xl transition-colors min-h-screen flex flex-col" style={{ backgroundColor: T.bg }}>
          {/* Sub-section Top Header Bar */}
          <header 
            className="sticky top-0 z-30 flex items-center justify-between border-b px-4 pt-[calc(var(--sat)+0.75rem)] pb-3.5 backdrop-blur-md transition-colors"
            style={{ backgroundColor: `${T.cardBg}E6`, borderColor: T.border }}
          >
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setActiveSection("home")}
                className="flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1.5 transition hover:opacity-80"
                style={{ backgroundColor: T.border, color: T.text }}
              >
                <ChevronLeft className="h-4 w-4" /> Home
              </button>
              <h1 className="text-base font-bold capitalize" style={{ color: T.text }}>
                {activeSection === "store" ? "My Store" : activeSection === "support" ? "Support & Tickets" : activeSection.replace("-", " ")}
              </h1>
            </div>

            <button
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:opacity-80"
              style={{ backgroundColor: T.cardBg, borderColor: T.border }}
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" style={{ color: T.text }} />
            </button>
          </header>

          <div className="flex justify-end px-4"><VendorOrderAlerts vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>
          {/* Sub-section Main View Container */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <React.Suspense
              fallback={
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500 mb-3"></div>
                  <p className="text-xs font-semibold" style={{ color: T.subtext }}>Loading section...</p>
                </div>
              }
            >
              {activeSection === "store" && (
                <VendorProductManagement
                  user={user}
                  onNavigateToSubscription={() => setActiveSection("subscription")}
                />
              )}
              {activeSection === "orders" && <VendorOrders vendorId={user.id} theme={theme} />}
              {activeSection === "returns" && <VendorReturns vendorId={user.id} theme={theme} />}
              {activeSection === "payments" && <VendorPayments vendorId={user.id} theme={theme} />}
              {activeSection === "reviews" && <VendorReviews vendorId={user.id} theme={theme} />}
              {activeSection === "wallet" && <VendorWallet vendorId={user.id} theme={theme} />}
              {activeSection === "support" && <VendorSupport vendorId={user.id} theme={theme} />}
              {activeSection === "subscription" && <VendorSubscription />}
              {activeSection === "settings" && <VendorSettings vendorId={user.id} defaultTab="account" theme={theme} />}
            </React.Suspense>
          </main>
        </div>
      ) : (
        /* Home Dashboard View */
        <div className="relative mx-auto w-full max-w-md transition-colors pb-16" style={{ backgroundColor: T.bg }}>
          
          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-[calc(var(--sat)+1rem)]">
            <div className="flex items-center gap-2.5">
              <div 
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl overflow-hidden border shadow-sm"
                style={{ backgroundColor: T.cardBg, borderColor: T.border }}
              >
                {profile.logoSrc ? (
                  <img src={profile.logoSrc} alt={profile.vendorName} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-sm font-bold" style={{ color: ORANGE }}>
                    {profile.vendorName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <p className="text-xs font-medium" style={{ color: T.subtext }}>{greeting}</p>
                <p className="text-base font-bold truncate max-w-[200px]" style={{ color: T.text }}>{profile.vendorName}</p>
              </div>
            </div>

            <button
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:opacity-80"
              style={{ backgroundColor: T.cardBg, borderColor: T.border }}
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" style={{ color: T.text }} />
            </button>
          </div>

          <div className="flex justify-end px-4"><VendorOrderAlerts vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>
          <div className="px-4"><VendorRecentOrders vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>
          {vendorOrders.isError && <p role="alert" className="px-4">Orders could not be refreshed. Please try again.</p>}
          {/* Filter Pills */}
          <div className="mt-5 flex gap-2 px-4 overflow-x-auto no-scrollbar">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition shrink-0"
                style={{
                  backgroundColor: filter === f.id ? ORANGE : T.cardBg,
                  color: filter === f.id ? "white" : T.text,
                  border: `1px solid ${filter === f.id ? ORANGE : T.border}`
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Stats Header */}
          <p className="mb-2.5 mt-6 px-4 text-xs font-bold uppercase tracking-wider" style={{ color: T.subtext }}>
            Store performance
          </p>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-2.5 px-4">
            <StatCard
              T={T}
              label="Total sales"
              value={`KSh ${currentAnalytics.earnings.toLocaleString()}`}
              icon={TrendingUp}
              accent={ORANGE}
            />
            <StatCard
              T={T}
              label="Pending orders"
              value={currentAnalytics.pending}
              icon={Package}
              accent={NAVY}
            />
            <StatCard
              T={T}
              label="Sold / listed"
              value={`${currentAnalytics.sold} / ${currentAnalytics.listed}`}
              icon={Store}
              accent={TEAL}
            />
            <StatCard
              T={T}
              label="Avg rating"
              value={currentAnalytics.rating}
              icon={Star}
              accent={ORANGE}
            />
          </div>

          {/* Response Time Card */}
          <div className="mt-2.5 px-4">
            <div className="flex items-center justify-between rounded-xl p-3 border" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
              <span className="flex items-center gap-2 text-xs font-medium" style={{ color: T.subtext }}>
                <Clock className="h-4 w-4" style={{ color: TEAL }} /> Ticket response time
              </span>
              <span className="text-sm font-bold" style={{ color: T.text }}>{currentAnalytics.response}</span>
            </div>
          </div>

          {/* Earnings Trend */}
          <div className="mt-5 px-4">
            <div className="rounded-2xl p-4 border" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
              <p className="text-xs font-bold" style={{ color: T.text }}>Earnings trend</p>
              <div className="mt-4 flex h-20 items-end gap-2">
                {currentAnalytics.trend.map((v, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-md transition-all duration-300"
                    style={{
                      height: `${Math.max((v / maxTrend) * 100, 10)}%`,
                      backgroundColor: i === currentAnalytics.trend.length - 1 ? ORANGE : T.dark ? "#3A2F20" : "#E2D7C9",
                    }}
                  />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[11px] font-semibold" style={{ color: T.subtext }}>
                <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
              </div>
            </div>
          </div>

          {/* Top Product */}
          {topProduct && (
            <div className="mt-5 px-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: T.subtext }}>Top product</p>
              <div className="flex items-center gap-3 rounded-2xl p-3.5 border" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
                <div 
                  className="h-14 w-14 flex-shrink-0 rounded-xl overflow-hidden border flex items-center justify-center"
                  style={{ backgroundColor: T.panelBg, borderColor: T.border }}
                >
                  {topProduct.image ? (
                    <img src={topProduct.image} alt={topProduct.name} className="h-full w-full object-cover" />
                  ) : (
                    <Package className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: T.text }}>{topProduct.name}</p>
                  <p className="text-xs font-medium" style={{ color: T.subtext }}>{topProduct.unitsSold} units sold</p>
                </div>
                <p className="text-sm font-extrabold shrink-0" style={{ color: ORANGE }}>
                  KSh {topProduct.revenue.toLocaleString()}
                </p>
              </div>
            </div>
          )}

          {/* Storefront Preview — How Customers See This Store */}
          <div className="mt-6 px-4 pb-8">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: T.subtext }}>Your storefront</p>
              <span className="text-[11px] font-medium" style={{ color: T.subtext }}>Customer preview</span>
            </div>

            <div className="overflow-hidden rounded-2xl border shadow-sm" style={{ borderColor: T.border, backgroundColor: T.cardBg }}>
              {/* Logo, Name, Description — Editable */}
              <div className="flex items-start gap-3.5 p-4">
                <div 
                  className="h-14 w-14 flex-shrink-0 rounded-2xl overflow-hidden border flex items-center justify-center"
                  style={{ backgroundColor: T.panelBg, borderColor: T.border }}
                >
                  {profile.logoSrc ? (
                    <img src={profile.logoSrc} alt={profile.vendorName} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-lg font-extrabold" style={{ color: ORANGE }}>
                      {profile.vendorName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold truncate" style={{ color: T.text }}>{profile.vendorName}</p>
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed line-clamp-2" style={{ color: T.subtext }}>
                    {profile.storeDescription}
                  </p>
                </div>

                <button
                  onClick={handleOpenEditStore}
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border transition hover:scale-105"
                  style={{
                    backgroundColor: T.dark ? "#3A2410" : "#FFF4EA",
                    borderColor: T.dark ? "#603714" : "#FFE0C8"
                  }}
                  aria-label="Edit store info"
                  title="Edit store info"
                >
                  <Pencil className="h-3.5 w-3.5" style={{ color: ORANGE }} />
                </button>
              </div>

              {/* Products Listed Publicly */}
              {storeProducts.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 border-t p-3" style={{ borderColor: T.border }}>
                  {storeProducts.map((p) => {
                    const img = p.image_url || (Array.isArray(p.images) ? p.images[0] : null);
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => setActiveSection("store")}
                        className="overflow-hidden rounded-xl border cursor-pointer transition hover:opacity-90"
                        style={{ backgroundColor: T.panelBg, borderColor: T.border }}
                      >
                        <div className="h-24 w-full flex items-center justify-center bg-slate-100 dark:bg-slate-900 overflow-hidden">
                          {img ? (
                            <img src={img} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            <Package className="h-6 w-6 text-slate-300" />
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="line-clamp-1 text-xs font-semibold" style={{ color: T.text }}>{p.name}</p>
                          <p className="mt-0.5 text-xs font-bold" style={{ color: ORANGE }}>KSh {Number(p.price).toLocaleString()}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border-t p-6 text-center" style={{ borderColor: T.border }}>
                  <Package className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs" style={{ color: T.subtext }}>No listed products yet.</p>
                  <button
                    onClick={() => setActiveSection("store")}
                    className="mt-2 text-xs font-bold underline"
                    style={{ color: ORANGE }}
                  >
                    Add your first product
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Store Info Modal */}
      {isEditingStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div 
            className="w-full max-w-md rounded-3xl p-5 border shadow-2xl space-y-4"
            style={{ backgroundColor: T.panelBg, borderColor: T.border }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: T.border }}>
              <div className="flex items-center gap-2">
                <Store className="h-5 w-5" style={{ color: ORANGE }} />
                <h3 className="text-base font-bold" style={{ color: T.text }}>Edit Store Info</h3>
              </div>
              <button 
                onClick={() => setIsEditingStore(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStoreInfo} className="space-y-3.5">
              {/* Logo Selection & Preview */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: T.text }}>Store Logo</label>
                <div className="flex items-center gap-3">
                  <div 
                    className="h-16 w-16 rounded-2xl border flex items-center justify-center overflow-hidden shrink-0"
                    style={{ backgroundColor: T.cardBg, borderColor: T.border }}
                  >
                    {newLogoFile ? (
                      <img src={URL.createObjectURL(newLogoFile)} alt="Preview" className="h-full w-full object-cover" />
                    ) : editLogoUrl ? (
                      <img src={editLogoUrl} alt="Store logo" className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setNewLogoFile(file);
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl text-xs flex items-center gap-1.5 h-8"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload new logo
                    </Button>
                    <p className="text-[10px] mt-1" style={{ color: T.subtext }}>PNG, JPG or WEBP (Square recommended)</p>
                  </div>
                </div>
              </div>

              {/* Store Name Input */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: T.text }}>Store / Brand Name</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Coastline Apparel"
                  className="rounded-xl text-xs h-9"
                  style={{ backgroundColor: T.cardBg, borderColor: T.border, color: T.text }}
                  required
                />
              </div>

              {/* Store Description Input */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: T.text }}>Store Description</label>
                <Textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Tell customers what makes your store and products unique..."
                  rows={3}
                  className="rounded-xl text-xs"
                  style={{ backgroundColor: T.cardBg, borderColor: T.border, color: T.text }}
                />
                <p className="text-[10px] mt-1" style={{ color: T.subtext }}>
                  This description is displayed to customers on your storefront and product details.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: T.border }}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingStore(false)}
                  className="rounded-xl text-xs h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingStoreInfo}
                  size="sm"
                  className="rounded-xl text-xs h-9 font-bold text-white flex items-center gap-1.5"
                  style={{ backgroundColor: ORANGE }}
                >
                  {savingStoreInfo ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" /> Save Changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sidebar Drawer */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
          <div
            className="safe-area-sidebar fixed inset-y-0 right-0 z-50 flex w-64 flex-col shadow-2xl transition-transform animate-in slide-in-from-right"
            style={{ backgroundColor: T.panelBg }}
          >
            {/* Sidebar Header */}
            <div
              className="flex items-center justify-between px-4 py-3.5 border-b"
              style={{ borderColor: T.border }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div 
                  className="h-7 w-7 rounded-md overflow-hidden border shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: T.cardBg, borderColor: T.border }}
                >
                  {profile.logoSrc ? (
                    <img src={profile.logoSrc} alt={profile.vendorName} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold" style={{ color: ORANGE }}>
                      {profile.vendorName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold truncate" style={{ color: T.text }}>{profile.vendorName}</p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" style={{ color: T.subtext }} />
              </button>
            </div>

            {/* Sidebar Nav Items */}
            <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
              {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
                const isActive = activeSection === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setActiveSection(id);
                      setSidebarOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition"
                    style={{
                      backgroundColor: isActive ? (T.dark ? "#3A2410" : "#FFF4EA") : "transparent",
                      color: isActive ? ORANGE : T.text
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" style={{ color: isActive ? ORANGE : T.subtext }} />
                    {label}{id === "orders" && pendingOrderCount > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 text-xs text-white">{pendingOrderCount}</span>}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Bottom Footer: Theme Switcher & Logout */}
            <div className="p-2.5 border-t space-y-1" style={{ borderColor: T.border }}>
              <div className="flex items-center justify-between rounded-xl px-3 py-2">
                <span className="flex items-center gap-2 text-sm font-medium" style={{ color: T.text }}>
                  {theme === "light" ? <Sun className="h-4 w-4" style={{ color: T.subtext }} /> : <Moon className="h-4 w-4" style={{ color: T.subtext }} />}
                  Theme
                </span>
                <button
                  onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
                  className="relative h-6 w-11 rounded-full transition-colors"
                  style={{ backgroundColor: theme === "dark" ? ORANGE : T.border }}
                  aria-label="Toggle theme"
                >
                  <span
                    className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all shadow-sm"
                    style={{ left: theme === "dark" ? "22px" : "2px" }}
                  />
                </button>
              </div>

              <button
                onClick={onLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition hover:bg-red-50 dark:hover:bg-red-950/30"
                style={{ color: RED }}
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ T, label, value, icon: Icon, accent }: { T: any; label: string; value: string | number; icon: any; accent: string }) {
  return (
    <div className="rounded-2xl p-3.5 border shadow-sm" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold" style={{ color: T.subtext }}>{label}</span>
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: `${accent}1A` }}
        >
          <Icon className="h-3.5 w-3.5" style={{ color: accent }} />
        </span>
      </div>
      <p className="mt-2 text-base sm:text-lg font-extrabold tracking-tight" style={{ color: T.text }}>{value}</p>
    </div>
  );
}
