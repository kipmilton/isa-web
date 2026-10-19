CREATE TABLE public.delivery_handover (
 delivery_id uuid PRIMARY KEY REFERENCES public.deliveries(id) ON DELETE CASCADE,
 start_code text CHECK(start_code ~ '^[0-9]{4}$'), end_code text CHECK(end_code ~ '^[0-9]{4}$'),
 codes_at timestamptz, customer_confirmed_at timestamptz, provider_completed_at timestamptz,
 last_refresh_at timestamptz, rating integer CHECK(rating BETWEEN 1 AND 5), review text CHECK(length(review)<=1000)
);
ALTER TABLE public.delivery_handover ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_handover FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.delivery_handover TO service_role;
CREATE TABLE public.delivery_rider_email_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('vendor_assigned','customer_on_way')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','sent','failed','unknown','skipped')),
 attempts integer NOT NULL DEFAULT 0,last_error text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(delivery_id,kind)
);
ALTER TABLE public.delivery_rider_email_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_rider_email_jobs FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.delivery_rider_email_jobs TO service_role;
GRANT SELECT ON public.delivery_rider_email_jobs TO authenticated;
CREATE POLICY rider_mail_admin ON public.delivery_rider_email_jobs FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));

-- Raw courier payloads contain both codes and private customer contacts.
DROP POLICY IF EXISTS deliveries_read ON public.deliveries;
CREATE POLICY deliveries_read ON public.deliveries FOR SELECT TO authenticated
 USING(customer_id=auth.uid() OR public.is_admin_actor(auth.uid()));
-- A customer must not read an end code from the raw response before confirmation.
REVOKE SELECT ON public.deliveries FROM PUBLIC,anon,authenticated;
DO $$ DECLARE cols text; BEGIN
 SELECT string_agg(quote_ident(column_name),',') INTO cols FROM information_schema.columns
 WHERE table_schema='public' AND table_name='deliveries' AND column_name NOT IN ('request_payload','latest_response');
 EXECUTE 'GRANT SELECT ('||cols||') ON public.deliveries TO authenticated';
END $$;

CREATE FUNCTION public.hide_delivery_otp_payload() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN NEW.latest_response=NEW.latest_response #- '{metrics,otp}';RETURN NEW;END $$;
CREATE TRIGGER hide_delivery_otp_payload BEFORE INSERT OR UPDATE ON public.deliveries
 FOR EACH ROW EXECUTE FUNCTION public.hide_delivery_otp_payload();
UPDATE public.deliveries SET latest_response=latest_response #- '{metrics,otp}' WHERE latest_response#>'{metrics,otp}' IS NOT NULL;

-- Recover codes already received, without queuing emails for historical trips.
INSERT INTO public.delivery_handover(delivery_id,start_code,end_code,codes_at,provider_completed_at)
SELECT d.id,s.code,e.code,greatest(s.received_at,e.received_at),CASE WHEN d.status='delivered' THEN d.completed_at END
FROM public.deliveries d
LEFT JOIN LATERAL(SELECT payload#>>'{metrics,otp,startTrip}' code,received_at FROM public.delivery_events
 WHERE trip_id=d.little_cab_trip_id AND payload#>>'{metrics,otp,startTrip}' ~ '^[0-9]{4}$' ORDER BY received_at DESC LIMIT 1)s ON true
LEFT JOIN LATERAL(SELECT payload#>>'{metrics,otp,endTrip}' code,received_at FROM public.delivery_events
 WHERE trip_id=d.little_cab_trip_id AND payload#>>'{metrics,otp,endTrip}' ~ '^[0-9]{4}$' ORDER BY received_at DESC LIMIT 1)e ON true;

ALTER FUNCTION public.apply_delivery_status(uuid,text,jsonb,text,text) RENAME TO apply_delivery_status_before_handover;
REVOKE ALL ON FUNCTION public.apply_delivery_status_before_handover(uuid,text,jsonb,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.apply_delivery_status(p_delivery_id uuid,p_status text,p_payload jsonb,p_source text,p_tracking_url text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.deliveries; observed timestamptz; start_value text; end_value text;
BEGIN
 SELECT * INTO d FROM public.deliveries WHERE id=p_delivery_id;
 IF d.id IS NULL THEN RAISE EXCEPTION 'Delivery missing'; END IF;
 -- Lock the order first, matching the existing status writer and customer confirmation.
 PERFORM 1 FROM public.orders WHERE id=d.order_id FOR UPDATE;
 SELECT COALESCE(max(received_at),now()) INTO observed FROM public.delivery_events WHERE trip_id=d.little_cab_trip_id AND payload=p_payload;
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
 IF d.status IN ('driver_assigned','driver_en_route','driver_arrived','picked_up','in_transit') AND NULLIF(d.driver_name,'') IS NOT NULL
 AND EXISTS(SELECT 1 FROM public.delivery_handover WHERE delivery_id=d.id AND start_code IS NOT NULL) THEN
  INSERT INTO public.delivery_rider_email_jobs(delivery_id,kind) VALUES(d.id,'vendor_assigned') ON CONFLICT DO NOTHING;
 END IF;
 IF d.status IN ('picked_up','in_transit') AND NULLIF(d.driver_name,'') IS NOT NULL THEN
  INSERT INTO public.delivery_rider_email_jobs(delivery_id,kind) VALUES(d.id,'customer_on_way') ON CONFLICT DO NOTHING;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.apply_delivery_status(uuid,text,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_delivery_status(uuid,text,jsonb,text,text) TO service_role;

CREATE FUNCTION public.vendor_delivery_progress(p_order_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('order_id',f.order_id,'order_number',o.order_number,'booking_state',f.booking_state,
 'status',COALESCE(d.status,f.parcel_status),'delivery_id',d.id,'driver_name',d.driver_name,'driver_phone',d.driver_phone,'vehicle_reg',d.vehicle_reg,
 'start_code',CASE WHEN d.status NOT IN ('delivered','cancelled','delivery_failed') THEN h.start_code END) ORDER BY o.created_at DESC),'[]'::jsonb)
 FROM public.vendor_fulfillments f JOIN public.orders o ON o.id=f.order_id LEFT JOIN public.deliveries d ON d.order_id=f.order_id AND d.vendor_id=f.vendor_id
 LEFT JOIN public.delivery_handover h ON h.delivery_id=d.id
 WHERE f.vendor_id=auth.uid() AND f.acceptance='accepted' AND o.payment_status IN ('paid','completed') AND (p_order_id IS NULL OR o.id=p_order_id)
 AND COALESCE(d.status,f.parcel_status) NOT IN ('delivered','cancelled','delivery_failed');
$$;
REVOKE ALL ON FUNCTION public.vendor_delivery_progress(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_delivery_progress(uuid) TO authenticated;

CREATE FUNCTION public.customer_delivery_handover(p_order_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('delivery_id',d.id,'status',d.status,'confirmed',h.customer_confirmed_at IS NOT NULL,
 'can_confirm',d.status IN ('picked_up','in_transit','delivered') AND h.end_code IS NOT NULL,'rating',h.rating,'review',h.review)),'[]'::jsonb)
 FROM public.deliveries d JOIN public.orders o ON o.id=d.order_id LEFT JOIN public.delivery_handover h ON h.delivery_id=d.id
 WHERE o.id=p_order_id AND o.user_id=auth.uid() AND d.customer_id=auth.uid() AND o.payment_status IN ('paid','completed') AND o.status NOT IN ('cancelled','refunded');
$$;
REVOKE ALL ON FUNCTION public.customer_delivery_handover(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.customer_delivery_handover(uuid) TO authenticated;

-- Only the authenticated Edge Function can call this writer; customer identity is
-- checked by JWT before being passed here. No browser can bypass the checkbox.
CREATE FUNCTION public.customer_confirm_delivery(p_delivery_id uuid,p_customer_id uuid,p_confirm boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.deliveries; h public.delivery_handover; o public.orders;
BEGIN
 SELECT * INTO d FROM public.deliveries WHERE id=p_delivery_id AND customer_id=p_customer_id;
 IF d.id IS NULL OR p_confirm IS NOT TRUE THEN RAISE EXCEPTION 'Confirm receipt of your correct, undamaged order'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=d.order_id AND user_id=p_customer_id FOR UPDATE;
 IF o.id IS NULL OR o.payment_status NOT IN ('paid','completed') OR o.status IN ('cancelled','refunded') THEN RAISE EXCEPTION 'Order cannot be confirmed'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE id=p_delivery_id FOR UPDATE;
 SELECT * INTO h FROM public.delivery_handover WHERE delivery_id=d.id FOR UPDATE;
 IF d.status NOT IN ('picked_up','in_transit','delivered') OR h.end_code IS NULL THEN RAISE EXCEPTION 'Rider code is not ready yet'; END IF;
 UPDATE public.delivery_handover SET customer_confirmed_at=COALESCE(customer_confirmed_at,now()) WHERE delivery_id=d.id RETURNING * INTO h;
 PERFORM public.apply_delivery_status_before_handover(d.id,'delivered','{}'::jsonb,'sync',NULL);
 RETURN jsonb_build_object('code',h.end_code,'updated_at',h.codes_at,'confirmed',true);
END $$;
REVOKE ALL ON FUNCTION public.customer_confirm_delivery(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.customer_confirm_delivery(uuid,uuid,boolean) TO service_role;

CREATE FUNCTION public.delivery_code_sync_candidates() RETURNS SETOF public.deliveries
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT d.* FROM public.deliveries d LEFT JOIN public.delivery_handover h ON h.delivery_id=d.id WHERE d.little_cab_trip_id IS NOT NULL
 AND (d.status NOT IN ('delivered','cancelled','delivery_failed') OR (h.customer_confirmed_at>now()-interval '24 hours' AND h.provider_completed_at IS NULL))
 ORDER BY d.last_sync_at ASC NULLS FIRST LIMIT 10;
$$;
REVOKE ALL ON FUNCTION public.delivery_code_sync_candidates() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_code_sync_candidates() TO service_role;

CREATE FUNCTION public.claim_delivery_rider_email() RETURNS SETOF public.delivery_rider_email_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.delivery_rider_email_jobs SET status='unknown',last_error='Interrupted send. Check email logs before retrying.',updated_at=now() WHERE status='processing' AND updated_at<now()-interval '10 minutes';
 RETURN QUERY UPDATE public.delivery_rider_email_jobs SET status='processing',attempts=attempts+1,updated_at=now()
 WHERE id=(SELECT id FROM public.delivery_rider_email_jobs WHERE status='pending' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_delivery_rider_email() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_delivery_rider_email() TO service_role;

CREATE FUNCTION public.admin_retry_delivery_booking(p_order_id uuid,p_vendor_id uuid,p_note text,p_reconciled boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.vendor_fulfillments; a jsonb;
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin required'; END IF;
 a=public.vendor_acceptance_availability();IF NOT (a->>'canAccept')::boolean THEN RAISE EXCEPTION '%',a->>'reason';END IF;
 PERFORM 1 FROM public.orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=p_vendor_id FOR UPDATE;
 IF f.order_id IS NULL OR f.acceptance<>'accepted' OR f.booking_state NOT IN ('blocked','needs_review') OR length(trim(COALESCE(p_note,'')))<1
 OR EXISTS(SELECT 1 FROM public.deliveries WHERE order_id=p_order_id AND vendor_id=p_vendor_id)
 OR NOT EXISTS(SELECT 1 FROM public.orders o JOIN public.delivery_payment_confirmations c ON c.order_id=o.id WHERE o.id=p_order_id AND o.payment_status IN ('paid','completed') AND o.status NOT IN ('delivered','cancelled','refunded'))
 OR EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=p_order_id AND vendor_id=p_vendor_id AND courier_provider='dhl') THEN RAISE EXCEPTION 'Parcel is not eligible for an automatic retry'; END IF;
 IF f.booking_state='needs_review' AND NOT p_reconciled THEN RAISE EXCEPTION 'Reconcile the previous request with Little Cab first';END IF;
 UPDATE public.vendor_fulfillments SET booking_state='queued',attempts=0,attempt_id=gen_random_uuid(),last_error=NULL,next_attempt_at=now(),updated_at=now() WHERE order_id=p_order_id AND vendor_id=p_vendor_id;
 INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details) VALUES(p_order_id,p_vendor_id,auth.uid(),'retry_booking',jsonb_build_object('note',trim(p_note),'reconciled',p_reconciled));
END $$;
REVOKE ALL ON FUNCTION public.admin_retry_delivery_booking(uuid,uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_retry_delivery_booking(uuid,uuid,text,boolean) TO authenticated;

CREATE FUNCTION public.admin_delivery_record_codes(p_order_id uuid,p_vendor_id uuid,p_provider text,p_reference text,p_tracking_url text,p_status text,p_note text,p_reconciled boolean DEFAULT false,
 p_start_code text DEFAULT NULL,p_end_code text DEFAULT NULL,p_driver_name text DEFAULT NULL,p_driver_phone text DEFAULT NULL,p_vehicle_reg text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.deliveries; replacement boolean;
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin required';END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=p_order_id AND vendor_id=p_vendor_id;
 replacement=d.id IS NOT NULL AND COALESCE(d.courier_reference,d.little_cab_trip_id) IS DISTINCT FROM trim(p_reference);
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
REVOKE ALL ON FUNCTION public.admin_delivery_record_codes(uuid,uuid,text,text,text,text,text,boolean,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_delivery_record_codes(uuid,uuid,text,text,text,text,text,boolean,text,text,text,text,text) TO authenticated;

CREATE FUNCTION public.admin_rider_handover(p_delivery_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin required';END IF;
 RETURN (SELECT jsonb_build_object('start_code',h.start_code,'rating',h.rating,'review',h.review,
 'emails',(SELECT COALESCE(jsonb_agg(to_jsonb(j)),'[]'::jsonb) FROM public.delivery_rider_email_jobs j WHERE j.delivery_id=p_delivery_id)) FROM public.delivery_handover h WHERE h.delivery_id=p_delivery_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_rider_handover(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_rider_handover(uuid) TO authenticated;
CREATE FUNCTION public.admin_retry_rider_email(p_job_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin required';END IF;
 UPDATE public.delivery_rider_email_jobs SET status='pending',last_error=NULL,updated_at=now() WHERE id=p_job_id AND status IN ('failed','unknown');
END $$;
REVOKE ALL ON FUNCTION public.admin_retry_rider_email(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_retry_rider_email(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.invoke_website_order_worker() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE project_url text; secret text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.order_notification_jobs WHERE (status='pending' AND next_attempt_at<=now()) OR (status='processing' AND updated_at<now()-interval '15 minutes'))
 AND NOT EXISTS(SELECT 1 FROM public.delivery_rider_email_jobs WHERE status='pending' OR (status='processing' AND updated_at<now()-interval '10 minutes')) THEN RETURN;END IF;
 SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;
 SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
 IF project_url IS NULL OR secret IS NULL THEN RAISE EXCEPTION 'Notification worker configuration missing';END IF;
 PERFORM net.http_post(url:=rtrim(project_url,'/')||'/functions/v1/website-order-worker',headers:=jsonb_build_object('Content-Type','application/json','x-sync-secret',secret),body:='{}'::jsonb,timeout_milliseconds:=140000);
END $$;
REVOKE ALL ON FUNCTION public.invoke_website_order_worker() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.kick_rider_email_worker() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 BEGIN PERFORM public.invoke_website_order_worker();EXCEPTION WHEN OTHERS THEN NULL;END;
 RETURN NEW;
END $$;
CREATE TRIGGER kick_rider_email_worker AFTER INSERT ON public.delivery_rider_email_jobs
 FOR EACH ROW EXECUTE FUNCTION public.kick_rider_email_worker();
NOTIFY pgrst,'reload schema';
