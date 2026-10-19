-- Expose missing rider contacts as actionable email failures rather than hiding an assigned pickup code.
-- Preserve event timestamps when normalizing driver/car field aliases.
CREATE OR REPLACE FUNCTION public.apply_delivery_status(p_delivery_id uuid,p_status text,p_payload jsonb,p_source text,p_tracking_url text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.deliveries; observed timestamptz; start_value text; end_value text;
BEGIN
 SELECT * INTO d FROM public.deliveries WHERE id=p_delivery_id;
 IF d.id IS NULL THEN RAISE EXCEPTION 'Delivery missing'; END IF;
 -- Lock the order first, matching the existing status writer and customer confirmation.
 PERFORM 1 FROM public.orders WHERE id=d.order_id FOR UPDATE;
 SELECT COALESCE(max(received_at),now()) INTO observed FROM public.delivery_events WHERE trip_id=d.little_cab_trip_id AND (payload-ARRAY['driver','Driver','car','Car'])=(p_payload-ARRAY['driver','Driver','car','Car']);
 start_value=p_payload#>>'{metrics,otp,startTrip}';end_value=p_payload#>>'{metrics,otp,endTrip}';
 INSERT INTO public.delivery_handover(delivery_id) VALUES(d.id) ON CONFLICT DO NOTHING;
 UPDATE public.delivery_handover SET
 start_code=CASE WHEN start_value ~ '^[0-9]{4}$' THEN start_value ELSE start_code END,
 end_code=CASE WHEN end_value ~ '^[0-9]{4}$' THEN end_value ELSE end_code END,
 codes_at=CASE WHEN start_value ~ '^[0-9]{4}$' OR end_value ~ '^[0-9]{4}$' THEN observed ELSE codes_at END,
 provider_completed_at=CASE WHEN p_status='delivered' AND p_payload<>'{}'::jsonb THEN COALESCE(provider_completed_at,now()) ELSE provider_completed_at END
 WHERE delivery_id=d.id AND (codes_at IS NULL OR observed>=codes_at);
 IF p_status='delivered' AND p_payload<>'{}'::jsonb THEN
  UPDATE public.delivery_handover SET provider_completed_at=COALESCE(provider_completed_at,now()) WHERE delivery_id=d.id;
 END IF;
 PERFORM public.apply_delivery_status_before_handover(p_delivery_id,p_status,p_payload,p_source,p_tracking_url);
 UPDATE public.deliveries SET latest_response=latest_response #- '{metrics,otp}' WHERE id=p_delivery_id;
 SELECT * INTO d FROM public.deliveries WHERE id=p_delivery_id;
 IF d.status IN ('driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit')
 AND EXISTS(SELECT 1 FROM public.delivery_handover WHERE delivery_id=d.id AND start_code IS NOT NULL) THEN
  INSERT INTO public.delivery_rider_email_jobs(delivery_id,kind) VALUES(d.id,'vendor_assigned') ON CONFLICT DO NOTHING;
 END IF;
 IF d.status IN ('picked_up','in_transit') THEN
  INSERT INTO public.delivery_rider_email_jobs(delivery_id,kind) VALUES(d.id,'customer_on_way') ON CONFLICT DO NOTHING;
 END IF;
END $$;
NOTIFY pgrst,'reload schema';
