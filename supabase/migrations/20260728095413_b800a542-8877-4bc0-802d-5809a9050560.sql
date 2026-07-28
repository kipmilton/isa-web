-- ============================================================
-- Phase 1: Little Cab delivery foundations
-- ============================================================

-- 1. Extend vendor_pickup_locations
ALTER TABLE public.vendor_pickup_locations
  ADD COLUMN IF NOT EXISTS google_place_id text,
  ADD COLUMN IF NOT EXISTS gps_accuracy_m numeric,
  ADD COLUMN IF NOT EXISTS location_source text
    CHECK (location_source IN ('GPS','GOOGLE','MANUAL')) DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS last_updated_at timestamptz DEFAULT now();

-- 2. Extend customer_addresses
ALTER TABLE public.customer_addresses
  ADD COLUMN IF NOT EXISTS google_place_id text,
  ADD COLUMN IF NOT EXISTS gps_accuracy_m numeric,
  ADD COLUMN IF NOT EXISTS location_source text
    CHECK (location_source IN ('GPS','GOOGLE','MANUAL')) DEFAULT 'MANUAL';

-- 3. Helper: does a vendor have an active pickup location?
CREATE OR REPLACE FUNCTION public.vendor_has_pickup_location(_vendor_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.vendor_pickup_locations
    WHERE vendor_id = _vendor_id
      AND is_active = true
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL
  );
$$;

-- 4. delivery_estimates
CREATE TABLE IF NOT EXISTS public.delivery_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid,
  cart_ref text,
  vendor_id uuid,
  customer_id uuid,
  pickup_lat numeric NOT NULL,
  pickup_lng numeric NOT NULL,
  pickup_address text,
  dropoff_lat numeric NOT NULL,
  dropoff_lng numeric NOT NULL,
  dropoff_address text,
  fee_kes numeric NOT NULL,
  currency text NOT NULL DEFAULT 'KES',
  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_delivery_estimates_order ON public.delivery_estimates(order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_estimates_customer ON public.delivery_estimates(customer_id);

GRANT SELECT, INSERT ON public.delivery_estimates TO authenticated;
GRANT ALL ON public.delivery_estimates TO service_role;
ALTER TABLE public.delivery_estimates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "estimates_customer_read" ON public.delivery_estimates
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()));

CREATE POLICY "estimates_customer_insert" ON public.delivery_estimates
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() OR customer_id IS NULL);

-- 5. deliveries
CREATE TABLE IF NOT EXISTS public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE,
  vendor_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  little_cab_trip_id text UNIQUE,
  status text NOT NULL DEFAULT 'awaiting_dispatch',
  driver_name text,
  driver_phone text,
  driver_picture text,
  driver_rating text,
  vehicle_reg text,
  pickup_lat numeric,
  pickup_lng numeric,
  pickup_address text,
  dropoff_lat numeric,
  dropoff_lng numeric,
  dropoff_address text,
  fee_kes numeric,
  estimate_id uuid REFERENCES public.delivery_estimates(id) ON DELETE SET NULL,
  request_payload jsonb,
  latest_response jsonb,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  dispatched_at timestamptz,
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_deliveries_vendor ON public.deliveries(vendor_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_customer ON public.deliveries(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON public.deliveries(status);

GRANT SELECT ON public.deliveries TO authenticated;
GRANT ALL ON public.deliveries TO service_role;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "deliveries_read" ON public.deliveries
  FOR SELECT TO authenticated
  USING (
    customer_id = auth.uid()
    OR vendor_id = auth.uid()
    OR public.is_admin_actor(auth.uid())
  );

CREATE TRIGGER trg_deliveries_updated_at
  BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable realtime for customer tracking
ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;

-- 6. delivery_events (raw webhook + sync events)
CREATE TABLE IF NOT EXISTS public.delivery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid REFERENCES public.deliveries(id) ON DELETE CASCADE,
  trip_id text,
  event_type text NOT NULL,
  source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','sync','manual')),
  payload jsonb,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_delivery_events_delivery ON public.delivery_events(delivery_id);
CREATE INDEX IF NOT EXISTS idx_delivery_events_trip ON public.delivery_events(trip_id);

GRANT SELECT ON public.delivery_events TO authenticated;
GRANT ALL ON public.delivery_events TO service_role;
ALTER TABLE public.delivery_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "delivery_events_read" ON public.delivery_events
  FOR SELECT TO authenticated
  USING (
    public.is_admin_actor(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.deliveries d
      WHERE d.id = delivery_events.delivery_id
        AND (d.customer_id = auth.uid() OR d.vendor_id = auth.uid())
    )
  );

-- 7. delivery_status_history
CREATE TABLE IF NOT EXISTS public.delivery_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','sync','manual')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_delivery_status_history_delivery ON public.delivery_status_history(delivery_id);

GRANT SELECT ON public.delivery_status_history TO authenticated;
GRANT ALL ON public.delivery_status_history TO service_role;
ALTER TABLE public.delivery_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "delivery_status_history_read" ON public.delivery_status_history
  FOR SELECT TO authenticated
  USING (
    public.is_admin_actor(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.deliveries d
      WHERE d.id = delivery_status_history.delivery_id
        AND (d.customer_id = auth.uid() OR d.vendor_id = auth.uid())
    )
  );

-- 8. little_cab_api_logs (admin-only)
CREATE TABLE IF NOT EXISTS public.little_cab_api_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL,
  method text NOT NULL,
  request jsonb,
  response jsonb,
  http_status integer,
  latency_ms integer,
  retry_count integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_little_cab_api_logs_created ON public.little_cab_api_logs(created_at DESC);

GRANT ALL ON public.little_cab_api_logs TO service_role;
ALTER TABLE public.little_cab_api_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "little_cab_api_logs_admin_read" ON public.little_cab_api_logs
  FOR SELECT TO authenticated
  USING (public.is_admin_actor(auth.uid()));