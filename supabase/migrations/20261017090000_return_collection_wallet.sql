-- Additive: preserve the live app's pending/approved/rejected/completed contract.
CREATE TABLE public.return_collections (
 return_id uuid PRIMARY KEY REFERENCES public.return_requests(id),
 order_id uuid NOT NULL REFERENCES public.orders(id), vendor_id uuid NOT NULL, customer_id uuid NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','processing','submitted','booked','needs_review','blocked','delivered','received')),
 trip_id text UNIQUE, parcel_status text, attempts integer NOT NULL DEFAULT 0,
 attempt_id uuid, next_attempt_at timestamptz NOT NULL DEFAULT now(), last_error text,
 route jsonb NOT NULL, approved_by uuid, received_by uuid, received_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.return_wallet_entries (
 return_id uuid PRIMARY KEY REFERENCES public.return_requests(id),
 order_id uuid NOT NULL, vendor_id uuid NOT NULL, customer_id uuid NOT NULL,
 amount numeric(10,2) NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='KES'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.return_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_wallet_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.return_collections,public.return_wallet_entries FROM anon,authenticated;
GRANT SELECT ON public.return_wallet_entries TO authenticated;
GRANT ALL ON public.return_collections,public.return_wallet_entries TO service_role;
CREATE POLICY return_wallet_read ON public.return_wallet_entries FOR SELECT TO authenticated
 USING(customer_id=auth.uid() OR vendor_id=auth.uid() OR public.is_admin_actor(auth.uid()));

-- Enforce reversal liabilities on the server, including existing withdrawal clients.
CREATE FUNCTION public.guard_return_withdrawal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gross numeric; reversed numeric; reserved numeric;
BEGIN
 IF NEW.status NOT IN ('pending','approved','completed') THEN RETURN NEW; END IF;
 -- Serialize withdrawal requests and approvals for this vendor.
 PERFORM 1 FROM public.profiles WHERE id=NEW.vendor_id FOR UPDATE;
 SELECT coalesce(sum(net_amount),0) INTO gross FROM public.vendor_earnings
 WHERE vendor_id=NEW.vendor_id AND status IN ('available','on_hold','paid') AND available_date<=now();
 SELECT coalesce(sum(amount),0) INTO reversed FROM public.return_wallet_entries WHERE vendor_id=NEW.vendor_id;
 IF reversed=0 THEN RETURN NEW; END IF;
 SELECT coalesce(sum(amount),0) INTO reserved FROM public.withdrawals WHERE vendor_id=NEW.vendor_id AND id IS DISTINCT FROM NEW.id AND status IN ('pending','approved','completed');
 IF NEW.amount<=0 OR NEW.amount>gross-reversed-reserved THEN RAISE EXCEPTION 'Insufficient vendor balance after return reversals'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_return_withdrawal BEFORE INSERT OR UPDATE OF amount,status,vendor_id ON public.withdrawals FOR EACH ROW EXECUTE FUNCTION public.guard_return_withdrawal();

CREATE FUNCTION public.return_collection_list() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('return_id',r.id,'order_id',r.order_id,'product_name',i.product_name,
 'status',r.status,'return_type',r.return_type,'reason',r.reason,'message',r.message,'notes',coalesce(r.admin_notes,r.vendor_notes),
 'collection_state',c.state,'parcel_status',c.parcel_status,'last_error',c.last_error,'received_at',c.received_at,
 'refund_amount',w.amount,'created_at',r.created_at) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM return_requests r LEFT JOIN order_items i ON i.id=r.order_item_id
 LEFT JOIN return_collections c ON c.return_id=r.id LEFT JOIN return_wallet_entries w ON w.return_id=r.id
 WHERE auth.uid() IS NOT NULL AND (r.vendor_id=auth.uid() OR r.user_id=auth.uid() OR public.is_admin_actor(auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.return_collection_list() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.return_collection_list() TO authenticated;

CREATE FUNCTION public.vendor_return_wallet_summary() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE available numeric; pending numeric; lifetime numeric; reversed numeric; paid numeric; reserved numeric;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 SELECT coalesce(sum(net_amount) FILTER(WHERE available_date<=now()),0),coalesce(sum(net_amount) FILTER(WHERE available_date>now() OR available_date IS NULL),0),coalesce(sum(net_amount),0)
 INTO available,pending,lifetime FROM vendor_earnings WHERE vendor_id=auth.uid() AND status IN ('pending','available','on_hold','paid');
 SELECT coalesce(sum(amount),0) INTO reversed FROM return_wallet_entries WHERE vendor_id=auth.uid();
 SELECT coalesce(sum(amount) FILTER(WHERE status='completed'),0),coalesce(sum(amount) FILTER(WHERE status IN ('pending','approved')),0) INTO paid,reserved FROM withdrawals WHERE vendor_id=auth.uid();
 RETURN jsonb_build_object('available',available-paid-reserved-reversed,'pending',pending,'lifetime',lifetime,'reversed',reversed,'reserved',reserved);
END $$;
REVOKE ALL ON FUNCTION public.vendor_return_wallet_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_return_wallet_summary() TO authenticated;

-- Runs for existing admin approval controls as well as the new vendor action.
CREATE FUNCTION public.queue_approved_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.orders; i public.order_items; p public.vendor_pickup_locations; d public.deliveries; customer public.profiles; vendor public.profiles; amount numeric; route jsonb;
BEGIN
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
 IF route->>'pickup_lat' IS NULL OR route->>'pickup_lng' IS NULL OR route->>'dropoff_lat' IS NULL OR route->>'dropoff_lng' IS NULL THEN
 RAISE EXCEPTION 'Customer and vendor coordinates are required before approval'; END IF;
 INSERT INTO return_collections(return_id,order_id,vendor_id,customer_id,route,approved_by)
 VALUES(NEW.id,o.id,NEW.vendor_id,NEW.user_id,route,auth.uid()) ON CONFLICT DO NOTHING;
 IF NEW.return_type='refund' THEN
   -- Exact purchased line total, not the full multi-vendor order or a current catalog price.
   amount:=i.total_price;
   IF amount IS NULL OR amount<=0 OR coalesce(o.currency,'KES')<>'KES' OR o.payment_status NOT IN ('paid','completed') THEN
     RAISE EXCEPTION 'Verified KES item payment required for wallet refund'; END IF;
   INSERT INTO return_wallet_entries(return_id,order_id,vendor_id,customer_id,amount,currency)
   VALUES(NEW.id,o.id,NEW.vendor_id,NEW.user_id,amount,'KES') ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zy_queue_approved_return AFTER UPDATE OF status ON public.return_requests FOR EACH ROW EXECUTE FUNCTION public.queue_approved_return();

CREATE FUNCTION public.approve_return_collection(p_return_id uuid,p_notes text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.return_requests;
BEGIN
 SELECT * INTO r FROM return_requests WHERE id=p_return_id FOR UPDATE;
 IF auth.uid() IS NULL OR r.id IS NULL OR NOT(r.vendor_id=auth.uid() OR public.is_admin_actor(auth.uid())) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF r.status IN ('approved','completed') THEN RETURN; END IF;
 IF r.status<>'pending' THEN RAISE EXCEPTION 'Return cannot be approved'; END IF;
 IF length(trim(coalesce(p_notes,'')))=0 THEN RAISE EXCEPTION 'Approval notes required'; END IF;
 UPDATE return_requests SET status='approved',
 admin_notes=CASE WHEN public.is_admin_actor(auth.uid()) THEN p_notes ELSE admin_notes END,
 vendor_notes=CASE WHEN vendor_id=auth.uid() THEN p_notes ELSE vendor_notes END WHERE id=r.id;
END $$;
REVOKE ALL ON FUNCTION public.approve_return_collection(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.approve_return_collection(uuid,text) TO authenticated;

CREATE FUNCTION public.confirm_return_receipt(p_return_id uuid,p_notes text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.return_requests; c public.return_collections;
BEGIN
 SELECT * INTO r FROM return_requests WHERE id=p_return_id FOR UPDATE;
 IF auth.uid() IS NULL OR r.id IS NULL OR NOT(r.vendor_id=auth.uid() OR public.is_admin_actor(auth.uid())) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM return_collections WHERE return_id=r.id FOR UPDATE;
 IF r.status='completed' AND c.received_at IS NOT NULL THEN RETURN; END IF;
 IF r.status<>'approved' OR c.state<>'delivered' OR c.trip_id IS NULL THEN RAISE EXCEPTION 'Courier must confirm return delivery before receipt'; END IF;
 IF length(trim(coalesce(p_notes,'')))=0 THEN RAISE EXCEPTION 'Receipt notes required'; END IF;
 UPDATE return_collections SET state='received',received_by=auth.uid(),received_at=now(),updated_at=now() WHERE return_id=r.id;
 UPDATE return_requests SET status='completed',vendor_notes=p_notes WHERE id=r.id;
END $$;
REVOKE ALL ON FUNCTION public.confirm_return_receipt(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.confirm_return_receipt(uuid,text) TO authenticated;

CREATE FUNCTION public.claim_return_collection() RETURNS SETOF public.return_collections LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE return_collections SET state='needs_review',last_error='Interrupted booking; reconcile before retry',updated_at=now()
 WHERE state IN ('processing','submitted') AND updated_at<now()-interval '10 minutes';
 RETURN QUERY UPDATE return_collections SET state='processing',attempts=attempts+1,attempt_id=gen_random_uuid(),updated_at=now()
 WHERE return_id IN(SELECT return_id FROM return_collections WHERE state='queued' AND next_attempt_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_return_collection() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_return_collection() TO service_role;

CREATE FUNCTION public.apply_return_collection_status(p_return_id uuid,p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_status NOT IN ('driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered','cancelled','delivery_failed') THEN RETURN; END IF;
 UPDATE return_collections SET parcel_status=p_status,state=CASE WHEN p_status='delivered' THEN 'delivered' WHEN p_status IN ('cancelled','delivery_failed') THEN 'blocked' ELSE 'booked' END,
 last_error=CASE WHEN p_status IN ('cancelled','delivery_failed') THEN 'Return courier failed; support must reconcile' ELSE NULL END,updated_at=now()
 WHERE return_id=p_return_id AND state NOT IN ('delivered','received','blocked') AND
 (p_status IN ('cancelled','delivery_failed') OR array_position(ARRAY['driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],p_status)>=coalesce(array_position(ARRAY['driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],parcel_status),0));
END $$;
REVOKE ALL ON FUNCTION public.apply_return_collection_status(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_return_collection_status(uuid,text) TO service_role;

CREATE FUNCTION public.invoke_return_collection() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE secret text; project_url text;
BEGIN
 SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
 SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;
 IF secret IS NULL OR project_url IS NULL THEN RETURN; END IF;
 PERFORM net.http_post(url:=rtrim(project_url,'/')||'/functions/v1/return-collection-worker',headers:=jsonb_build_object('Content-Type','application/json','x-sync-secret',secret),body:='{}'::jsonb,timeout_milliseconds:=140000);
END $$;
REVOKE ALL ON FUNCTION public.invoke_return_collection() FROM PUBLIC,anon,authenticated;
SELECT cron.schedule('myplug-return-collections','* * * * *',$$SELECT public.invoke_return_collection()$$);

-- Vendors can add notes; support owns approval and confirmed resolution.
CREATE OR REPLACE FUNCTION public.guard_return_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.orders; i public.order_items; why text; admin boolean:=coalesce(public.is_admin_actor(auth.uid()),false) OR coalesce(auth.role()='service_role',false);
BEGIN
 IF TG_OP='INSERT' THEN
   SELECT * INTO o FROM public.orders WHERE id=NEW.order_id FOR UPDATE;
   IF o.user_id IS DISTINCT FROM NEW.user_id OR (auth.uid() IS DISTINCT FROM o.user_id AND NOT admin) THEN RAISE EXCEPTION 'Order ownership mismatch' USING ERRCODE='42501'; END IF;
   SELECT * INTO i FROM public.order_items WHERE order_id=NEW.order_id AND product_id=NEW.product_id AND (NEW.order_item_id IS NULL OR id=NEW.order_item_id) ORDER BY id LIMIT 1;
   IF i.id IS NULL OR i.vendor_id IS DISTINCT FROM NEW.vendor_id THEN RAISE EXCEPTION 'Invalid return item or vendor'; END IF;
   NEW.order_item_id:=i.id;
   why:=public.return_block_reason(NEW.order_id,i.id);
   IF why IS NOT NULL THEN RAISE EXCEPTION '%',why USING ERRCODE='P0001'; END IF;
   IF NEW.status<>'pending' THEN RAISE EXCEPTION 'New returns must be pending'; END IF;
   IF EXISTS(SELECT 1 FROM public.return_requests WHERE order_id=NEW.order_id AND product_id=NEW.product_id) THEN RAISE EXCEPTION 'A return has already been filed for this item. Kindly contact support.'; END IF;
 ELSE
   IF (NEW.order_id,NEW.user_id,NEW.product_id,NEW.vendor_id,NEW.order_item_id,NEW.return_type,NEW.reason,NEW.message) IS DISTINCT FROM (OLD.order_id,OLD.user_id,OLD.product_id,OLD.vendor_id,OLD.order_item_id,OLD.return_type,OLD.reason,OLD.message) THEN RAISE EXCEPTION 'Return identity and request details cannot be changed'; END IF;
   IF NEW.admin_notes IS DISTINCT FROM OLD.admin_notes AND NOT admin THEN RAISE EXCEPTION 'Only support can change admin notes' USING ERRCODE='42501'; END IF;
   IF NEW.vendor_notes IS DISTINCT FROM OLD.vendor_notes AND auth.uid() IS DISTINCT FROM OLD.vendor_id AND NOT admin THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
   IF NEW.status IS DISTINCT FROM OLD.status THEN
     IF NOT admin AND NOT (auth.uid()=OLD.vendor_id AND ((OLD.status='pending' AND NEW.status='approved') OR (OLD.status='approved' AND NEW.status='completed'))) THEN RAISE EXCEPTION 'Not authorized to review return' USING ERRCODE='42501'; END IF;
     IF NOT ((OLD.status='pending' AND NEW.status IN ('approved','rejected')) OR (OLD.status='approved' AND NEW.status='completed')) THEN RAISE EXCEPTION 'Invalid return status transition'; END IF;
     IF NEW.status='rejected' AND nullif(trim(coalesce(NEW.admin_notes,NEW.vendor_notes,'')),'') IS NULL THEN RAISE EXCEPTION 'Please explain why the return was rejected'; END IF;
     IF NEW.status='completed' AND NOT EXISTS(SELECT 1 FROM public.return_collections WHERE return_id=OLD.id AND state='received' AND received_at IS NOT NULL) THEN RAISE EXCEPTION 'Confirm returned parcel receipt before completing return'; END IF;
     NEW.processed_at:=now();
   END IF;
 END IF;
 RETURN NEW;
END $$;
