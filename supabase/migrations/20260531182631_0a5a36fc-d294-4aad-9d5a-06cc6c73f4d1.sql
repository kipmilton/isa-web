
-- Vendor pickup locations table (admin-editable)
CREATE TABLE public.vendor_pickup_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL,
  label TEXT NOT NULL DEFAULT 'Primary Pickup',
  address TEXT NOT NULL,
  county TEXT,
  constituency TEXT,
  ward TEXT,
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  contact_phone TEXT,
  contact_name TEXT,
  notes TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_vendor_pickup_locations_vendor ON public.vendor_pickup_locations(vendor_id);
CREATE INDEX idx_vendor_pickup_locations_geo ON public.vendor_pickup_locations(latitude, longitude);

GRANT SELECT ON public.vendor_pickup_locations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_pickup_locations TO authenticated;
GRANT ALL ON public.vendor_pickup_locations TO service_role;

ALTER TABLE public.vendor_pickup_locations ENABLE ROW LEVEL SECURITY;

-- Anyone can view active pickup locations (needed for proximity sort & checkout calc)
CREATE POLICY "Pickup locations are viewable by everyone"
ON public.vendor_pickup_locations FOR SELECT
USING (is_active = true);

-- Vendor can manage their own pickup locations
CREATE POLICY "Vendors manage own pickup locations"
ON public.vendor_pickup_locations FOR ALL
TO authenticated
USING (vendor_id = auth.uid())
WITH CHECK (vendor_id = auth.uid());

-- Admins (any admin role) can manage all
CREATE POLICY "Admins manage all pickup locations"
ON public.vendor_pickup_locations FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_vendor_pickup_locations_updated_at
BEFORE UPDATE ON public.vendor_pickup_locations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed pickup locations from any existing product location data per vendor
INSERT INTO public.vendor_pickup_locations (vendor_id, label, address, latitude, longitude, is_primary, is_active)
SELECT DISTINCT ON (p.vendor_id)
  p.vendor_id,
  'Primary Pickup',
  COALESCE(p.location_address, 'Pickup location pending'),
  p.location_lat,
  p.location_lng,
  true,
  true
FROM public.products p
WHERE p.vendor_id IS NOT NULL
  AND p.location_lat IS NOT NULL
  AND p.location_lng IS NOT NULL
ORDER BY p.vendor_id, p.created_at DESC
ON CONFLICT DO NOTHING;

-- Drop legacy delivery cost system (replaced by static provider + Little Cab in future)
DROP TABLE IF EXISTS public.delivery_costs_config CASCADE;
