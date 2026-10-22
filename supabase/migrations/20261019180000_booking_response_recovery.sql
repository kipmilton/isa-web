-- Durable correlation survives a lost/error booking response. Never retries a ride POST.
CREATE TABLE public.delivery_booking_attempts (
 id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES public.orders(id),
 vendor_id uuid NOT NULL REFERENCES public.profiles(id), request_payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.delivery_booking_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_booking_attempts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.delivery_booking_attempts TO service_role;
ALTER TABLE public.delivery_events ADD COLUMN booking_attempt_id uuid;
CREATE INDEX ON public.delivery_events(booking_attempt_id) WHERE delivery_id IS NULL;

CREATE FUNCTION public.recover_little_cab_trip(p_order_id uuid,p_vendor_id uuid,p_trip_id text,
 p_attempt_id uuid DEFAULT NULL,p_actor_id uuid DEFAULT NULL,p_note text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; f public.vendor_fulfillments; a public.delivery_booking_attempts;
 d public.deliveries; p public.vendor_pickup_locations;
BEGIN
 IF p_trip_id IS NULL OR p_trip_id !~ '^[A-Za-z0-9-]{10,150}$' THEN RAISE EXCEPTION 'Invalid trip ID'; END IF;
 IF p_actor_id IS NOT NULL THEN
  IF NOT COALESCE(public.is_admin_actor(p_actor_id),false) OR length(trim(COALESCE(p_note,''))) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Admin and reconciliation note required'; END IF;
 ELSIF p_attempt_id IS NULL THEN RAISE EXCEPTION 'Verified attempt or admin required'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=p_vendor_id FOR UPDATE;
 IF o.id IS NULL OR f.order_id IS NULL OR f.acceptance<>'accepted' OR o.payment_status NOT IN ('paid','completed')
 OR o.status IN ('cancelled','refunded') OR o.fulfillment_method='pickup'
 OR NOT EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id) THEN RAISE EXCEPTION 'Verified paid accepted delivery required'; END IF;
 IF p_actor_id IS NOT NULL AND f.booking_state IN ('queued','processing','submitted') THEN RAISE EXCEPTION 'Wait for the active booking attempt before manual reconciliation'; END IF;
 SELECT * INTO a FROM public.delivery_booking_attempts WHERE id=p_attempt_id AND order_id=o.id AND vendor_id=p_vendor_id;
 IF p_actor_id IS NULL AND (a.id IS NULL OR f.attempt_id IS DISTINCT FROM a.id) THEN RAISE EXCEPTION 'Stale or unrelated booking attempt'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=o.id AND vendor_id=p_vendor_id FOR UPDATE;
 IF d.id IS NOT NULL AND (d.courier_provider<>'little_cab' OR d.little_cab_trip_id IS DISTINCT FROM p_trip_id) THEN RAISE EXCEPTION 'A different trip is already linked; reconcile replacement separately'; END IF;
 IF EXISTS(SELECT 1 FROM public.deliveries WHERE little_cab_trip_id=p_trip_id AND (order_id<>o.id OR vendor_id<>p_vendor_id)) THEN RAISE EXCEPTION 'Trip belongs to another parcel'; END IF;
 IF d.id IS NULL THEN
  SELECT * INTO p FROM public.vendor_pickup_locations WHERE vendor_id=p_vendor_id AND is_active ORDER BY is_primary DESC LIMIT 1;
  INSERT INTO public.deliveries(order_id,vendor_id,customer_id,little_cab_trip_id,courier_provider,courier_reference,status,
   pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,request_payload)
  VALUES(o.id,p_vendor_id,o.user_id,p_trip_id,'little_cab',p_trip_id,'awaiting_dispatch',
   p.latitude,p.longitude,p.address,o.delivery_location_lat,o.delivery_location_lng,o.delivery_location_address,a.request_payload) RETURNING * INTO d;
  INSERT INTO public.delivery_status_history(delivery_id,to_status,source,notes)
  VALUES(d.id,'awaiting_dispatch','manual',COALESCE(p_note,'Recovered using booking attempt '||p_attempt_id::text));
 END IF;
 UPDATE public.vendor_fulfillments SET booking_state='booked',last_error=NULL,updated_at=now() WHERE order_id=o.id AND vendor_id=p_vendor_id;
 IF p_actor_id IS NOT NULL THEN
  INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details)
  VALUES(o.id,p_vendor_id,p_actor_id,'link_existing_little_cab_trip',jsonb_build_object('trip_id',p_trip_id,'note',p_note));
 END IF;
 RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.recover_little_cab_trip(uuid,uuid,text,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.recover_little_cab_trip(uuid,uuid,text,uuid,uuid,text) TO service_role;
CREATE FUNCTION public.pending_little_cab_recoveries() RETURNS SETOF public.delivery_events
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT e.* FROM public.delivery_events e JOIN public.delivery_booking_attempts a ON a.id=e.booking_attempt_id
 JOIN public.vendor_fulfillments f ON f.order_id=a.order_id AND f.vendor_id=a.vendor_id AND f.attempt_id=a.id
 LEFT JOIN public.deliveries d ON d.order_id=a.order_id AND d.vendor_id=a.vendor_id
 WHERE e.delivery_id IS NULL AND (d.id IS NULL OR d.little_cab_trip_id=e.trip_id)
 ORDER BY e.received_at DESC LIMIT 20;
$$;
REVOKE ALL ON FUNCTION public.pending_little_cab_recoveries() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pending_little_cab_recoveries() TO service_role;
NOTIFY pgrst,'reload schema';
