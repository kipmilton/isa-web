-- Explicit per-parcel routing and durable admin follow-up, independent of worker scheduling.
ALTER TABLE public.delivery_estimates ADD COLUMN courier_provider text NOT NULL DEFAULT 'little_cab' CHECK (courier_provider IN ('little_cab','dhl'));
ALTER TABLE public.delivery_estimates ADD COLUMN pricing_policy text NOT NULL DEFAULT 'legacy_quote';
ALTER TABLE public.delivery_estimates ADD COLUMN source_fee_kes numeric;
ALTER TABLE public.delivery_estimates ADD COLUMN pickup_snapshot jsonb;
-- Preserve historical amounts. Only new DHL quotes use the KSh 2,000 tariff.
UPDATE public.delivery_estimates SET courier_provider='dhl' WHERE fee_kes>2000;
-- Recover only explicit, customer-owned legacy references; never guess a quote from location/time.
UPDATE public.delivery_estimates e SET order_id=o.id FROM public.orders o
WHERE o.delivery_estimate_id=e.id AND e.order_id IS NULL AND e.customer_id=o.user_id
AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id);

CREATE FUNCTION public.protect_delivery_quote() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF COALESCE(auth.role(),'')='service_role' OR current_user IN ('postgres','supabase_admin') THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF;
   RETURN NEW;
 END IF;
 IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Delivery quotes are server managed'; END IF;
 IF (to_jsonb(NEW)-'order_id') IS DISTINCT FROM (to_jsonb(OLD)-'order_id') THEN RAISE EXCEPTION 'Delivery quote prices and routing are immutable'; END IF;
 IF OLD.order_id IS NOT NULL AND NEW.order_id IS DISTINCT FROM OLD.order_id THEN RAISE EXCEPTION 'A quote cannot be moved to another order'; END IF;
 IF NEW.order_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.orders WHERE id=NEW.order_id AND user_id=auth.uid() AND user_id=NEW.customer_id) THEN RAISE EXCEPTION 'Quote ownership mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_delivery_quote BEFORE INSERT OR UPDATE OR DELETE ON public.delivery_estimates FOR EACH ROW EXECUTE FUNCTION public.protect_delivery_quote();

CREATE FUNCTION public.link_order_delivery_estimates(p_order_id uuid,p_estimate_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; vendors integer; quote_count integer; fee numeric;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 IF auth.uid() IS NULL OR o.id IS NULL OR o.user_id<>auth.uid() THEN RAISE EXCEPTION 'Order ownership required'; END IF;
 IF o.payment_status IN ('paid','completed') THEN RAISE EXCEPTION 'Cannot change paid delivery quotes'; END IF;
 SELECT count(DISTINCT vendor_id) INTO vendors FROM public.order_items WHERE order_id=o.id;
 IF vendors=0 OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND vendor_id IS NULL) THEN RAISE EXCEPTION 'Order vendor details are incomplete'; END IF;
 PERFORM id FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) ORDER BY id FOR UPDATE;
 SELECT count(*),sum(fee_kes) INTO quote_count,fee FROM public.delivery_estimates e
 WHERE e.id=ANY(p_estimate_ids) AND e.customer_id=o.user_id AND (e.order_id IS NULL OR e.order_id=o.id)
 AND e.currency='KES' AND abs(e.dropoff_lat-o.delivery_location_lat)<0.00001 AND abs(e.dropoff_lng-o.delivery_location_lng)<0.00001
 AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id);
 IF quote_count<>vendors OR quote_count<>COALESCE(cardinality(p_estimate_ids),0) OR
 (SELECT count(DISTINCT vendor_id) FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids))<>vendors THEN RAISE EXCEPTION 'A saved delivery quote is required for every vendor'; END IF;
 IF abs(fee-greatest(COALESCE(o.delivery_fee,0),COALESCE(o.shipping_amount,0)))>0.01 THEN RAISE EXCEPTION 'Delivery charge does not match saved quotes'; END IF;
 IF EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=o.id AND NOT(id=ANY(p_estimate_ids))) THEN RAISE EXCEPTION 'Order already has other delivery quotes'; END IF;
 UPDATE public.delivery_estimates SET order_id=o.id WHERE id=ANY(p_estimate_ids);
END $$;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) TO authenticated;

CREATE TABLE public.delivery_booking_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id),
 vendor_id uuid NOT NULL REFERENCES public.profiles(id), booking_state text NOT NULL, parcel_status text,
 attempts integer NOT NULL, error text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_booking_history_parcel ON public.delivery_booking_history(order_id,vendor_id,created_at DESC);
ALTER TABLE public.delivery_booking_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_booking_history FROM anon,authenticated;
GRANT SELECT ON public.delivery_booking_history TO authenticated;
GRANT ALL ON public.delivery_booking_history TO service_role;
CREATE POLICY delivery_booking_history_admin ON public.delivery_booking_history FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));
CREATE FUNCTION public.route_delivery_fulfillment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.acceptance='accepted' AND NEW.booking_state IN ('queued','processing') AND EXISTS(
 SELECT 1 FROM public.delivery_estimates WHERE order_id=NEW.order_id AND vendor_id=NEW.vendor_id AND courier_provider='dhl') THEN
   NEW.booking_state='blocked'; NEW.last_error='DHL manual booking required. Customer charge is the saved parcel fee; new DHL tariff is KSh 2,000.';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER route_delivery_fulfillment BEFORE INSERT OR UPDATE ON public.vendor_fulfillments FOR EACH ROW EXECUTE FUNCTION public.route_delivery_fulfillment();
CREATE FUNCTION public.record_delivery_booking_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' OR ROW(OLD.booking_state,OLD.parcel_status,OLD.last_error,OLD.attempts) IS DISTINCT FROM ROW(NEW.booking_state,NEW.parcel_status,NEW.last_error,NEW.attempts) THEN
 INSERT INTO public.delivery_booking_history(order_id,vendor_id,booking_state,parcel_status,attempts,error)
 VALUES(NEW.order_id,NEW.vendor_id,NEW.booking_state,NEW.parcel_status,NEW.attempts,NEW.last_error);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER record_delivery_booking_history AFTER INSERT OR UPDATE ON public.vendor_fulfillments FOR EACH ROW EXECUTE FUNCTION public.record_delivery_booking_history();
INSERT INTO public.delivery_booking_history(order_id,vendor_id,booking_state,parcel_status,attempts,error)
SELECT order_id,vendor_id,booking_state,parcel_status,attempts,last_error FROM public.vendor_fulfillments;

CREATE FUNCTION public.admin_delivery_list_v2(p_search text DEFAULT '',p_offset integer DEFAULT 0,p_attention boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin access required'; END IF;
 SELECT COALESCE(jsonb_agg(q.data ORDER BY q.created_at DESC,q.order_id,q.vendor_id),'[]'::jsonb) INTO result FROM (
 SELECT o.created_at,o.id order_id,i.vendor_id,jsonb_build_object(
 'order_id',o.id,'vendor_id',i.vendor_id,'order_number',o.order_number,'created_at',o.created_at,
 'payment_status',o.payment_status,'order_status',o.status,'total_amount',o.total_amount,
 'fulfillment_method',o.fulfillment_method,'is_gift',o.is_gift,
 'customer',jsonb_build_object('name',concat_ws(' ',c.first_name,c.last_name),'phone',COALESCE(NULLIF(o.customer_phone,''),c.phone_number),'email',to_jsonb(c)->>'email'),
 'vendor',jsonb_build_object('name',COALESCE(v.brand_name,concat_ws(' ',v.first_name,v.last_name)),'phone',v.phone_number,'email',to_jsonb(v)->>'email'),
 'dropoff',jsonb_build_object('address',o.delivery_location_address,'latitude',o.delivery_location_lat,'longitude',o.delivery_location_lng,'code',COALESCE(to_jsonb(o)->>'delivery_location_code',to_jsonb(o)->>'location_code',o.shipping_address->>'plus_code')),
 'pickup',COALESCE(e.pickup_snapshot,to_jsonb(p)),'fulfillment',to_jsonb(f),'delivery',to_jsonb(d)-ARRAY['request_payload','latest_response'],
 'estimate',jsonb_build_object('fee',e.fee_kes,'created_at',e.created_at,'courier_provider',e.courier_provider,'pricing_policy',e.pricing_policy,'source_fee',e.source_fee_kes),
 'booking_history',(SELECT COALESCE(jsonb_agg(h),'[]'::jsonb) FROM (SELECT booking_state,parcel_status,attempts,error,created_at FROM public.delivery_booking_history WHERE order_id=o.id AND vendor_id=i.vendor_id ORDER BY created_at DESC LIMIT 20) h),
 'items',i.items,'verified_payment',EXISTS(SELECT 1 FROM public.delivery_payment_confirmations pc WHERE pc.order_id=o.id),
 'audit',(SELECT COALESCE(jsonb_agg(a),'[]'::jsonb) FROM (SELECT action,details,created_at FROM public.delivery_admin_audit WHERE order_id=o.id AND vendor_id=i.vendor_id ORDER BY created_at DESC LIMIT 10) a)
 ) data
 FROM public.orders o JOIN (SELECT order_id,vendor_id,jsonb_agg(jsonb_build_object('name',product_name,'quantity',quantity)) items FROM public.order_items WHERE vendor_id IS NOT NULL GROUP BY order_id,vendor_id) i ON i.order_id=o.id
 LEFT JOIN public.profiles c ON c.id=o.user_id LEFT JOIN public.profiles v ON v.id=i.vendor_id
 LEFT JOIN public.vendor_fulfillments f ON f.order_id=o.id AND f.vendor_id=i.vendor_id
 LEFT JOIN public.deliveries d ON d.order_id=o.id AND d.vendor_id=i.vendor_id
 LEFT JOIN LATERAL (SELECT * FROM public.vendor_pickup_locations WHERE vendor_id=i.vendor_id AND is_active ORDER BY is_primary DESC,created_at DESC LIMIT 1) p ON true
 LEFT JOIN LATERAL (SELECT * FROM public.delivery_estimates WHERE order_id=o.id AND vendor_id=i.vendor_id ORDER BY created_at DESC LIMIT 1) e ON true
 WHERE COALESCE(o.fulfillment_method,'delivery')<>'pickup' AND (COALESCE(p_search,'')='' OR o.order_number ILIKE '%'||p_search||'%' OR v.brand_name ILIKE '%'||p_search||'%')
 AND (NOT COALESCE(p_attention,false) OR (o.payment_status IN ('paid','completed') AND o.status NOT IN ('cancelled','refunded','delivered') AND (f.order_id IS NULL OR e.id IS NULL OR f.booking_state IN ('blocked','needs_review') OR (f.acceptance='accepted' AND d.id IS NULL) OR d.status IN ('cancelled','delivery_failed'))))
 ORDER BY o.created_at DESC,o.id,i.vendor_id LIMIT 50 OFFSET greatest(0,COALESCE(p_offset,0))
 ) q;
 RETURN result;
END $$;


CREATE OR REPLACE FUNCTION public.admin_delivery_record(p_order_id uuid,p_vendor_id uuid,p_provider text,p_reference text,p_tracking_url text,p_status text,p_note text,p_reconciled boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; f public.vendor_fulfillments; d public.deliveries; p public.vendor_pickup_locations;
BEGIN
 IF auth.uid() IS NULL OR NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF COALESCE(p_provider,'') NOT IN ('little_cab','dhl','other') OR COALESCE(p_status,'') NOT IN ('driver_assigned','picked_up','in_transit','delivered','cancelled','delivery_failed') THEN RAISE EXCEPTION 'Invalid courier or status'; END IF;
 IF length(trim(COALESCE(p_reference,''))) NOT BETWEEN 1 AND 150 OR length(trim(COALESCE(p_note,''))) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Courier reference and audit note required'; END IF;
 IF COALESCE(p_tracking_url,'')<>'' AND (length(p_tracking_url)>2000 OR p_tracking_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+(:[0-9]+)?(/[^[:space:]]*)?$' OR p_tracking_url ~ '@') THEN RAISE EXCEPTION 'Use a valid HTTPS tracking URL without credentials'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=p_vendor_id FOR UPDATE;
 IF o.id IS NULL OR f.order_id IS NULL OR f.acceptance<>'accepted' OR o.payment_status NOT IN ('paid','completed') OR o.status IN ('cancelled','refunded') OR o.fulfillment_method='pickup'
 OR NOT EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id) THEN RAISE EXCEPTION 'Verified payment and accepted delivery order required'; END IF;
 IF f.booking_state IN ('processing','submitted') THEN RAISE EXCEPTION 'Booking is in progress; wait for reconciliation'; END IF;
 IF f.booking_state='needs_review' AND NOT COALESCE(p_reconciled,false) THEN RAISE EXCEPTION 'Confirm the previous courier attempt has been reconciled before recording a booking'; END IF;
 IF p_provider='little_cab' AND EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=o.id AND vendor_id=p_vendor_id AND (courier_provider='dhl' OR fee_kes>2000)) THEN RAISE EXCEPTION 'Above KSh 2,000: arrange a countrywide courier instead of Little Cab'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=o.id AND vendor_id=p_vendor_id FOR UPDATE;
 IF d.id IS NOT NULL AND d.status IN ('cancelled','delivery_failed') AND
 (d.courier_provider<>p_provider OR COALESCE(d.courier_reference,d.little_cab_trip_id) IS DISTINCT FROM trim(p_reference)) THEN
   IF NOT COALESCE(p_reconciled,false) THEN RAISE EXCEPTION 'Reconcile the failed booking before recording a replacement'; END IF;
   INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details)
   VALUES(o.id,p_vendor_id,auth.uid(),'replace_failed_booking',jsonb_build_object('previous_delivery',to_jsonb(d)-ARRAY['request_payload','latest_response'],'note',trim(p_note)));
   UPDATE public.deliveries SET courier_provider=p_provider,courier_reference=trim(p_reference),little_cab_trip_id=NULL,
     status='awaiting_dispatch',tracking_url=NULL,driver_name=NULL,driver_phone=NULL,driver_picture=NULL,driver_rating=NULL,vehicle_reg=NULL,
     request_payload=NULL,latest_response=NULL,completed_at=NULL,dispatched_at=now(),updated_at=now()
   WHERE id=d.id RETURNING * INTO d;
 END IF;
 IF d.id IS NOT NULL AND (d.courier_provider<>p_provider OR COALESCE(d.courier_reference,d.little_cab_trip_id) IS DISTINCT FROM trim(p_reference)) THEN RAISE EXCEPTION 'An existing booking cannot be replaced; reconcile it first'; END IF;
 IF d.id IS NOT NULL AND d.status IN ('delivered','cancelled','delivery_failed') AND d.status<>p_status THEN RAISE EXCEPTION 'Final delivery state cannot be reopened'; END IF;
 IF array_position(ARRAY['awaiting_dispatch','driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],p_status)<array_position(ARRAY['awaiting_dispatch','driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit','delivered'],d.status) THEN RAISE EXCEPTION 'Delivery progress cannot move backwards'; END IF;
 SELECT * INTO p FROM public.vendor_pickup_locations WHERE vendor_id=p_vendor_id AND is_active ORDER BY is_primary DESC LIMIT 1;
 IF d.id IS NULL THEN
 INSERT INTO public.deliveries(order_id,vendor_id,customer_id,courier_provider,courier_reference,status,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address)
 VALUES(o.id,p_vendor_id,o.user_id,p_provider,trim(p_reference),'awaiting_dispatch',p.latitude,p.longitude,p.address,o.delivery_location_lat,o.delivery_location_lng,o.delivery_location_address) RETURNING * INTO d;
 END IF;
 UPDATE public.deliveries SET courier_reference=trim(p_reference),tracking_url=NULLIF(trim(p_tracking_url),'') WHERE id=d.id;
 PERFORM public.apply_delivery_status(d.id,p_status,'{}'::jsonb,'sync',NULLIF(trim(p_tracking_url),''));
 UPDATE public.vendor_fulfillments SET booking_state='booked',last_error=NULL,updated_at=now() WHERE order_id=o.id AND vendor_id=p_vendor_id;
 INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details) VALUES(o.id,p_vendor_id,auth.uid(),'record_manual_delivery',jsonb_build_object('provider',p_provider,'reference',trim(p_reference),'status',p_status,'note',trim(p_note),'reconciled',p_reconciled));
END $$;

REVOKE ALL ON FUNCTION public.admin_delivery_list_v2(text,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_delivery_list_v2(text,integer,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
