// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface AnalyticsConnectParams {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
}

export interface VendorIntegrationMetadata {
  id: string;
  vendor_id: string;
  provider: string;
  store_url: string;
  status: 'connected' | 'error' | 'disconnected';
  last_sync_at: string | null;
  last_successful_sync_at: string | null;
  last_error: string | null;
  created_at: string;
}

export interface TopProductItem {
  id: string;
  name: string;
  main_image?: string;
  units: number;
  revenue: number;
  ordersCount: number;
}

export interface LowStockItem {
  id: string;
  name: string;
  sku: string;
  current_stock: number;
  threshold: number;
  status: 'low_stock' | 'out_of_stock';
}

export interface AnalyticsData {
  today_sales: number;
  yesterday_sales: number;
  sales_change_percent: number;
  today_orders: number;
  yesterday_orders: number;
  orders_change_percent: number;
  today_units_sold: number;
  avg_order_value: number;
  gross_sales: number;
  net_sales: number;
  total_refunds: number;
  total_discounts: number;
  total_tax: number;
  total_shipping: number;
  total_products_count: number;
  in_stock_count: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_units_in_stock: number;
  order_status_counts: Record<string, number>;
  sales_trend: Array<{ date: string; sales: number }>;
  top_products: TopProductItem[];
  low_stock_items: LowStockItem[];
  last_sync_at: string;
}

export interface FetchDashboardResponse {
  connected: boolean;
  integration: VendorIntegrationMetadata | null;
  analytics: AnalyticsData | null;
  error?: string;
}

export class VendorAnalyticsService {
  private static async invokeFunction(action: string, payload: Record<string, any> = {}) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;

    if (!token) {
      throw new Error("Authentication required. Please sign in again.");
    }

    const response = await supabase.functions.invoke("vendor-analytics", {
      body: { action, ...payload },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.error) {
      let errMsg = response.error.message || "Failed to communicate with analytics backend.";
      if (response.data && response.data.error) {
        errMsg = response.data.error;
      }
      throw new Error(errMsg);
    }

    if (response.data && response.data.error) {
      throw new Error(response.data.error);
    }

    return response.data;
  }

  static async testConnection(params: AnalyticsConnectParams) {
    return this.invokeFunction("test-connection", params);
  }

  static async connectStore(params: AnalyticsConnectParams) {
    return this.invokeFunction("connect-store", params);
  }

  static async syncData() {
    return this.invokeFunction("sync-data");
  }

  static async fetchDashboard(): Promise<FetchDashboardResponse> {
    return this.invokeFunction("fetch-dashboard");
  }

  static async disconnectStore() {
    return this.invokeFunction("disconnect-store");
  }
}
