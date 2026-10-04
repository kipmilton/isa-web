-- Admin-only operations; customer tracking continues through private deliveries.
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS courier_provider text NOT NULL DEFAULT 'little_cab';
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS courier_reference text;
CREATE TABLE public.delivery_admin_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id),
 vendor_id uuid NOT NULL REFERENCES public.profiles(id), actor_id uuid NOT NULL REFERENCES public.profiles(id),
 action text NOT NULL, details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.delivery_admin_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_admin_audit FROM anon,authenticated;
GRANT SELECT ON public.delivery_admin_audit TO authenticated;
GRANT ALL ON public.delivery_admin_audit TO service_role;
CREATE POLICY delivery_audit_admin ON public.delivery_admin_audit FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));

CREATE FUNCTION public.admin_delivery_list(p_search text DEFAULT '',p_offset integer DEFAULT 0) RETURNS jsonb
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
 'pickup',to_jsonb(p),'fulfillment',to_jsonb(f),'delivery',to_jsonb(d)-ARRAY['request_payload','latest_response'],
 'estimate',jsonb_build_object('fee',e.fee_kes,'created_at',e.created_at),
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
 ORDER BY o.created_at DESC,o.id,i.vendor_id LIMIT 50 OFFSET greatest(0,COALESCE(p_offset,0))
 ) q;
 RETURN result;
END $$;

CREATE FUNCTION public.admin_delivery_record(p_order_id uuid,p_vendor_id uuid,p_provider text,p_reference text,p_tracking_url text,p_status text,p_note text,p_reconciled boolean DEFAULT false) RETURNS void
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
 IF p_provider='little_cab' AND (SELECT fee_kes FROM public.delivery_estimates WHERE order_id=o.id AND vendor_id=p_vendor_id ORDER BY created_at DESC LIMIT 1)>2000 THEN RAISE EXCEPTION 'Above KSh 2,000: arrange a countrywide courier instead of Little Cab'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=o.id AND vendor_id=p_vendor_id FOR UPDATE;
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
REVOKE ALL ON FUNCTION public.admin_delivery_list(text,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_delivery_record(uuid,uuid,text,text,text,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_delivery_list(text,integer),public.admin_delivery_record(uuid,uuid,text,text,text,text,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
