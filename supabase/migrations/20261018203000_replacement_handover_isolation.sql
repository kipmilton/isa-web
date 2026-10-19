-- Never carry a previous trip's codes or receipt confirmation into a replacement courier booking.
CREATE OR REPLACE FUNCTION public.admin_delivery_record_codes(p_order_id uuid,p_vendor_id uuid,p_provider text,p_reference text,p_tracking_url text,p_status text,p_note text,p_reconciled boolean DEFAULT false,
 p_start_code text DEFAULT NULL,p_end_code text DEFAULT NULL,p_driver_name text DEFAULT NULL,p_driver_phone text DEFAULT NULL,p_vehicle_reg text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.deliveries; replacement boolean;
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin required';END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=p_order_id AND vendor_id=p_vendor_id;
 replacement=d.id IS NOT NULL AND (d.courier_provider<>p_provider OR COALESCE(d.courier_reference,d.little_cab_trip_id) IS DISTINCT FROM trim(p_reference));
 IF NULLIF(trim(p_start_code),'') IS NOT NULL AND p_start_code !~ '^[0-9]{4}$' OR NULLIF(trim(p_end_code),'') IS NOT NULL AND p_end_code !~ '^[0-9]{4}$' THEN RAISE EXCEPTION 'Codes must have four digits';END IF;
 IF p_provider='little_cab' AND p_status IN ('driver_assigned','picked_up','in_transit') AND (replacement OR NOT EXISTS(SELECT 1 FROM public.deliveries existing JOIN public.delivery_handover h ON h.delivery_id=existing.id WHERE existing.order_id=p_order_id AND existing.vendor_id=p_vendor_id AND h.start_code IS NOT NULL))
 AND NULLIF(trim(p_start_code),'') IS NULL THEN RAISE EXCEPTION 'Enter the pickup code supplied by Little Cab';END IF;
 IF p_provider='little_cab' AND p_status IN ('driver_assigned','picked_up','in_transit') AND
 (COALESCE(NULLIF(trim(p_driver_name),''),CASE WHEN NOT replacement THEN d.driver_name END) IS NULL OR COALESCE(NULLIF(trim(p_driver_phone),''),CASE WHEN NOT replacement THEN d.driver_phone END) IS NULL) THEN RAISE EXCEPTION 'Rider name and phone are required';END IF;
 PERFORM public.admin_delivery_record(p_order_id,p_vendor_id,p_provider,p_reference,p_tracking_url,p_status,p_note,p_reconciled);
 SELECT * INTO d FROM public.deliveries WHERE order_id=p_order_id AND vendor_id=p_vendor_id;
 IF replacement THEN
  DELETE FROM public.delivery_handover WHERE delivery_id=d.id;
  DELETE FROM public.delivery_rider_email_jobs WHERE delivery_id=d.id;
 END IF;
 UPDATE public.deliveries SET driver_name=COALESCE(NULLIF(trim(p_driver_name),''),driver_name),driver_phone=COALESCE(NULLIF(trim(p_driver_phone),''),driver_phone),vehicle_reg=COALESCE(NULLIF(trim(p_vehicle_reg),''),vehicle_reg),
 little_cab_trip_id=CASE WHEN p_provider='little_cab' THEN trim(p_reference) ELSE little_cab_trip_id END WHERE id=d.id;
 INSERT INTO public.delivery_handover(delivery_id,start_code,end_code,codes_at) VALUES(d.id,NULLIF(trim(p_start_code),''),NULLIF(trim(p_end_code),''),now())
 ON CONFLICT(delivery_id) DO UPDATE SET start_code=COALESCE(EXCLUDED.start_code,delivery_handover.start_code),end_code=COALESCE(EXCLUDED.end_code,delivery_handover.end_code),codes_at=now();
 PERFORM public.apply_delivery_status(d.id,p_status,'{}'::jsonb,'sync',NULL);
END $$;
NOTIFY pgrst,'reload schema';
