-- Migration: Multi-Tenant Vendor Analytics Integration System
-- Description: Creates vendor_integrations and vendor_analytics_cache tables with RLS policies

-- 1. Create vendor_integrations table
CREATE TABLE IF NOT EXISTS public.vendor_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'woocommerce',
  store_url TEXT NOT NULL,
  consumer_key_encrypted TEXT,
  consumer_secret_encrypted TEXT,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error', 'disconnected')),
  last_sync_at TIMESTAMPTZ,
  last_successful_sync_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_vendor_provider UNIQUE (vendor_id, provider)
);

-- 2. Create vendor_analytics_cache table for high-performance dashboard loading
CREATE TABLE IF NOT EXISTS public.vendor_analytics_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'woocommerce',
  store_url TEXT NOT NULL,
  today_sales NUMERIC NOT NULL DEFAULT 0,
  yesterday_sales NUMERIC NOT NULL DEFAULT 0,
  sales_change_percent NUMERIC NOT NULL DEFAULT 0,
  today_orders INT NOT NULL DEFAULT 0,
  yesterday_orders INT NOT NULL DEFAULT 0,
  orders_change_percent NUMERIC NOT NULL DEFAULT 0,
  today_units_sold INT NOT NULL DEFAULT 0,
  avg_order_value NUMERIC NOT NULL DEFAULT 0,
  gross_sales NUMERIC NOT NULL DEFAULT 0,
  net_sales NUMERIC NOT NULL DEFAULT 0,
  total_refunds NUMERIC NOT NULL DEFAULT 0,
  total_discounts NUMERIC NOT NULL DEFAULT 0,
  total_tax NUMERIC NOT NULL DEFAULT 0,
  total_shipping NUMERIC NOT NULL DEFAULT 0,
  total_products_count INT NOT NULL DEFAULT 0,
  in_stock_count INT NOT NULL DEFAULT 0,
  low_stock_count INT NOT NULL DEFAULT 0,
  out_of_stock_count INT NOT NULL DEFAULT 0,
  total_units_in_stock INT NOT NULL DEFAULT 0,
  order_status_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
  sales_trend JSONB NOT NULL DEFAULT '[]'::jsonb,
  top_products JSONB NOT NULL DEFAULT '[]'::jsonb,
  low_stock_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_sync_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_vendor_cache_provider UNIQUE (vendor_id, provider)
);

-- 3. Enable RLS on both tables
ALTER TABLE public.vendor_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_analytics_cache ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for vendor_integrations
DROP POLICY IF EXISTS "Vendors can view own integration metadata" ON public.vendor_integrations;
CREATE POLICY "Vendors can view own integration metadata"
ON public.vendor_integrations FOR SELECT
TO authenticated
USING (auth.uid() = vendor_id);

DROP POLICY IF EXISTS "Vendors can insert own integration" ON public.vendor_integrations;
CREATE POLICY "Vendors can insert own integration"
ON public.vendor_integrations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = vendor_id);

DROP POLICY IF EXISTS "Vendors can update own integration" ON public.vendor_integrations;
CREATE POLICY "Vendors can update own integration"
ON public.vendor_integrations FOR UPDATE
TO authenticated
USING (auth.uid() = vendor_id);

DROP POLICY IF EXISTS "Vendors can delete own integration" ON public.vendor_integrations;
CREATE POLICY "Vendors can delete own integration"
ON public.vendor_integrations FOR DELETE
TO authenticated
USING (auth.uid() = vendor_id);

-- 5. RLS Policies for vendor_analytics_cache
DROP POLICY IF EXISTS "Vendors can view own analytics cache" ON public.vendor_analytics_cache;
CREATE POLICY "Vendors can view own analytics cache"
ON public.vendor_analytics_cache FOR SELECT
TO authenticated
USING (auth.uid() = vendor_id);

DROP POLICY IF EXISTS "Vendors can manage own analytics cache" ON public.vendor_analytics_cache;
CREATE POLICY "Vendors can manage own analytics cache"
ON public.vendor_analytics_cache FOR ALL
TO authenticated
USING (auth.uid() = vendor_id);

-- 6. Indexes for multi-tenant query performance
CREATE INDEX IF NOT EXISTS idx_vendor_integrations_vendor_id ON public.vendor_integrations(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vendor_analytics_cache_vendor_id ON public.vendor_analytics_cache(vendor_id);
