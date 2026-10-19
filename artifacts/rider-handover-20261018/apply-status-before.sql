CREATE OR REPLACE FUNCTION public.apply_delivery_status(p_delivery_id uuid, p_status text, p_payload jsonb, p_source text, p_tracking_url text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
END $function$
