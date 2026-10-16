-- Durable per-vendor fulfillment, trusted payment gate and private customer delivery data.
CREATE TABLE public.delivery_payment_confirmations (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id),
  transaction_id uuid NOT NULL REFERENCES public.transactions(id),
  confirmed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.vendor_fulfillments (
  order_id uuid NOT NULL REFERENCES public.orders(id),
  vendor_id uuid NOT NULL REFERENCES public.profiles(id),
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  acceptance text NOT NULL DEFAULT 'pending' CHECK (acceptance IN ('pending','accepted','rejected')),
  booking_state text NOT NULL DEFAULT 'awaiting_acceptance' CHECK (booking_state IN ('awaiting_acceptance','queued','processing','submitted','booked','needs_review','blocked','pickup','rejected')),
  parcel_status text NOT NULL DEFAULT 'awaiting_vendor_acceptance',
  accepted_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  attempt_id uuid,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(order_id,vendor_id)
);
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS tracking_url text;
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS last_sync_at timestamptz;
ALTER TABLE public.delivery_events ADD COLUMN IF NOT EXISTS event_key text;
CREATE UNIQUE INDEX delivery_event_key_unique ON public.delivery_events(event_key) WHERE event_key IS NOT NULL;
ALTER TABLE public.delivery_payment_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_fulfillments ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.delivery_payment_confirmations,public.vendor_fulfillments TO service_role;
REVOKE ALL ON public.delivery_payment_confirmations,public.vendor_fulfillments FROM anon,authenticated;
GRANT SELECT ON public.vendor_fulfillments TO authenticated;
CREATE POLICY fulfillment_read ON public.vendor_fulfillments FOR SELECT TO authenticated
 USING (vendor_id=auth.uid() OR customer_id=auth.uid() OR public.is_admin_actor(auth.uid()));

-- Restrictive guards also constrain any older permissive policies still installed.
CREATE POLICY orders_private_destination ON public.orders AS RESTRICTIVE FOR SELECT TO authenticated
 USING (user_id=auth.uid() OR public.is_admin_actor(auth.uid()));
CREATE POLICY deliveries_private_destination ON public.deliveries AS RESTRICTIVE FOR SELECT TO authenticated
 USING (customer_id=auth.uid() OR public.is_admin_actor(auth.uid()));
CREATE POLICY estimates_private_destination ON public.delivery_estimates AS RESTRICTIVE FOR SELECT TO authenticated
 USING (customer_id=auth.uid() OR public.is_admin_actor(auth.uid()));
CREATE POLICY events_private_payload ON public.delivery_events AS RESTRICTIVE FOR SELECT TO authenticated
 USING (public.is_admin_actor(auth.uid()));
CREATE POLICY history_private_payload ON public.delivery_status_history AS RESTRICTIVE FOR SELECT TO authenticated
 USING (public.is_admin_actor(auth.uid()) OR EXISTS (SELECT 1 FROM public.deliveries d WHERE d.id=delivery_id AND d.customer_id=auth.uid()));
CREATE POLICY shipping_private_destination ON public.shipping AS RESTRICTIVE FOR SELECT TO authenticated
 USING (public.is_admin_actor(auth.uid()) OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id=order_id AND o.user_id=auth.uid()));
CREATE POLICY order_history_private_payload ON public.order_status_history AS RESTRICTIVE FOR SELECT TO authenticated
 USING (public.is_admin_actor(auth.uid()) OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id=order_id AND o.user_id=auth.uid()));

-- Browser writes must never create trusted paid state or mutate a confirmed parcel.
CREATE FUNCTION public.protect_fulfillment_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role()='service_role' OR (auth.role() IS NULL AND session_user IN ('postgres','supabase_admin')) OR public.is_admin_actor(auth.uid()) THEN IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END IF;
 IF TG_TABLE_NAME='orders' THEN
   IF TG_OP='INSERT' THEN
     IF NEW.status<>'pending' OR COALESCE(NEW.payment_status,'pending') NOT IN ('pending','unpaid') THEN RAISE EXCEPTION 'Payment state is server-managed'; END IF;
   ELSE
     IF NEW.status IS DISTINCT FROM OLD.status OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
       OR ((OLD.payment_status IN ('completed','paid') OR EXISTS (SELECT 1 FROM delivery_payment_confirmations WHERE order_id=OLD.id))
         AND (to_jsonb(NEW)-ARRAY['delivery_rating','delivery_review_comment','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['delivery_rating','delivery_review_comment','updated_at'])) THEN
       RAISE EXCEPTION 'Confirmed order changes require a server action';
     END IF;
   END IF;
 ELSIF TG_TABLE_NAME IN ('transactions','payments') THEN
   IF TG_OP='UPDATE' OR NEW.status NOT IN ('pending','initiated') THEN RAISE EXCEPTION 'Payment verification is server-managed'; END IF;
 ELSIF TG_TABLE_NAME='order_items' THEN
   IF EXISTS (SELECT 1 FROM orders WHERE id IN (NEW.order_id,OLD.order_id) AND payment_status IN ('completed','paid'))
     OR EXISTS (SELECT 1 FROM delivery_payment_confirmations WHERE order_id=NEW.order_id OR order_id=OLD.order_id) THEN RAISE EXCEPTION 'Confirmed order items cannot change'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_order_payment BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.protect_fulfillment_payment();
CREATE TRIGGER protect_transaction_payment BEFORE INSERT OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.protect_fulfillment_payment();
CREATE TRIGGER protect_payment_record BEFORE INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.protect_fulfillment_payment();
CREATE TRIGGER protect_confirmed_items BEFORE INSERT OR UPDATE OR DELETE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.protect_fulfillment_payment();

CREATE FUNCTION public.confirm_delivery_payment(p_order_id uuid,p_transaction_id uuid) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o orders; t transactions;
BEGIN
 SELECT * INTO o FROM orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO t FROM transactions WHERE id=p_transaction_id;
 IF o.id IS NULL OR t.id IS NULL OR t.order_id IS DISTINCT FROM o.id OR t.status IS DISTINCT FROM 'success' OR t.amount IS NULL OR o.total_amount IS NULL
   OR abs(t.amount-o.total_amount)>=0.01 OR upper(COALESCE(t.currency,''))<>upper(COALESCE(o.currency,'KES'))
 THEN RAISE EXCEPTION 'Verified matching payment required'; END IF;
 INSERT INTO delivery_payment_confirmations(order_id,transaction_id) VALUES(o.id,t.id) ON CONFLICT DO NOTHING;
 INSERT INTO vendor_fulfillments(order_id,vendor_id,customer_id)
 SELECT DISTINCT o.id,i.vendor_id,o.user_id FROM order_items i WHERE i.order_id=o.id AND i.vendor_id IS NOT NULL ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.confirm_delivery_payment(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_delivery_payment(uuid,uuid) TO service_role;

CREATE FUNCTION public.vendor_order_action(p_order_id uuid,p_action text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f vendor_fulfillments; o orders;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT * INTO o FROM orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO f FROM vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=auth.uid() FOR UPDATE;
 IF f.order_id IS NULL THEN RAISE EXCEPTION 'Verified payment and vendor ownership required'; END IF;
 IF o.status IN ('cancelled','refunded','vendor_rejected','delivery_cancelled','delivered') THEN RAISE EXCEPTION 'Order no longer accepts vendor actions'; END IF;
 IF p_action NOT IN ('accept','reject') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF f.acceptance <> 'pending' THEN
   IF (p_action='accept' AND f.acceptance='accepted') OR (p_action='reject' AND f.acceptance='rejected') THEN
     RETURN jsonb_build_object('ok',true,'bookingState',f.booking_state);
   END IF;
   RAISE EXCEPTION 'Acceptance already recorded';
 END IF;
 IF p_action='accept' AND COALESCE(o.fulfillment_method,'delivery')<>'pickup' THEN
   IF NOT EXISTS(SELECT 1 FROM vendor_pickup_locations WHERE vendor_id=auth.uid() AND is_active AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'Configure a valid pickup location first'; END IF;
   IF o.delivery_location_lat IS NULL OR o.delivery_location_lng IS NULL THEN RAISE EXCEPTION 'Customer delivery coordinates missing'; END IF;
 END IF;
 UPDATE vendor_fulfillments SET acceptance=CASE WHEN p_action='accept' THEN 'accepted' ELSE 'rejected' END,
  accepted_at=CASE WHEN p_action='accept' THEN now() END,
  booking_state=CASE WHEN p_action='reject' THEN 'rejected' WHEN o.fulfillment_method='pickup' THEN 'pickup' ELSE 'queued' END,
  parcel_status=CASE WHEN p_action='reject' THEN 'vendor_rejected' ELSE 'preparing' END,updated_at=now()
 WHERE order_id=f.order_id AND vendor_id=f.vendor_id RETURNING * INTO f;
 RETURN jsonb_build_object('ok',true,'bookingState',f.booking_state);
END $$;
REVOKE ALL ON FUNCTION public.vendor_order_action(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_order_action(uuid,text) TO authenticated;

-- Vendor DTO deliberately excludes customer IDs/addresses, notes, provider trip IDs and raw payloads.
CREATE FUNCTION public.vendor_orders_safe() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE(jsonb_agg(rowdata ORDER BY created_at DESC),'[]'::jsonb) FROM (
 SELECT o.created_at,jsonb_build_object('id',o.id,'order_number',o.order_number,'created_at',o.created_at,
 'status',COALESCE(f.parcel_status,o.status),'booking_state',COALESCE(f.booking_state,'verification_pending'),
 'is_gift',o.is_gift,'fulfillment_method',o.fulfillment_method,'currency',o.currency,
 'total_amount',(SELECT sum(i.total_price) FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid()),
 'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'product_id',i.product_id,'vendor_id',i.vendor_id,
 'product_name',i.product_name,'product_sku',i.product_sku,'product_image',i.product_image,'quantity',i.quantity,
 'unit_price',i.unit_price,'total_price',i.total_price,'selected_attributes',to_jsonb(i)->'selected_attributes','products',(SELECT jsonb_build_object('vendor_id',p.vendor_id,'category',p.category,'subcategory',p.subcategory,'commission_percentage',p.commission_percentage) FROM products p WHERE p.id=i.product_id))),'[]'::jsonb)
 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) rowdata
 FROM orders o LEFT JOIN vendor_fulfillments f ON f.order_id=o.id AND f.vendor_id=auth.uid()
 WHERE auth.uid() IS NOT NULL AND o.payment_status IN ('completed','paid') AND EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) q;
$$;
REVOKE ALL ON FUNCTION public.vendor_orders_safe() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_orders_safe() TO authenticated;

CREATE FUNCTION public.claim_delivery_job(p_order_ids uuid[] DEFAULT NULL) RETURNS SETOF public.vendor_fulfillments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 -- A submitted HTTP request may have succeeded. Never automatically rebook an expired submission.
 UPDATE vendor_fulfillments SET booking_state='needs_review',last_error='Booking result unknown; reconcile with courier',updated_at=now()
 WHERE booking_state='submitted' AND lease_until<now();
 UPDATE vendor_fulfillments SET booking_state='queued',updated_at=now() WHERE booking_state='processing' AND lease_until<now();
 RETURN QUERY UPDATE vendor_fulfillments SET booking_state='processing',attempts=attempts+1,
 attempt_id=gen_random_uuid(),lease_until=now()+interval '4 minutes',updated_at=now()
 WHERE (order_id,vendor_id) IN (SELECT order_id,vendor_id FROM vendor_fulfillments WHERE booking_state='queued'
 AND (p_order_ids IS NULL OR order_id=ANY(p_order_ids)) AND next_attempt_at<=now() ORDER BY next_attempt_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_delivery_job(uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_delivery_job(uuid[]) TO service_role;

-- Serialize updates per order; ignore stale/unknown events before calling this function.
CREATE FUNCTION public.apply_delivery_status(p_delivery_id uuid,p_status text,p_payload jsonb,p_source text,p_tracking_url text DEFAULT NULL) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d deliveries; old_rank integer; new_rank integer;
BEGIN
 SELECT * INTO d FROM deliveries WHERE id=p_delivery_id;
 IF d.id IS NULL THEN RAISE EXCEPTION 'Delivery missing'; END IF;
 PERFORM 1 FROM orders WHERE id=d.order_id FOR UPDATE;
 SELECT * INTO d FROM deliveries WHERE id=p_delivery_id FOR UPDATE;
 IF p_status NOT IN ('awaiting_dispatch','driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered','cancelled','delivery_failed') THEN RETURN; END IF;
 old_rank=array_position(ARRAY['awaiting_dispatch','driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],d.status);
 new_rank=array_position(ARRAY['awaiting_dispatch','driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],p_status);
 IF d.status IN ('delivered','cancelled','delivery_failed') AND p_status<>d.status THEN RETURN; END IF;
 IF new_rank IS NOT NULL AND old_rank IS NOT NULL AND new_rank<old_rank THEN RETURN; END IF;
 UPDATE deliveries SET status=p_status,latest_response=p_payload,
 driver_name=COALESCE(p_payload#>>'{driver,name}',driver_name),driver_phone=COALESCE(p_payload#>>'{driver,mobile}',driver_phone),
 driver_picture=COALESCE(p_payload#>>'{driver,picture}',driver_picture),driver_rating=COALESCE(p_payload#>>'{driver,rating}',driver_rating),
 vehicle_reg=COALESCE(p_payload#>>'{car,plate}',vehicle_reg),tracking_url=COALESCE(p_tracking_url,tracking_url),
 completed_at=CASE WHEN p_status='delivered' THEN COALESCE(completed_at,now()) ELSE completed_at END,updated_at=now() WHERE id=d.id;
 IF d.status<>p_status THEN INSERT INTO delivery_status_history(delivery_id,from_status,to_status,source) VALUES(d.id,d.status,p_status,p_source); END IF;
 UPDATE vendor_fulfillments SET parcel_status=p_status,updated_at=now() WHERE order_id=d.order_id AND vendor_id=d.vendor_id;
 IF NOT EXISTS (SELECT 1 FROM vendor_fulfillments WHERE order_id=d.order_id AND parcel_status<>'delivered') THEN
   UPDATE orders SET status='delivered',actual_delivery_date=COALESCE(actual_delivery_date,now()) WHERE id=d.order_id AND status NOT IN ('cancelled','refunded');
 ELSIF EXISTS (SELECT 1 FROM vendor_fulfillments WHERE order_id=d.order_id AND parcel_status IN ('picked_up','in_transit')) THEN
   UPDATE orders SET status='in_transit' WHERE id=d.order_id AND status NOT IN ('delivered','cancelled','refunded');
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.apply_delivery_status(uuid,text,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_delivery_status(uuid,text,jsonb,text,text) TO service_role;
NOTIFY pgrst,'reload schema';

ALTER TABLE public.vendor_fulfillments REPLICA IDENTITY FULL;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='vendor_fulfillments') THEN
   ALTER PUBLICATION supabase_realtime ADD TABLE public.vendor_fulfillments;
 END IF;
END $$;

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS delivery_checked_at timestamptz;
CREATE FUNCTION public.delivery_payment_candidates() RETURNS SETOF public.transactions
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 WITH candidates AS (
 SELECT t.id FROM transactions t JOIN orders o ON o.id=t.order_id
 WHERE lower(t.provider)='pesapal' AND t.reference_id IS NOT NULL
 AND t.status IN ('pending','success') AND o.status NOT IN ('cancelled','refunded','delivered')
 AND NOT EXISTS(SELECT 1 FROM delivery_payment_confirmations c WHERE c.order_id=t.order_id)
 AND (t.delivery_checked_at IS NULL OR t.delivery_checked_at<now()-interval '5 minutes')
 ORDER BY t.delivery_checked_at NULLS FIRST LIMIT 5 FOR UPDATE OF t SKIP LOCKED
 ) UPDATE transactions t SET delivery_checked_at=now() FROM candidates c WHERE t.id=c.id RETURNING t.*;
$$;
REVOKE ALL ON FUNCTION public.delivery_payment_candidates() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_payment_candidates() TO service_role;
