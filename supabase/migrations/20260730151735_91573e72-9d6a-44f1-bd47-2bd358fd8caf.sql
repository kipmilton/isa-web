ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_estimate_id uuid,
  ADD COLUMN IF NOT EXISTS customer_address_id uuid,
  ADD COLUMN IF NOT EXISTS vendor_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS vendor_rejection_reason text;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (status = ANY (ARRAY[
  'pending','paid','confirmed','processing','shipped','out_for_delivery','delivered','cancelled','refunded',
  'awaiting_vendor_acceptance','vendor_rejected','preparing','ready_for_pickup','dispatched','driver_assigned','in_transit','delivery_failed','delivery_cancelled'
]));

ALTER TABLE public.deliveries REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'deliveries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;
END $$;