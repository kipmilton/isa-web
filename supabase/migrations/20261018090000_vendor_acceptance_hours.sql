-- Keep the test pause until an operator explicitly enables acceptance on Monday.
INSERT INTO public.app_settings(key,value) VALUES('vendor_order_acceptance_paused','true')
ON CONFLICT(key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.vendor_acceptance_availability(p_at timestamptz DEFAULT now())
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE paused boolean; local_time time := (p_at AT TIME ZONE 'Africa/Nairobi')::time;
BEGIN
 SELECT COALESCE((SELECT value <> 'false' FROM app_settings WHERE key='vendor_order_acceptance_paused'),true) INTO paused;
 IF paused THEN RETURN jsonb_build_object('canAccept',false,'reason','Order acceptance is temporarily paused until testing resumes on Monday.','paused',true); END IF;
 IF local_time < time '08:00' OR local_time >= time '22:00' THEN
  RETURN jsonb_build_object('canAccept',false,'reason','Orders can be accepted from 8am to 10pm (Nairobi time).','paused',false);
 END IF;
 RETURN jsonb_build_object('canAccept',true,'reason','Orders can be accepted from 8am to 10pm (Nairobi time).','paused',false);
END $$;
REVOKE ALL ON FUNCTION public.vendor_acceptance_availability(timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_acceptance_availability(timestamptz) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.vendor_order_action(p_order_id uuid,p_action text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f vendor_fulfillments; o orders; booking_issue text;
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
 IF p_action='accept' AND NOT (public.vendor_acceptance_availability()->>'canAccept')::boolean THEN
   RAISE EXCEPTION '%', public.vendor_acceptance_availability()->>'reason';
 END IF;
 IF p_action='accept' AND COALESCE(o.fulfillment_method,'delivery')<>'pickup' THEN
   IF NOT EXISTS(SELECT 1 FROM vendor_pickup_locations WHERE vendor_id=auth.uid() AND is_active AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180) THEN booking_issue := 'Vendor pickup location missing or invalid. Admin must arrange delivery.'; END IF;
   IF o.delivery_location_lat IS NULL OR o.delivery_location_lng IS NULL THEN booking_issue := 'Customer delivery coordinates missing. Admin must arrange delivery.'; END IF;
 END IF;
 UPDATE vendor_fulfillments SET acceptance=CASE WHEN p_action='accept' THEN 'accepted' ELSE 'rejected' END,
  accepted_at=CASE WHEN p_action='accept' THEN now() END,
  booking_state=CASE WHEN p_action='reject' THEN 'rejected' WHEN o.fulfillment_method='pickup' THEN 'pickup' WHEN booking_issue IS NOT NULL THEN 'blocked' ELSE 'queued' END,
  last_error=booking_issue,
  parcel_status=CASE WHEN p_action='reject' THEN 'vendor_rejected' ELSE 'preparing' END,updated_at=now()
 WHERE order_id=f.order_id AND vendor_id=f.vendor_id RETURNING * INTO f;
 RETURN jsonb_build_object('ok',true,'bookingState',f.booking_state);
END $$;
REVOKE ALL ON FUNCTION public.vendor_order_action(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_order_action(uuid,text) TO authenticated;



