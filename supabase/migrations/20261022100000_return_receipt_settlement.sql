-- Approval queues collection only; receipt settles the exact purchased item once.
-- Existing wallet entries are preserved for reconciliation, never credited twice.
ALTER TABLE public.return_collections ADD COLUMN start_code text, ADD COLUMN end_code text,
 ADD COLUMN courier_provider text NOT NULL DEFAULT 'little_cab' CHECK(courier_provider IN ('little_cab','dhl')),
 ADD COLUMN booking_request jsonb, ADD COLUMN booking_response jsonb, ADD COLUMN collection_fee numeric;
CREATE OR REPLACE FUNCTION public.queue_approved_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.orders; i public.order_items; p public.vendor_pickup_locations; d public.deliveries; customer public.profiles; vendor public.profiles; amount numeric; route jsonb; e public.delivery_estimates;
BEGIN
 IF NEW.status='approved' AND OLD.status<>'approved' AND NOT coalesce(public.is_admin_actor(auth.uid()),false) AND auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Only admin can approve return collection' USING ERRCODE='42501'; END IF;
 IF NEW.status<>'approved' OR OLD.status='approved' THEN RETURN NEW; END IF;
 SELECT * INTO o FROM orders WHERE id=NEW.order_id FOR UPDATE;
 SELECT * INTO i FROM order_items WHERE id=NEW.order_item_id AND order_id=o.id AND vendor_id=NEW.vendor_id;
 IF i.id IS NULL THEN RAISE EXCEPTION 'Return item needs support reconciliation'; END IF;
 SELECT * INTO d FROM deliveries WHERE order_id=o.id AND vendor_id=NEW.vendor_id;
 SELECT * INTO p FROM vendor_pickup_locations WHERE vendor_id=NEW.vendor_id AND is_active ORDER BY is_primary DESC LIMIT 1;
 SELECT * INTO customer FROM profiles WHERE id=NEW.user_id;
 SELECT * INTO vendor FROM profiles WHERE id=NEW.vendor_id;
 -- Use the same lock as withdrawals before recording a reversal.
 PERFORM 1 FROM profiles WHERE id=NEW.vendor_id FOR UPDATE;
 route:=jsonb_build_object('pickup_lat',coalesce(d.dropoff_lat,o.delivery_location_lat),'pickup_lng',coalesce(d.dropoff_lng,o.delivery_location_lng),
 'pickup_address',coalesce(d.dropoff_address,o.delivery_location_address),'pickup_phone',coalesce(o.customer_phone,customer.phone_number),
 'pickup_name',concat_ws(' ',customer.first_name,customer.last_name),
 'dropoff_lat',coalesce(d.pickup_lat,p.latitude),'dropoff_lng',coalesce(d.pickup_lng,p.longitude),
 'dropoff_address',coalesce(d.pickup_address,p.address),'dropoff_phone',coalesce(p.contact_phone,vendor.phone_number),
 'dropoff_name',coalesce(p.contact_name,vendor.brand_name,'MyPlug vendor'),'item',i.product_name,'quantity',i.quantity);
 SELECT * INTO e FROM delivery_estimates WHERE order_id=o.id AND vendor_id=NEW.vendor_id AND courier_provider='dhl' ORDER BY created_at DESC,id LIMIT 1;
 IF d.courier_provider='dhl' OR e.id IS NOT NULL THEN
   IF e.dhl_quote->'origin' IS NULL OR e.dhl_quote->'destination' IS NULL THEN RAISE EXCEPTION 'Verified DHL postal addresses required before approval'; END IF;
   route:=route||jsonb_build_object('courier_provider','dhl','origin',e.dhl_quote->'destination','destination',e.dhl_quote->'origin',
     'declared_value',i.total_price,'items',(SELECT jsonb_agg(jsonb_build_object('product',q->'product','quantity',i.quantity)) FROM jsonb_array_elements(e.dhl_quote->'items') q WHERE q#>>'{product,id}'=i.product_id::text));
   IF jsonb_array_length(coalesce(nullif(route->'items','null'::jsonb),'[]'::jsonb))<>1 THEN RAISE EXCEPTION 'Return parcel dimensions require reconciliation'; END IF;
 ELSIF route->>'pickup_lat' IS NULL OR route->>'pickup_lng' IS NULL OR route->>'dropoff_lat' IS NULL OR route->>'dropoff_lng' IS NULL THEN
 RAISE EXCEPTION 'Customer and vendor coordinates are required before approval'; END IF;
 INSERT INTO return_collections(return_id,order_id,vendor_id,customer_id,route,approved_by,courier_provider)
 VALUES(NEW.id,o.id,NEW.vendor_id,NEW.user_id,route,auth.uid(),coalesce(route->>'courier_provider','little_cab')) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.approve_return_collection(p_return_id uuid,p_notes text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.return_requests;
BEGIN
 SELECT * INTO r FROM return_requests WHERE id=p_return_id FOR UPDATE;
 IF auth.uid() IS NULL OR r.id IS NULL OR NOT coalesce(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF r.status IN ('approved','completed') THEN RETURN; END IF;
 IF r.status<>'pending' THEN RAISE EXCEPTION 'Return cannot be approved'; END IF;
 IF length(trim(coalesce(p_notes,'')))=0 THEN RAISE EXCEPTION 'Approval notes required'; END IF;
 UPDATE return_requests SET status='approved',
 admin_notes=CASE WHEN public.is_admin_actor(auth.uid()) THEN p_notes ELSE admin_notes END,
 vendor_notes=CASE WHEN vendor_id=auth.uid() THEN p_notes ELSE vendor_notes END WHERE id=r.id;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_return_receipt(p_return_id uuid,p_notes text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.return_requests; c public.return_collections; o public.orders; i public.order_items; amount numeric;
BEGIN
 SELECT * INTO r FROM return_requests WHERE id=p_return_id FOR UPDATE;
 IF auth.uid() IS NULL OR r.id IS NULL OR r.vendor_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM return_collections WHERE return_id=r.id FOR UPDATE;
 IF r.status='completed' AND c.received_at IS NOT NULL THEN RETURN; END IF;
 IF r.status<>'approved' OR c.state NOT IN ('booked','delivered') OR coalesce(c.parcel_status,'') NOT IN ('picked_up','in_transit','delivered') OR (c.courier_provider='little_cab' AND c.end_code IS NULL) OR c.trip_id IS NULL THEN RAISE EXCEPTION 'Courier must confirm return delivery before receipt'; END IF;
 IF length(trim(coalesce(p_notes,'')))=0 THEN RAISE EXCEPTION 'Receipt notes required'; END IF;
 SELECT * INTO o FROM orders WHERE id=r.order_id FOR UPDATE;
 SELECT * INTO i FROM order_items WHERE id=r.order_item_id AND order_id=r.order_id AND vendor_id=r.vendor_id;
 PERFORM 1 FROM profiles WHERE id=r.vendor_id FOR UPDATE;
 IF r.return_type='refund' THEN
   -- Exact purchased line total, not the full multi-vendor order or a current catalog price.
   amount:=i.total_price;
   IF amount IS NULL OR amount<=0 OR coalesce(o.currency,'KES')<>'KES' OR coalesce(o.payment_status,'') NOT IN ('paid','completed') THEN
     RAISE EXCEPTION 'Verified KES item payment required for wallet refund'; END IF;
   INSERT INTO return_wallet_entries(return_id,order_id,vendor_id,customer_id,amount,currency)
   VALUES(r.id,o.id,r.vendor_id,r.user_id,amount,'KES') ON CONFLICT DO NOTHING;
 END IF;
 UPDATE return_collections SET state='received',received_by=auth.uid(),received_at=now(),updated_at=now() WHERE return_id=r.id;
 UPDATE return_requests SET status='completed',vendor_notes=p_notes WHERE id=r.id;
END $$;

CREATE OR REPLACE FUNCTION public.return_collection_list() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('return_id',r.id,'order_id',r.order_id,'product_name',i.product_name,
 'status',r.status,'return_type',r.return_type,'reason',r.reason,'message',r.message,'notes',coalesce(r.admin_notes,r.vendor_notes),
 'start_code',CASE WHEN r.user_id=auth.uid() THEN c.start_code END,'end_code',CASE WHEN r.vendor_id=auth.uid() AND c.received_at IS NOT NULL THEN c.end_code END,'can_receive',(c.courier_provider='dhl' OR c.end_code IS NOT NULL) AND c.state IN ('booked','delivered') AND c.parcel_status IN ('picked_up','in_transit','delivered'),'courier_provider',c.courier_provider,'tracking_reference',CASE WHEN c.courier_provider='dhl' THEN c.trip_id END,'collection_state',c.state,'parcel_status',c.parcel_status,'last_error',c.last_error,'received_at',c.received_at,
 'refund_amount',w.amount,'created_at',r.created_at) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM return_requests r LEFT JOIN order_items i ON i.id=r.order_item_id
 LEFT JOIN return_collections c ON c.return_id=r.id LEFT JOIN return_wallet_entries w ON w.return_id=r.id
 WHERE auth.uid() IS NOT NULL AND (r.vendor_id=auth.uid() OR r.user_id=auth.uid() OR public.is_admin_actor(auth.uid()));
$$;

-- Targeted operations must not claim an unrelated customer's collection.
CREATE FUNCTION public.claim_return_collection(p_return_id uuid) RETURNS SETOF public.return_collections
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RETURN QUERY UPDATE return_collections c SET state='processing',attempts=c.attempts+1,attempt_id=gen_random_uuid(),updated_at=now()
 WHERE c.return_id=p_return_id AND c.state='queued' AND c.next_attempt_at<=now()
 AND EXISTS(SELECT 1 FROM return_requests r WHERE r.id=c.return_id AND r.status='approved') RETURNING c.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_return_collection(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_return_collection(uuid) TO service_role;
NOTIFY pgrst,'reload schema';
