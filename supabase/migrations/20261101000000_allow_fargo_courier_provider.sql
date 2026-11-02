-- Migration: Allow 'fargo' courier provider in admin_delivery_record

CREATE OR REPLACE FUNCTION public.admin_delivery_record(
  p_order_id uuid,
  p_vendor_id uuid,
  p_provider text,
  p_reference text,
  p_tracking_url text,
  p_status text,
  p_note text,
  p_reconciled boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  o public.orders;
  f public.vendor_fulfillments;
  d public.deliveries;
  p public.vendor_pickup_locations;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  -- Allow 'fargo' alongside 'little_cab', 'dhl', 'other'
  IF COALESCE(p_provider,'') NOT IN ('little_cab','dhl','fargo','other') OR COALESCE(p_status,'') NOT IN ('driver_assigned','picked_up','in_transit','delivered','cancelled','delivery_failed') THEN
    RAISE EXCEPTION 'Invalid courier or status';
  END IF;

  IF length(trim(COALESCE(p_reference,''))) NOT BETWEEN 1 AND 150 OR length(trim(COALESCE(p_note,''))) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Courier reference and audit note required';
  END IF;

  IF COALESCE(p_tracking_url,'')<>'' AND (length(p_tracking_url)>2000 OR p_tracking_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+(:[0-9]+)?(/[^[:space:]]*)?$' OR p_tracking_url ~ '@') THEN
    RAISE EXCEPTION 'Use a valid HTTPS tracking URL without credentials';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
  SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=p_vendor_id FOR UPDATE;

  IF o.id IS NULL OR f.order_id IS NULL OR f.acceptance<>'accepted' OR o.payment_status NOT IN ('paid','completed') OR o.status IN ('cancelled','refunded') OR o.fulfillment_method='pickup'
  OR NOT EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id) THEN
    RAISE EXCEPTION 'Verified payment and accepted delivery order required';
  END IF;

  IF f.booking_state IN ('processing','submitted') THEN
    RAISE EXCEPTION 'Booking is in progress; wait for reconciliation';
  END IF;

  IF f.booking_state='needs_review' AND NOT COALESCE(p_reconciled,false) THEN
    RAISE EXCEPTION 'Confirm the previous courier attempt has been reconciled before recording a booking';
  END IF;

  IF p_provider='little_cab' AND EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=o.id AND vendor_id=p_vendor_id AND (courier_provider='dhl' OR courier_provider='fargo' OR fee_kes>2000)) THEN
    RAISE EXCEPTION 'Above KSh 2,000 or countrywide route: arrange a countrywide courier instead of Little Cab';
  END IF;

  SELECT * INTO d FROM public.deliveries WHERE order_id=o.id AND vendor_id=p_vendor_id FOR UPDATE;

  IF d.id IS NOT NULL AND d.status IN ('cancelled','delivery_failed') AND
  (d.courier_provider<>p_provider OR COALESCE(d.courier_reference,d.little_cab_trip_id) IS DISTINCT FROM trim(p_reference)) THEN
    IF NOT COALESCE(p_reconciled,false) THEN
      RAISE EXCEPTION 'Reconcile the failed booking before recording a replacement';
    END IF;
    INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details)
    VALUES(o.id,p_vendor_id,auth.uid(),'replace_failed_booking',jsonb_build_object('previous_delivery',to_jsonb(d)-ARRAY['request_payload','latest_response'],'note',trim(p_note)));
    UPDATE public.deliveries SET courier_provider=p_provider,courier_reference=trim(p_reference),little_cab_trip_id=NULL,
      status='awaiting_dispatch',tracking_url=NULL,driver_name=NULL,driver_phone=NULL,driver_picture=NULL,driver_rating=NULL,vehicle_reg=NULL,
      request_payload=NULL,latest_response=NULL,completed_at=NULL,dispatched_at=now(),updated_at=now()
    WHERE id=d.id RETURNING * INTO d;
  END IF;

  IF d.id IS NULL THEN
    SELECT * INTO p FROM public.vendor_pickup_locations WHERE vendor_id=p_vendor_id AND is_active ORDER BY is_primary DESC,created_at DESC LIMIT 1;
    INSERT INTO public.deliveries(order_id,vendor_id,customer_id,status,courier_provider,courier_reference,tracking_url,
      pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,fee_kes,dispatched_at)
    VALUES(o.id,p_vendor_id,o.user_id,p_status,p_provider,trim(p_reference),NULLIF(trim(p_tracking_url),''),
      p.latitude,p.longitude,COALESCE(p.address,'Vendor Pickup'),o.delivery_location_lat,o.delivery_location_lng,o.delivery_location_address,0,now())
    RETURNING * INTO d;
  ELSE
    UPDATE public.deliveries SET
      courier_provider=p_provider,
      courier_reference=trim(p_reference),
      tracking_url=COALESCE(NULLIF(trim(p_tracking_url),''),tracking_url),
      updated_at=now()
    WHERE id=d.id RETURNING * INTO d;
  END IF;

  UPDATE public.vendor_fulfillments SET booking_state='manual',parcel_status=p_status,updated_at=now()
  WHERE order_id=o.id AND vendor_id=p_vendor_id;

  INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details)
  VALUES(o.id,p_vendor_id,auth.uid(),'record_manual_delivery',jsonb_build_object(
    'provider',p_provider,'reference',trim(p_reference),'status',p_status,'tracking_url',NULLIF(trim(p_tracking_url),''),'note',trim(p_note)
  ));
END $$;

NOTIFY pgrst, 'reload schema';
