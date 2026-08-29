// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const cleanText = (value: unknown): string => {
  if (!value) return "";
  return String(value)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
};

const toNumber = (value: unknown): number => {
  const num = Number.parseFloat(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(num) ? num : 0;
};

const normalizeStoreUrl = (storeUrl: unknown): URL => {
  if (!storeUrl || typeof storeUrl !== "string") {
    throw new Error("Enter a valid store URL.");
  }

  let url: URL;
  try {
    const trimmed = storeUrl.trim();
    const formatted = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
    url = new URL(formatted);
  } catch {
    throw new Error("Enter a valid WooCommerce store URL, for example https://example.com.");
  }

  if (url.protocol !== "https:") {
    throw new Error("WooCommerce imports require a secure HTTPS store URL.");
  }

  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
};

const friendlyWooError = (status: number, payload: unknown): string => {
  const message = typeof payload === "object" && payload !== null && "message" in payload
    ? cleanText((payload as { message?: unknown }).message)
    : "";

  if (status === 401 || status === 403) {
    return "Invalid API credentials. Check the WooCommerce consumer key and consumer secret.";
  }
  if (status === 404) {
    return "WooCommerce REST API unavailable. Confirm the store is running WooCommerce and REST API is enabled.";
  }
  if (status >= 500) {
    return "The store server took too long or experienced an internal error. Try again later.";
  }
  return message || `WooCommerce API returned HTTP ${status}. Check your store URL and credentials.`;
};

// Perform authenticated WooCommerce REST API GET call
async function fetchWooApi(storeUrl: URL, endpoint: string, consumerKey: string, consumerSecret: string, params: Record<string, string> = {}) {
  const targetUrl = new URL(`${storeUrl.origin}${storeUrl.pathname}/wp-json/wc/v3/${endpoint.replace(/^\/+/, "")}`);
  for (const [key, val] of Object.entries(params)) {
    targetUrl.searchParams.set(key, val);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const authHeader = `Basic ${btoa(`${consumerKey}:${consumerSecret}`)}`;
    const response = await fetch(targetUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authHeader,
        "User-Agent": "MyPlug Vendor Analytics/1.0",
      },
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    let payload: any = null;
    if (contentType.toLowerCase().includes("application/json")) {
      try {
        payload = await response.json();
      } catch {
        throw new Error("WooCommerce returned an invalid JSON response.");
      }
    } else {
      throw new Error("Store did not return JSON. Confirm WooCommerce REST API is enabled.");
    }

    if (!response.ok) {
      throw new Error(friendlyWooError(response.status, payload));
    }

    return { payload, headers: response.headers };
  } catch (err: any) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out. The store server took too long to respond.");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

// Fetch all paginated items up to maxPages
async function fetchAllPages(storeUrl: URL, endpoint: string, consumerKey: string, consumerSecret: string, maxPages = 3) {
  let allItems: any[] = [];
  for (let page = 1; page <= maxPages; page++) {
    try {
      const { payload } = await fetchWooApi(storeUrl, endpoint, consumerKey, consumerSecret, {
        per_page: "100",
        page: String(page),
        status: "any",
      });
      if (Array.isArray(payload) && payload.length > 0) {
        allItems = allItems.concat(payload);
        if (payload.length < 100) break;
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return allItems;
}

// Compute normalized analytics metrics from raw Woo products & orders
function computeAnalytics(products: any[], orders: any[]) {
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  let todaySales = 0;
  let yesterdaySales = 0;
  let todayOrders = 0;
  let yesterdayOrders = 0;
  let todayUnitsSold = 0;
  let grossSales = 0;
  let netSales = 0;
  let totalRefunds = 0;
  let totalDiscounts = 0;
  let totalTax = 0;
  let totalShipping = 0;

  const orderStatusCounts: Record<string, number> = {
    pending: 0,
    processing: 0,
    completed: 0,
    cancelled: 0,
    refunded: 0,
    on_hold: 0,
    failed: 0,
  };

  const productSalesMap: Record<string, { id: string; name: string; main_image: string; units: number; revenue: number; ordersCount: number }> = {};
  const dailySalesMap: Record<string, number> = {};

  // Process Orders
  for (const order of orders) {
    const status = (order.status || "completed").toLowerCase();
    orderStatusCounts[status] = (orderStatusCounts[status] || 0) + 1;

    const orderDateStr = (order.date_created || order.date_created_gmt || "").split("T")[0];
    const total = toNumber(order.total);
    const tax = toNumber(order.total_tax);
    const shipping = toNumber(order.shipping_total);
    const discount = toNumber(order.discount_total);

    if (status !== "cancelled" && status !== "failed") {
      grossSales += total;
      totalTax += tax;
      totalShipping += shipping;
      totalDiscounts += discount;
      netSales += Math.max(0, total - tax - shipping);

      if (orderDateStr) {
        dailySalesMap[orderDateStr] = (dailySalesMap[orderDateStr] || 0) + total;
      }

      if (orderDateStr === todayStr) {
        todaySales += total;
        todayOrders += 1;
      } else if (orderDateStr === yesterdayStr) {
        yesterdaySales += total;
        yesterdayOrders += 1;
      }

      if (status === "refunded") {
        totalRefunds += total;
      }

      // Process Line Items
      if (Array.isArray(order.line_items)) {
        for (const item of order.line_items) {
          const qty = toNumber(item.quantity);
          const lineTotal = toNumber(item.total);
          const prodId = String(item.product_id || item.id);
          const prodName = cleanText(item.name) || "Product";

          if (orderDateStr === todayStr) {
            todayUnitsSold += qty;
          }

          if (!productSalesMap[prodId]) {
            productSalesMap[prodId] = {
              id: prodId,
              name: prodName,
              main_image: item.image?.src || "",
              units: 0,
              revenue: 0,
              ordersCount: 0,
            };
          }
          productSalesMap[prodId].units += qty;
          productSalesMap[prodId].revenue += lineTotal;
          productSalesMap[prodId].ordersCount += 1;
        }
      }
    }
  }

  // Calculate percentage changes
  const salesChangePercent = yesterdaySales > 0 ? ((todaySales - yesterdaySales) / yesterdaySales) * 100 : todaySales > 0 ? 100 : 0;
  const ordersChangePercent = yesterdayOrders > 0 ? ((todayOrders - yesterdayOrders) / yesterdayOrders) * 100 : todayOrders > 0 ? 100 : 0;
  const avgOrderValue = todayOrders > 0 ? todaySales / todayOrders : orders.length > 0 ? grossSales / orders.length : 0;

  // Process Products & Inventory
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalUnitsInStock = 0;
  const lowStockItems: any[] = [];

  for (const prod of products) {
    const stockStatus = prod.stock_status || (prod.in_stock ? "instock" : "outofstock");
    const stockQty = Number.isFinite(prod.stock_quantity) ? prod.stock_quantity : 0;
    const lowStockThreshold = Number.isFinite(prod.low_stock_amount) ? prod.low_stock_amount : 5;

    totalUnitsInStock += Math.max(0, stockQty);

    if (stockStatus === "outofstock" || stockQty <= 0) {
      outOfStockCount++;
      lowStockItems.push({
        id: String(prod.id),
        name: cleanText(prod.name),
        sku: prod.sku || "N/A",
        current_stock: 0,
        threshold: lowStockThreshold,
        status: "out_of_stock",
      });
    } else if (stockQty <= lowStockThreshold) {
      lowStockCount++;
      lowStockItems.push({
        id: String(prod.id),
        name: cleanText(prod.name),
        sku: prod.sku || "N/A",
        current_stock: stockQty,
        threshold: lowStockThreshold,
        status: "low_stock",
      });
    } else {
      inStockCount++;
    }
  }

  // Format Top Products
  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // Format Sales Trend (last 30 days)
  const salesTrend: { date: string; sales: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    salesTrend.push({
      date: dateStr,
      sales: Math.round((dailySalesMap[dateStr] || 0) * 100) / 100,
    });
  }

  return {
    today_sales: Math.round(todaySales * 100) / 100,
    yesterday_sales: Math.round(yesterdaySales * 100) / 100,
    sales_change_percent: Math.round(salesChangePercent * 10) / 10,
    today_orders: todayOrders,
    yesterday_orders: yesterdayOrders,
    orders_change_percent: Math.round(ordersChangePercent * 10) / 10,
    today_units_sold: todayUnitsSold,
    avg_order_value: Math.round(avgOrderValue * 100) / 100,
    gross_sales: Math.round(grossSales * 100) / 100,
    net_sales: Math.round(netSales * 100) / 100,
    total_refunds: Math.round(totalRefunds * 100) / 100,
    total_discounts: Math.round(totalDiscounts * 100) / 100,
    total_tax: Math.round(totalTax * 100) / 100,
    total_shipping: Math.round(totalShipping * 100) / 100,
    total_products_count: products.length,
    in_stock_count: inStockCount,
    low_stock_count: lowStockCount,
    out_of_stock_count: outOfStockCount,
    total_units_in_stock: totalUnitsInStock,
    order_status_counts: orderStatusCounts,
    sales_trend: salesTrend,
    top_products: topProducts,
    low_stock_items: lowStockItems.slice(0, 15),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user JWT token securely
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return jsonResponse({ error: "Invalid session token." }, 401);
    }

    const vendorId = user.id; // User ID is vendor_id
    const body = await req.json().catch(() => ({}));
    const action = body?.action || "fetch-dashboard";

    // 1. TEST CONNECTION ACTION
    if (action === "test-connection") {
      const storeUrl = normalizeStoreUrl(body?.storeUrl);
      const consumerKey = String(body?.consumerKey || "").trim();
      const consumerSecret = String(body?.consumerSecret || "").trim();

      if (!consumerKey || !consumerSecret) {
        return jsonResponse({ error: "Enter both consumer key and consumer secret." }, 400);
      }

      // Test with Woo system_status or products
      const { payload } = await fetchWooApi(storeUrl, "products", consumerKey, consumerSecret, { per_page: "1" });
      
      return jsonResponse({
        success: true,
        message: "Connection successful!",
        storeUrl: storeUrl.origin,
        status: "Connected",
        previewCount: Array.isArray(payload) ? payload.length : 0,
      });
    }

    // 2. CONNECT STORE ACTION
    if (action === "connect-store") {
      const storeUrl = normalizeStoreUrl(body?.storeUrl);
      const consumerKey = String(body?.consumerKey || "").trim();
      const consumerSecret = String(body?.consumerSecret || "").trim();

      if (!consumerKey || !consumerSecret) {
        return jsonResponse({ error: "Enter both consumer key and consumer secret." }, 400);
      }

      // Test connection
      await fetchWooApi(storeUrl, "products", consumerKey, consumerSecret, { per_page: "1" });

      // Save integration record (multi-tenant scoped to vendor_id)
      const { error: upsertError } = await supabaseAdmin
        .from("vendor_integrations")
        .upsert({
          vendor_id: vendorId,
          provider: "woocommerce",
          store_url: storeUrl.origin,
          consumer_key_encrypted: consumerKey,
          consumer_secret_encrypted: consumerSecret,
          status: "connected",
          last_sync_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: "vendor_id,provider" });

      if (upsertError) {
        console.error("Upsert integration error:", upsertError);
        return jsonResponse({ error: "Failed to save store integration." }, 500);
      }

      // Perform initial background synchronization
      const products = await fetchAllPages(storeUrl, "products", consumerKey, consumerSecret, 3);
      const orders = await fetchAllPages(storeUrl, "orders", consumerKey, consumerSecret, 3);
      const analytics = computeAnalytics(products, orders);

      // Save analytics cache snapshot
      await supabaseAdmin
        .from("vendor_analytics_cache")
        .upsert({
          vendor_id: vendorId,
          provider: "woocommerce",
          store_url: storeUrl.origin,
          ...analytics,
          last_sync_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: "vendor_id,provider" });

      await supabaseAdmin
        .from("vendor_integrations")
        .update({ last_successful_sync_at: new Date().toISOString(), last_error: null })
        .eq("vendor_id", vendorId)
        .eq("provider", "woocommerce");

      return jsonResponse({
        success: true,
        connected: true,
        storeUrl: storeUrl.origin,
        status: "connected",
        productsSynced: products.length,
        ordersSynced: orders.length,
        analytics,
      });
    }

    // 3. SYNC DATA ACTION
    if (action === "sync-data") {
      // Retrieve vendor's stored integration
      const { data: integration, error: intError } = await supabaseAdmin
        .from("vendor_integrations")
        .select("*")
        .eq("vendor_id", vendorId)
        .eq("provider", "woocommerce")
        .maybeSingle();

      if (intError || !integration || !integration.consumer_key_encrypted || !integration.consumer_secret_encrypted) {
        return jsonResponse({ error: "No WooCommerce store connected." }, 404);
      }

      const storeUrl = normalizeStoreUrl(integration.store_url);
      const consumerKey = integration.consumer_key_encrypted;
      const consumerSecret = integration.consumer_secret_encrypted;

      const products = await fetchAllPages(storeUrl, "products", consumerKey, consumerSecret, 3);
      const orders = await fetchAllPages(storeUrl, "orders", consumerKey, consumerSecret, 3);
      const analytics = computeAnalytics(products, orders);

      await supabaseAdmin
        .from("vendor_analytics_cache")
        .upsert({
          vendor_id: vendorId,
          provider: "woocommerce",
          store_url: storeUrl.origin,
          ...analytics,
          last_sync_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: "vendor_id,provider" });

      await supabaseAdmin
        .from("vendor_integrations")
        .update({
          status: "connected",
          last_sync_at: new Date().toISOString(),
          last_successful_sync_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("vendor_id", vendorId)
        .eq("provider", "woocommerce");

      return jsonResponse({
        success: true,
        connected: true,
        storeUrl: storeUrl.origin,
        productsSynced: products.length,
        ordersSynced: orders.length,
        analytics,
      });
    }

    // 4. FETCH DASHBOARD DATA ACTION
    if (action === "fetch-dashboard") {
      const [{ data: integration }, { data: cache }] = await Promise.all([
        supabaseAdmin
          .from("vendor_integrations")
          .select("id, vendor_id, provider, store_url, status, last_sync_at, last_successful_sync_at, last_error, created_at")
          .eq("vendor_id", vendorId)
          .eq("provider", "woocommerce")
          .maybeSingle(),
        supabaseAdmin
          .from("vendor_analytics_cache")
          .select("*")
          .eq("vendor_id", vendorId)
          .eq("provider", "woocommerce")
          .maybeSingle(),
      ]);

      if (!integration) {
        return jsonResponse({
          connected: false,
          integration: null,
          analytics: null,
        });
      }

      return jsonResponse({
        connected: true,
        integration,
        analytics: cache,
      });
    }

    // 5. DISCONNECT STORE ACTION
    if (action === "disconnect-store") {
      await Promise.all([
        supabaseAdmin.from("vendor_integrations").delete().eq("vendor_id", vendorId).eq("provider", "woocommerce"),
        supabaseAdmin.from("vendor_analytics_cache").delete().eq("vendor_id", vendorId).eq("provider", "woocommerce"),
      ]);

      return jsonResponse({
        success: true,
        connected: false,
        message: "Store disconnected successfully.",
      });
    }

    return jsonResponse({ error: "Invalid action requested." }, 400);
  } catch (error: any) {
    console.error("Vendor analytics edge function error:", error);
    return jsonResponse({ error: error?.message || "Server integration error occurred." }, 500);
  }
});
