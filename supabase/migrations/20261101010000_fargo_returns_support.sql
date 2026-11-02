-- Migration: Fargo Courier Returns Support
-- 1. Update return_collections check constraint to allow 'fargo'
ALTER TABLE public.return_collections DROP CONSTRAINT IF EXISTS return_collections_courier_provider_check;
ALTER TABLE public.return_collections ADD CONSTRAINT return_collections_courier_provider_check 
  CHECK (courier_provider IN ('little_cab', 'dhl', 'fargo', 'other'));

-- 2. Update queue_approved_return trigger function
CREATE OR REPLACE FUNCTION public.queue_approved_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  o public.orders;
  i public.order_items;
  p public.vendor_pickup_locations;
  d public.deliveries;
  customer public.profiles;
  vendor public.profiles;
  amount numeric;
  route jsonb;
  e public.delivery_estimates;
  e_fargo public.delivery_estimates;
BEGIN
  IF NEW.status = 'approved' AND OLD.status <> 'approved' AND NOT COALESCE(public.is_admin_actor(auth.uid()), false) AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only admin can approve return collection' USING ERRCODE = '42501';
  END IF;

  IF NEW.status <> 'approved' OR OLD.status = 'approved' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO o FROM orders WHERE id = NEW.order_id FOR UPDATE;
  SELECT * INTO i FROM order_items WHERE id = NEW.order_item_id AND order_id = o.id AND vendor_id = NEW.vendor_id;
  IF i.id IS NULL THEN
    RAISE EXCEPTION 'Return item needs support reconciliation';
  END IF;

  SELECT * INTO d FROM deliveries WHERE order_id = o.id AND vendor_id = NEW.vendor_id;
  SELECT * INTO p FROM vendor_pickup_locations WHERE vendor_id = NEW.vendor_id AND is_active ORDER BY is_primary DESC LIMIT 1;
  SELECT * INTO customer FROM profiles WHERE id = NEW.user_id;
  SELECT * INTO vendor FROM profiles WHERE id = NEW.vendor_id;

  PERFORM 1 FROM profiles WHERE id = NEW.vendor_id FOR UPDATE;

  route := jsonb_build_object(
    'pickup_lat', COALESCE(d.dropoff_lat, o.delivery_location_lat),
    'pickup_lng', COALESCE(d.dropoff_lng, o.delivery_location_lng),
    'pickup_address', COALESCE(d.dropoff_address, o.delivery_location_address),
    'pickup_phone', COALESCE(o.customer_phone, customer.phone_number),
    'pickup_name', CONCAT_WS(' ', customer.first_name, customer.last_name),
    'pickup_email', customer.email,
    'pickup_picture', customer.avatar_url,
    'dropoff_lat', COALESCE(d.pickup_lat, p.latitude),
    'dropoff_lng', COALESCE(d.pickup_lng, p.longitude),
    'dropoff_address', COALESCE(d.pickup_address, p.address),
    'dropoff_phone', COALESCE(p.contact_phone, vendor.phone_number),
    'dropoff_name', COALESCE(p.contact_name, vendor.brand_name, 'MyPlug vendor'),
    'item', i.product_name,
    'quantity', i.quantity
  );

  SELECT * INTO e FROM delivery_estimates WHERE order_id = o.id AND vendor_id = NEW.vendor_id AND courier_provider = 'dhl' ORDER BY created_at DESC, id LIMIT 1;
  SELECT * INTO e_fargo FROM delivery_estimates WHERE order_id = o.id AND vendor_id = NEW.vendor_id AND courier_provider = 'fargo' ORDER BY created_at DESC, id LIMIT 1;

  IF d.courier_provider = 'dhl' OR e.id IS NOT NULL THEN
    IF e.dhl_quote->'origin' IS NULL OR e.dhl_quote->'destination' IS NULL THEN
      RAISE EXCEPTION 'Verified DHL postal addresses required before approval';
    END IF;
    route := route || jsonb_build_object(
      'courier_provider', 'dhl',
      'origin', e.dhl_quote->'destination',
      'destination', e.dhl_quote->'origin',
      'declared_value', i.total_price,
      'items', (SELECT jsonb_agg(jsonb_build_object('product', q->'product', 'quantity', i.quantity)) FROM jsonb_array_elements(e.dhl_quote->'items') q WHERE q#>>'{product,id}' = i.product_id::text)
    );
  ELSIF d.courier_provider = 'fargo' OR e_fargo.id IS NOT NULL THEN
    route := route || jsonb_build_object(
      'courier_provider', 'fargo',
      'branch', e_fargo.shipping_destination->>'city',
      'county', e_fargo.shipping_destination->>'stateOrProvince'
    );
  ELSIF route->>'pickup_lat' IS NULL OR route->>'pickup_lng' IS NULL OR route->>'dropoff_lat' IS NULL OR route->>'dropoff_lng' IS NULL THEN
    RAISE EXCEPTION 'Customer and vendor coordinates are required before approval';
  END IF;

  INSERT INTO return_collections(return_id, order_id, vendor_id, customer_id, route, approved_by, courier_provider)
  VALUES(NEW.id, o.id, NEW.vendor_id, NEW.user_id, route, auth.uid(), COALESCE(route->>'courier_provider', 'little_cab'))
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END $$;

-- 3. Update confirm_return_receipt so vendor can confirm receipt of Fargo parcels without little_cab end_code
CREATE OR REPLACE FUNCTION public.confirm_return_receipt(p_return_id uuid, p_notes text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public AS $$
DECLARE
  r public.return_requests;
  c public.return_collections;
  o public.orders;
  i public.order_items;
  amount numeric;
BEGIN
  SELECT * INTO r FROM return_requests WHERE id = p_return_id FOR UPDATE;
  IF auth.uid() IS NULL OR r.id IS NULL OR r.vendor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO c FROM return_collections WHERE return_id = r.id FOR UPDATE;
  IF r.status = 'completed' AND c.received_at IS NOT NULL THEN
    RETURN;
  END IF;

  IF r.status <> 'approved' OR c.state NOT IN ('booked', 'delivered') OR COALESCE(c.parcel_status, '') NOT IN ('picked_up', 'in_transit', 'delivered') OR (c.courier_provider = 'little_cab' AND c.end_code IS NULL) OR c.trip_id IS NULL THEN
    RAISE EXCEPTION 'Courier must confirm return delivery before receipt';
  END IF;

  IF length(trim(COALESCE(p_notes, ''))) = 0 THEN
    RAISE EXCEPTION 'Receipt notes required';
  END IF;

  SELECT * INTO o FROM orders WHERE id = r.order_id FOR UPDATE;
  SELECT * INTO i FROM order_items WHERE id = r.order_item_id AND order_id = r.order_id AND vendor_id = r.vendor_id;
  PERFORM 1 FROM profiles WHERE id = r.vendor_id FOR UPDATE;

  IF r.return_type = 'refund' THEN
    amount := i.total_price;
    IF amount IS NULL OR amount <= 0 OR COALESCE(o.currency, 'KES') <> 'KES' OR COALESCE(o.payment_status, '') NOT IN ('paid', 'completed') THEN
      RAISE EXCEPTION 'Verified KES item payment required for wallet refund';
    END IF;
    INSERT INTO return_wallet_entries(return_id, order_id, vendor_id, customer_id, amount, currency)
    VALUES(r.id, o.id, r.vendor_id, r.user_id, amount, 'KES')
    ON CONFLICT (return_id) DO NOTHING;
  END IF;

  UPDATE return_collections
  SET state = 'received',
      received_by = auth.uid(),
      received_at = now(),
      updated_at = now()
  WHERE return_id = r.id;

  UPDATE return_requests
  SET status = 'completed',
      vendor_notes = p_notes,
      updated_at = now()
  WHERE id = r.id;

  UPDATE order_returns
  SET status = 'completed',
      updated_at = now()
  WHERE order_id = r.order_id;
END $$;

-- 4. Update return_collection_list to return Fargo tracking reference, tracking url, and can_receive
CREATE OR REPLACE FUNCTION public.return_collection_list() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'return_id', r.id,
    'order_id', r.order_id,
    'order_number', o.order_number,
    'product_name', i.product_name,
    'status', r.status,
    'return_type', r.return_type,
    'reason', r.reason,
    'message', r.message,
    'notes', COALESCE(r.admin_notes, r.vendor_notes),
    'start_code', CASE WHEN (r.user_id = auth.uid() OR public.is_admin_actor(auth.uid())) THEN c.start_code END,
    'end_code', CASE WHEN (r.vendor_id = auth.uid() OR public.is_admin_actor(auth.uid())) THEN c.end_code END,
    'can_receive', (c.courier_provider IN ('dhl', 'fargo') OR c.end_code IS NOT NULL) AND c.state IN ('booked', 'delivered') AND c.parcel_status IN ('picked_up', 'in_transit', 'delivered'),
    'courier_provider', c.courier_provider,
    'tracking_reference', CASE WHEN c.courier_provider IN ('dhl', 'fargo') THEN c.trip_id END,
    'tracking_url', CASE WHEN c.courier_provider = 'fargo' THEN COALESCE(c.booking_response->>'tracking_url', 'https://www.fargocourier.co.ke/tracking?waybill=' || c.trip_id) END,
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

-- 5. RPC: admin_book_fargo_return for Admin to record Fargo return consignment & tracking
CREATE OR REPLACE FUNCTION public.admin_book_fargo_return(
  p_return_id uuid,
  p_waybill_ref text,
  p_tracking_url text,
  p_status text,
  p_admin_notes text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public AS $$
DECLARE
  caller uuid := auth.uid();
  r public.return_requests;
  c public.return_collections;
  o public.orders;
  i public.order_items;
  v_url text;
BEGIN
  IF caller IS NULL OR NOT COALESCE(public.is_admin_actor(caller), false) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  IF length(trim(COALESCE(p_waybill_ref, ''))) = 0 THEN
    RAISE EXCEPTION 'Fargo consignment / waybill reference required';
  END IF;

  IF COALESCE(p_status, '') NOT IN ('driver_assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid return parcel status';
  END IF;

  SELECT * INTO r FROM return_requests WHERE id = p_return_id FOR UPDATE;
  IF r.id IS NULL THEN
    RAISE EXCEPTION 'Return request not found';
  END IF;

  v_url := NULLIF(trim(p_tracking_url), '');
  IF v_url IS NULL THEN
    v_url := 'https://www.fargocourier.co.ke/tracking?waybill=' || trim(p_waybill_ref);
  END IF;

  SELECT * INTO c FROM return_collections WHERE return_id = p_return_id FOR UPDATE;
  IF c.return_id IS NULL THEN
    INSERT INTO return_collections(
      return_id, order_id, vendor_id, customer_id, courier_provider, trip_id, state, parcel_status, booking_response, approved_by
    )
    VALUES(
      r.id, r.order_id, r.vendor_id, r.user_id, 'fargo', trim(p_waybill_ref), 
      CASE WHEN p_status = 'delivered' THEN 'delivered' ELSE 'booked' END,
      p_status,
      jsonb_build_object('waybill', trim(p_waybill_ref), 'tracking_url', v_url),
      caller
    )
    RETURNING * INTO c;
  ELSE
    UPDATE return_collections
    SET courier_provider = 'fargo',
        trip_id = trim(p_waybill_ref),
        state = CASE WHEN p_status = 'delivered' THEN 'delivered' WHEN p_status = 'cancelled' THEN 'blocked' ELSE 'booked' END,
        parcel_status = p_status,
        booking_response = jsonb_build_object('waybill', trim(p_waybill_ref), 'tracking_url', v_url),
        received_at = CASE WHEN p_status = 'delivered' THEN COALESCE(received_at, now()) ELSE received_at END,
        updated_at = now()
    WHERE return_id = p_return_id
    RETURNING * INTO c;
  END IF;

  UPDATE return_requests
  SET status = CASE WHEN p_status = 'delivered' THEN 'completed' ELSE 'approved' END,
      admin_notes = COALESCE(NULLIF(trim(p_admin_notes), ''), admin_notes, 'Admin booked Fargo Courier collection'),
      processed_at = COALESCE(processed_at, now()),
      updated_at = now()
  WHERE id = p_return_id;

  UPDATE order_returns
  SET status = CASE WHEN p_status = 'delivered' THEN 'completed' ELSE 'approved' END,
      admin_notes = COALESCE(NULLIF(trim(p_admin_notes), ''), admin_notes),
      updated_at = now()
  WHERE order_id = r.order_id;

  IF p_status = 'delivered' AND r.return_type = 'refund' THEN
    SELECT * INTO o FROM orders WHERE id = r.order_id FOR UPDATE;
    SELECT * INTO i FROM order_items WHERE id = r.order_item_id;
    IF i.id IS NOT NULL AND COALESCE(o.currency, 'KES') = 'KES' THEN
      INSERT INTO return_wallet_entries(return_id, order_id, vendor_id, customer_id, amount, currency)
      VALUES(r.id, o.id, r.vendor_id, r.user_id, i.total_price, 'KES')
      ON CONFLICT (return_id) DO NOTHING;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'return_id', p_return_id,
    'waybill', trim(p_waybill_ref),
    'tracking_url', v_url,
    'status', p_status
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_book_fargo_return(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_book_fargo_return(uuid, text, text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
