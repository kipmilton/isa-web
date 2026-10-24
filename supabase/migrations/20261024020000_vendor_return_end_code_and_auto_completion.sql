-- Migration: Vendor Return End Code Visibility, Lifecycle Trigger Safe Guards, and Auto-Completion upon Courier Delivery

-- 1. Safe-guard prevent_vendor_lifecycle_self_edit so automated triggers / recomputations don't fail
CREATE OR REPLACE FUNCTION public.prevent_vendor_lifecycle_self_edit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_setting('myplug.recomputing_eligibility', true) = 'true' OR pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF OLD.user_type = 'vendor'
     AND auth.uid() = OLD.id
     AND NOT public.is_admin_actor(auth.uid())
     AND (
       NEW.vendor_account_status IS DISTINCT FROM OLD.vendor_account_status
       OR NEW.deletion_requested_at IS DISTINCT FROM OLD.deletion_requested_at
       OR NEW.can_be_deleted IS DISTINCT FROM OLD.can_be_deleted
     ) THEN
    RAISE EXCEPTION 'Vendors cannot modify lifecycle control fields directly.';
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Update return_collection_list to expose end_code to the vendor as soon as courier generates it
CREATE OR REPLACE FUNCTION public.return_collection_list()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'return_id', r.id,
    'order_id', r.order_id,
    'order_number', o.order_number,
    'product_name', i.product_name,
    'status', r.status,
    'return_type', r.return_type,
    'reason', r.reason,
    'message', r.message,
    'notes', coalesce(r.admin_notes, r.vendor_notes),
    'start_code', CASE WHEN (r.user_id = auth.uid() OR public.is_admin_actor(auth.uid())) THEN c.start_code END,
    'end_code', CASE WHEN (r.vendor_id = auth.uid() OR public.is_admin_actor(auth.uid())) THEN c.end_code END,
    'can_receive', (c.courier_provider = 'dhl' OR c.end_code IS NOT NULL) AND c.state IN ('booked', 'delivered') AND c.parcel_status IN ('picked_up', 'in_transit', 'delivered'),
    'courier_provider', c.courier_provider,
    'tracking_reference', CASE WHEN c.courier_provider = 'dhl' THEN c.trip_id END,
    'collection_state', CASE WHEN r.status = 'completed' AND c.return_id IS NULL THEN 'not_required' ELSE c.state END,
    'parcel_status', c.parcel_status,
    'last_error', c.last_error,
    'received_at', c.received_at,
    'refund_amount', w.amount,
    'created_at', r.created_at
  ) ORDER BY r.created_at DESC), '[]'::jsonb)
  FROM return_requests r
  JOIN orders o ON o.id = r.order_id
  LEFT JOIN order_items i ON i.id = r.order_item_id
  LEFT JOIN return_collections c ON c.return_id = r.id
  LEFT JOIN return_wallet_entries w ON w.return_id = r.id
  WHERE auth.uid() IS NOT NULL
    AND (r.vendor_id = auth.uid() OR r.user_id = auth.uid() OR public.is_admin_actor(auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.return_collection_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.return_collection_list() TO authenticated;

-- 3. Update apply_return_collection_status so courier delivery completes the return lifecycle and settles refund
CREATE OR REPLACE FUNCTION public.apply_return_collection_status(p_return_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public AS $$
DECLARE
  r public.return_requests;
  o public.orders;
  i public.order_items;
BEGIN
  IF p_status NOT IN ('driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered','cancelled','delivery_failed') THEN
    RETURN;
  END IF;

  UPDATE return_collections
  SET parcel_status = p_status,
      state = CASE WHEN p_status = 'delivered' THEN 'delivered' WHEN p_status IN ('cancelled','delivery_failed') THEN 'blocked' ELSE 'booked' END,
      received_at = CASE WHEN p_status = 'delivered' THEN coalesce(received_at, now()) ELSE received_at END,
      last_error = CASE WHEN p_status IN ('cancelled','delivery_failed') THEN 'Return courier failed; support must reconcile' ELSE NULL END,
      updated_at = now()
  WHERE return_id = p_return_id
    AND state NOT IN ('received','blocked')
    AND (
      p_status IN ('cancelled','delivery_failed')
      OR array_position(ARRAY['driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'], p_status) >=
         coalesce(array_position(ARRAY['driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'], parcel_status), 0)
    );

  IF p_status = 'delivered' THEN
    SELECT * INTO r FROM return_requests WHERE id = p_return_id FOR UPDATE;
    IF r.id IS NOT NULL THEN
      IF r.return_type = 'refund' THEN
        SELECT * INTO o FROM orders WHERE id = r.order_id FOR UPDATE;
        SELECT * INTO i FROM order_items WHERE id = r.order_item_id;
        IF i.id IS NOT NULL AND coalesce(o.currency, 'KES') = 'KES' THEN
          INSERT INTO return_wallet_entries(return_id, order_id, vendor_id, customer_id, amount, currency)
          VALUES(r.id, o.id, r.vendor_id, r.user_id, i.total_price, 'KES')
          ON CONFLICT (return_id) DO NOTHING;
        END IF;
      END IF;

      UPDATE return_requests
      SET status = 'completed',
          processed_at = coalesce(processed_at, now()),
          updated_at = now()
      WHERE id = r.id AND status <> 'completed';

      UPDATE order_returns
      SET status = 'completed',
          updated_at = now()
      WHERE order_id = r.order_id AND status <> 'completed';
    END IF;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.apply_return_collection_status(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_return_collection_status(uuid, text) TO service_role;

NOTIFY pgrst, 'reload schema';
