-- Admin Manual Return Override & Support Booking
-- Allows admins to authorize returns after the 24-hour customer window has closed,
-- automatically booking courier collection, notifying customer and vendor,
-- and enabling the vendor to confirm receipt in good condition and reveal the trip end code.

-- 1. Update guard_return_request trigger to allow admin support overrides
CREATE OR REPLACE FUNCTION public.guard_return_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  o public.orders;
  i public.order_items;
  why text;
  admin boolean := coalesce(public.is_admin_actor(auth.uid()), false) OR coalesce(auth.role() = 'service_role', false);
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

      IF NEW.status = 'completed' AND NOT EXISTS(SELECT 1 FROM public.return_collections WHERE return_id = OLD.id AND state = 'received' AND received_at IS NOT NULL) AND NOT admin THEN
        RAISE EXCEPTION 'Confirm returned parcel receipt before completing return';
      END IF;

      NEW.processed_at := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- 2. Function for Admin to look up an order for manual return
CREATE OR REPLACE FUNCTION public.admin_lookup_return_order(p_order_number text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_admin boolean := coalesce(public.is_admin_actor(v_caller), false) OR (auth.role() = 'service_role');
  v_order orders;
  v_item order_items;
  v_customer profiles;
  v_vendor profiles;
  v_delivery deliveries;
  v_existing return_requests;
  v_collection return_collections;
BEGIN
  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Access denied: Admin role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order FROM orders WHERE upper(trim(order_number)) = upper(trim(p_order_number)) LIMIT 1;
  IF v_order.id IS NULL THEN
    RETURN jsonb_build_object('found', false, 'error', 'Order not found');
  END IF;

  SELECT * INTO v_item FROM order_items WHERE order_id = v_order.id ORDER BY created_at ASC LIMIT 1;
  SELECT * INTO v_customer FROM profiles WHERE id = v_order.user_id;
  SELECT * INTO v_vendor FROM profiles WHERE id = v_item.vendor_id;
  SELECT * INTO v_delivery FROM deliveries WHERE order_id = v_order.id AND vendor_id = v_item.vendor_id LIMIT 1;
  SELECT * INTO v_existing FROM return_requests WHERE order_id = v_order.id LIMIT 1;
  IF v_existing.id IS NOT NULL THEN
    SELECT * INTO v_collection FROM return_collections WHERE return_id = v_existing.id;
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', v_order.payment_status,
    'order_status', v_order.status,
    'total_amount', v_order.total_amount,
    'currency', coalesce(v_order.currency, 'KES'),
    'created_at', v_order.created_at,
    'delivery_status', v_delivery.status,
    'courier_provider', v_delivery.courier_provider,
    'completed_at', v_delivery.completed_at,
    'customer', jsonb_build_object(
      'id', v_customer.id,
      'name', concat_ws(' ', v_customer.first_name, v_customer.last_name),
      'phone', coalesce(v_order.customer_phone, v_customer.phone_number),
      'email', coalesce(v_order.customer_email, v_customer.email)
    ),
    'vendor', jsonb_build_object(
      'id', v_vendor.id,
      'brand_name', coalesce(v_vendor.brand_name, concat_ws(' ', v_vendor.first_name, v_vendor.last_name)),
      'phone', v_vendor.phone_number,
      'email', v_vendor.email
    ),
    'item', jsonb_build_object(
      'id', v_item.id,
      'product_id', v_item.product_id,
      'product_name', v_item.product_name,
      'quantity', v_item.quantity,
      'price', v_item.price,
      'total_price', v_item.total_price
    ),
    'existing_return', CASE WHEN v_existing.id IS NOT NULL THEN jsonb_build_object(
      'id', v_existing.id,
      'status', v_existing.status,
      'reason', v_existing.reason,
      'collection_state', v_collection.state,
      'trip_id', v_collection.trip_id,
      'start_code', v_collection.start_code,
      'end_code', v_collection.end_code
    ) ELSE NULL END
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_lookup_return_order(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_lookup_return_order(text) TO authenticated;

-- 3. Function for Admin to authorize and dispatch a return after 24h
CREATE OR REPLACE FUNCTION public.admin_authorize_manual_return(
  p_order_number text,
  p_reason text DEFAULT 'Defective / customer return request (support override)',
  p_notes text DEFAULT 'Admin authorized return collection after 24h window',
  p_auto_approve boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_admin boolean := coalesce(public.is_admin_actor(v_caller), false) OR (auth.role() = 'service_role');
  v_order orders;
  v_item order_items;
  v_customer profiles;
  v_vendor profiles;
  v_delivery deliveries;
  v_pickup vendor_pickup_locations;
  v_return_id uuid;
  v_existing return_requests;
  v_target_status text := CASE WHEN p_auto_approve THEN 'approved' ELSE 'pending' END;
  v_route jsonb;
  v_estimate delivery_estimates;
BEGIN
  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Access denied: Admin role required' USING ERRCODE = '42501';
  END IF;

  IF p_order_number IS NULL OR length(trim(p_order_number)) = 0 THEN
    RAISE EXCEPTION 'Order number is required';
  END IF;

  SELECT * INTO v_order FROM orders WHERE upper(trim(order_number)) = upper(trim(p_order_number)) LIMIT 1;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order "%" not found', p_order_number;
  END IF;

  SELECT * INTO v_item FROM order_items WHERE order_id = v_order.id ORDER BY created_at ASC LIMIT 1;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'No items found for order %', p_order_number;
  END IF;

  SELECT * INTO v_customer FROM profiles WHERE id = v_order.user_id;
  SELECT * INTO v_vendor FROM profiles WHERE id = v_item.vendor_id;
  SELECT * INTO v_delivery FROM deliveries WHERE order_id = v_order.id AND vendor_id = v_item.vendor_id LIMIT 1;
  SELECT * INTO v_pickup FROM vendor_pickup_locations WHERE vendor_id = v_item.vendor_id AND is_active ORDER BY is_primary DESC LIMIT 1;

  SELECT * INTO v_existing FROM return_requests WHERE order_id = v_order.id LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    v_return_id := v_existing.id;
    DELETE FROM return_collections WHERE return_id = v_return_id;
    DELETE FROM return_wallet_entries WHERE return_id = v_return_id;

    UPDATE return_requests
    SET status = v_target_status,
        order_item_id = v_item.id,
        return_type = 'refund',
        reason = coalesce(nullif(trim(p_reason), ''), v_existing.reason, 'Defective product / return requested'),
        message = coalesce(nullif(trim(p_notes), ''), v_existing.message, 'Manual support override'),
        admin_notes = coalesce(nullif(trim(p_notes), ''), 'Admin authorized return collection'),
        processed_at = CASE WHEN p_auto_approve THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = v_return_id;
  ELSE
    v_return_id := gen_random_uuid();
    INSERT INTO return_requests (
      id,
      order_id,
      order_item_id,
      product_id,
      user_id,
      vendor_id,
      return_type,
      reason,
      message,
      admin_notes,
      status,
      processed_at,
      created_at,
      updated_at
    ) VALUES (
      v_return_id,
      v_order.id,
      v_item.id,
      v_item.product_id,
      v_order.user_id,
      v_item.vendor_id,
      'refund',
      coalesce(nullif(trim(p_reason), ''), 'Defective / customer return request (support override)'),
      coalesce(nullif(trim(p_notes), ''), 'Customer return request submitted via support override.'),
      coalesce(nullif(trim(p_notes), ''), 'Admin authorized return collection'),
      v_target_status,
      CASE WHEN p_auto_approve THEN now() ELSE NULL END,
      now(),
      now()
    );
  END IF;

  -- Build route & queue collection if auto-approved
  IF p_auto_approve THEN
    v_route := jsonb_build_object(
      'pickup_lat', coalesce(v_delivery.dropoff_lat, v_order.delivery_location_lat),
      'pickup_lng', coalesce(v_delivery.dropoff_lng, v_order.delivery_location_lng),
      'pickup_address', coalesce(v_delivery.dropoff_address, v_order.delivery_location_address),
      'pickup_phone', coalesce(v_order.customer_phone, v_customer.phone_number),
      'pickup_name', concat_ws(' ', v_customer.first_name, v_customer.last_name),
      'pickup_email', coalesce(v_order.customer_email, v_customer.email),
      'pickup_picture', v_customer.avatar_url,
      'dropoff_lat', coalesce(v_delivery.pickup_lat, v_pickup.latitude),
      'dropoff_lng', coalesce(v_delivery.pickup_lng, v_pickup.longitude),
      'dropoff_address', coalesce(v_delivery.pickup_address, v_pickup.address),
      'dropoff_phone', coalesce(v_pickup.contact_phone, v_vendor.phone_number),
      'dropoff_name', coalesce(v_pickup.contact_name, v_vendor.brand_name, 'MyPlug vendor'),
      'item', v_item.product_name,
      'quantity', v_item.quantity,
      'recorded_return', true
    );

    SELECT * INTO v_estimate FROM delivery_estimates WHERE order_id = v_order.id AND vendor_id = v_item.vendor_id AND courier_provider = 'dhl' ORDER BY created_at DESC, id LIMIT 1;
    IF v_delivery.courier_provider = 'dhl' OR v_estimate.id IS NOT NULL THEN
      IF v_estimate.dhl_quote->'origin' IS NOT NULL AND v_estimate.dhl_quote->'destination' IS NOT NULL THEN
        v_route := v_route || jsonb_build_object(
          'courier_provider', 'dhl',
          'origin', v_estimate.dhl_quote->'destination',
          'destination', v_estimate.dhl_quote->'origin',
          'declared_value', v_item.total_price,
          'items', (SELECT jsonb_agg(jsonb_build_object('product', q->'product', 'quantity', v_item.quantity)) FROM jsonb_array_elements(v_estimate.dhl_quote->'items') q WHERE q#>>'{product,id}' = v_item.product_id::text)
        );
      END IF;
    END IF;

    INSERT INTO return_collections (
      return_id, order_id, vendor_id, customer_id, route, approved_by, courier_provider, state
    ) VALUES (
      v_return_id, v_order.id, v_item.vendor_id, v_order.user_id, v_route, v_caller,
      coalesce(v_route->>'courier_provider', 'little_cab'), 'queued'
    ) ON CONFLICT (return_id) DO UPDATE SET
      route = EXCLUDED.route,
      state = 'queued',
      approved_by = v_caller,
      updated_at = now();
  END IF;

  -- Sync order_returns table
  DELETE FROM order_returns WHERE order_id = v_order.id;
  INSERT INTO order_returns (
    id, order_id, customer_id, reason, return_type, customer_message, status, admin_notes, created_at, updated_at
  ) VALUES (
    v_return_id, v_order.id, v_order.user_id,
    coalesce(nullif(trim(p_reason), ''), 'Defective product / return requested'),
    'refund',
    coalesce(nullif(trim(p_notes), ''), 'Customer return request submitted via support override.'),
    v_target_status,
    coalesce(nullif(trim(p_notes), ''), 'Admin authorized return collection'),
    now(), now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'return_id', v_return_id,
    'order_number', v_order.order_number,
    'status', v_target_status,
    'item_name', v_item.product_name,
    'total_price', v_item.total_price,
    'collection_queued', p_auto_approve
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_authorize_manual_return(text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_authorize_manual_return(text, text, text, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
