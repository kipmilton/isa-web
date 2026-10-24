-- Migration: Return Live Code Sync & Guard Fix for Courier Delivery Completion

-- 1. Update guard_return_request to recognize courier delivery completion
CREATE OR REPLACE FUNCTION public.guard_return_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  o public.orders;
  i public.order_items;
  why text;
  admin boolean := coalesce(public.is_admin_actor(auth.uid()), false) 
                OR coalesce(auth.role() = 'service_role', false)
                OR current_user IN ('postgres', 'service_role');
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO o FROM public.orders WHERE id = NEW.order_id FOR UPDATE;
    IF o.user_id IS DISTINCT FROM NEW.user_id AND NOT admin THEN
      RAISE EXCEPTION 'Order ownership mismatch' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO i FROM public.order_items
    WHERE order_id = NEW.order_id AND product_id = NEW.product_id
      AND (NEW.order_item_id IS NULL OR id = NEW.order_item_id)
    ORDER BY id LIMIT 1;

    IF i.id IS NULL OR i.vendor_id IS DISTINCT FROM NEW.vendor_id THEN
      RAISE EXCEPTION 'Invalid return item or vendor';
    END IF;
    NEW.order_item_id := i.id;

    why := public.return_block_reason(NEW.order_id, i.id);
    IF why IS NOT NULL AND NOT admin THEN
      RAISE EXCEPTION '%', why USING ERRCODE = 'P0001';
    END IF;

    IF NEW.status NOT IN ('pending', 'approved') AND NOT admin THEN
      RAISE EXCEPTION 'New returns must be pending';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.return_requests
      WHERE order_id = NEW.order_id AND product_id = NEW.product_id AND id IS DISTINCT FROM NEW.id
    ) AND NOT admin THEN
      RAISE EXCEPTION 'A return has already been filed for this item. Kindly contact support.';
    END IF;
  ELSE
    IF (NEW.order_id, NEW.user_id, NEW.product_id, NEW.vendor_id, NEW.order_item_id, NEW.return_type, NEW.reason, NEW.message)
       IS DISTINCT FROM (OLD.order_id, OLD.user_id, OLD.product_id, OLD.vendor_id, OLD.order_item_id, OLD.return_type, OLD.reason, OLD.message)
       AND NOT admin THEN
      RAISE EXCEPTION 'Return identity and request details cannot be changed';
    END IF;

    IF NEW.admin_notes IS DISTINCT FROM OLD.admin_notes AND NOT admin THEN
      RAISE EXCEPTION 'Only support can change admin notes' USING ERRCODE = '42501';
    END IF;

    IF NEW.vendor_notes IS DISTINCT FROM OLD.vendor_notes AND auth.uid() IS DISTINCT FROM OLD.vendor_id AND NOT admin THEN
      RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT admin AND NOT (auth.uid() = OLD.vendor_id AND ((OLD.status = 'pending' AND NEW.status = 'approved') OR (OLD.status = 'approved' AND NEW.status = 'completed'))) THEN
        RAISE EXCEPTION 'Not authorized to review return' USING ERRCODE = '42501';
      END IF;

      IF NOT ((OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected')) OR (OLD.status = 'approved' AND NEW.status = 'completed')) AND NOT admin THEN
        RAISE EXCEPTION 'Invalid return status transition';
      END IF;

      IF NEW.status = 'rejected' AND nullif(trim(coalesce(NEW.admin_notes, NEW.vendor_notes, '')), '') IS NULL THEN
        RAISE EXCEPTION 'Please explain why the return was rejected';
      END IF;

      -- Allow completed status if return collection is received OR delivered by courier
      IF NEW.status = 'completed' 
         AND NOT EXISTS(
           SELECT 1 FROM public.return_collections 
           WHERE return_id = OLD.id 
             AND (state IN ('received', 'delivered') OR received_at IS NOT NULL OR parcel_status = 'delivered')
         ) 
         AND NOT admin THEN
        RAISE EXCEPTION 'Confirm returned parcel receipt before completing return';
      END IF;

      NEW.processed_at := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- 2. Update apply_return_collection_status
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

-- 3. Create sync_return_collection to fetch the latest courier codes on-demand
CREATE OR REPLACE FUNCTION public.sync_return_collection(p_return_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public AS $$
DECLARE
  caller uuid := auth.uid();
  r public.return_requests;
  c public.return_collections;
  secret text;
  project_url text;
BEGIN
  IF caller IS NULL AND current_user NOT IN ('postgres', 'service_role') THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE='42501';
  END IF;

  SELECT * INTO r FROM return_requests WHERE id = p_return_id;
  IF r.id IS NULL THEN
    RAISE EXCEPTION 'Return request not found';
  END IF;

  IF caller IS NOT NULL AND r.vendor_id IS DISTINCT FROM caller AND r.user_id IS DISTINCT FROM caller AND NOT coalesce(public.is_admin_actor(caller), false) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
  END IF;

  SELECT * INTO c FROM return_collections WHERE return_id = p_return_id;
  IF c.return_id IS NULL OR c.trip_id IS NULL THEN
    RETURN jsonb_build_object('synced', false, 'message', 'No courier trip booked yet');
  END IF;

  SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
  SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;

  IF secret IS NOT NULL AND project_url IS NOT NULL THEN
    BEGIN
      PERFORM net.http_post(
        url := rtrim(project_url, '/') || '/functions/v1/return-collection-worker',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', secret),
        body := jsonb_build_object('returnId', p_return_id)::jsonb,
        timeout_milliseconds := 15000
      );
    EXCEPTION WHEN OTHERS THEN
      -- In case net.http_post encounters an immediate network glitch, proceed to return current DB state
      NULL;
    END;
  END IF;

  SELECT * INTO c FROM return_collections WHERE return_id = p_return_id;
  RETURN jsonb_build_object(
    'synced', true,
    'end_code', c.end_code,
    'start_code', c.start_code,
    'parcel_status', c.parcel_status,
    'state', c.state,
    'updated_at', c.updated_at
  );
END $$;
REVOKE ALL ON FUNCTION public.sync_return_collection(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_return_collection(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
