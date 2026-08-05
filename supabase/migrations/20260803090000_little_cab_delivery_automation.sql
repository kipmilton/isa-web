-- Little Cab delivery automation shared by the mobile app and website.

CREATE TABLE IF NOT EXISTS public.vendor_pickup_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text DEFAULT 'Main pickup',
  address text,
  county text,
  constituency text,
  ward text,
  latitude numeric,
  longitude numeric,
  contact_phone text,
  contact_name text,
  notes text,
  google_place_id text,
  gps_accuracy_m numeric,
  location_source text CHECK (location_source IN ('GPS','GOOGLE','MANUAL')) DEFAULT 'MANUAL',
  is_primary boolean DEFAULT true,
  is_active boolean DEFAULT true,
  last_updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE IF EXISTS public.customer_addresses
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS latitude numeric,
  ADD COLUMN IF NOT EXISTS longitude numeric,
  ADD COLUMN IF NOT EXISTS google_place_id text,
  ADD COLUMN IF NOT EXISTS gps_accuracy_m numeric,
  ADD COLUMN IF NOT EXISTS location_source text CHECK (location_source IN ('GPS','GOOGLE','MANUAL','SAVED')) DEFAULT 'MANUAL';

ALTER TABLE IF EXISTS public.customer_addresses ALTER COLUMN constituency DROP NOT NULL;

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

CREATE TABLE IF NOT EXISTS public.delivery_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  cart_ref text,
  vendor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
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
CREATE INDEX IF NOT EXISTS idx_delivery_estimates_vendor ON public.delivery_estimates(vendor_id);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_fee numeric,
  ADD COLUMN IF NOT EXISTS delivery_estimate_id uuid REFERENCES public.delivery_estimates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_address_id uuid,
  ADD COLUMN IF NOT EXISTS delivery_location_lat numeric,
  ADD COLUMN IF NOT EXISTS delivery_location_lng numeric,
  ADD COLUMN IF NOT EXISTS delivery_location_address text,
  ADD COLUMN IF NOT EXISTS vendor_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS vendor_rejection_reason text;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (status = ANY (ARRAY[
  'pending','paid','confirmed','processing','shipped','out_for_delivery','delivered','cancelled','refunded',
  'awaiting_vendor_acceptance','vendor_rejected','preparing','ready_for_pickup','dispatched','driver_assigned',
  'in_transit','delivery_failed','delivery_cancelled'
]));

CREATE TABLE IF NOT EXISTS public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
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
  completed_at timestamptz,
  UNIQUE (order_id, vendor_id)
);

ALTER TABLE public.deliveries DROP CONSTRAINT IF EXISTS deliveries_order_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_deliveries_order_vendor ON public.deliveries(order_id, vendor_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_vendor ON public.deliveries(vendor_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_customer ON public.deliveries(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON public.deliveries(status);

CREATE TABLE IF NOT EXISTS public.delivery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid REFERENCES public.deliveries(id) ON DELETE CASCADE,
  trip_id text,
  event_type text NOT NULL,
  source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','sync','manual')),
  payload jsonb,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  source text NOT NULL DEFAULT 'webhook' CHECK (source IN ('webhook','sync','manual')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_delivery_events_delivery ON public.delivery_events(delivery_id);
CREATE INDEX IF NOT EXISTS idx_delivery_events_trip ON public.delivery_events(trip_id);
CREATE INDEX IF NOT EXISTS idx_delivery_status_history_delivery ON public.delivery_status_history(delivery_id);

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

ALTER TABLE public.vendor_pickup_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.little_cab_api_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.vendor_pickup_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.delivery_estimates TO authenticated;
GRANT SELECT ON public.deliveries TO authenticated;
GRANT SELECT ON public.delivery_events TO authenticated;
GRANT SELECT ON public.delivery_status_history TO authenticated;
GRANT ALL ON public.vendor_pickup_locations, public.delivery_estimates, public.deliveries, public.delivery_events, public.delivery_status_history, public.little_cab_api_logs TO service_role;

DROP POLICY IF EXISTS "vendor_pickup_locations_read" ON public.vendor_pickup_locations;
CREATE POLICY "vendor_pickup_locations_read" ON public.vendor_pickup_locations
  FOR SELECT TO authenticated
  USING (is_active = true OR vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()));

DROP POLICY IF EXISTS "vendor_pickup_locations_write" ON public.vendor_pickup_locations;
CREATE POLICY "vendor_pickup_locations_write" ON public.vendor_pickup_locations
  FOR ALL TO authenticated
  USING (vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()))
  WITH CHECK (vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()));

DROP POLICY IF EXISTS "estimates_customer_read" ON public.delivery_estimates;
CREATE POLICY "estimates_customer_read" ON public.delivery_estimates
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()));

DROP POLICY IF EXISTS "estimates_customer_insert" ON public.delivery_estimates;
CREATE POLICY "estimates_customer_insert" ON public.delivery_estimates
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() OR customer_id IS NULL);

DROP POLICY IF EXISTS "estimates_customer_update" ON public.delivery_estimates;
CREATE POLICY "estimates_customer_update" ON public.delivery_estimates
  FOR UPDATE TO authenticated
  USING (customer_id = auth.uid() OR public.is_admin_actor(auth.uid()))
  WITH CHECK (customer_id = auth.uid() OR public.is_admin_actor(auth.uid()));

DROP POLICY IF EXISTS "deliveries_read" ON public.deliveries;
CREATE POLICY "deliveries_read" ON public.deliveries
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR vendor_id = auth.uid() OR public.is_admin_actor(auth.uid()));

DROP POLICY IF EXISTS "delivery_events_read" ON public.delivery_events;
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

DROP POLICY IF EXISTS "delivery_status_history_read" ON public.delivery_status_history;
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

DROP POLICY IF EXISTS "little_cab_api_logs_admin_read" ON public.little_cab_api_logs;
CREATE POLICY "little_cab_api_logs_admin_read" ON public.little_cab_api_logs
  FOR SELECT TO authenticated
  USING (public.is_admin_actor(auth.uid()));

DROP TRIGGER IF EXISTS trg_deliveries_updated_at ON public.deliveries;
CREATE TRIGGER trg_deliveries_updated_at
  BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.deliveries REPLICA IDENTITY FULL;
ALTER TABLE public.delivery_status_history REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'deliveries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'delivery_status_history'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.delivery_status_history;
  END IF;
END $$;
