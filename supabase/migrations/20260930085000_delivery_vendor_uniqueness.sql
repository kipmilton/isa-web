-- Hosted database currently enforces UNIQUE(order_id), preventing split vendor parcels.
-- Keep existing deliveries; each order/vendor pair must remain unique.
BEGIN;
ALTER TABLE public.deliveries DROP CONSTRAINT IF EXISTS deliveries_order_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS deliveries_order_vendor_unique
  ON public.deliveries(order_id,vendor_id);
COMMIT;
