-- Authoritative courier destination metadata; historical quotes and prices stay unchanged.
ALTER TABLE public.delivery_estimates ADD COLUMN shipping_zone text NOT NULL DEFAULT 'nairobi'
 CHECK(shipping_zone IN ('nairobi','rest_of_kenya','international'));
ALTER TABLE public.delivery_estimates ADD COLUMN shipping_destination jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.orders ADD COLUMN delivery_zone text;
ALTER TABLE public.orders ADD COLUMN delivery_destination jsonb;

ALTER FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) RENAME TO link_order_delivery_estimates_before_dhl;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates_before_dhl(uuid,uuid[]) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.link_order_delivery_estimates(p_order_id uuid,p_estimate_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE destination jsonb; zone text;
BEGIN
 PERFORM public.link_order_delivery_estimates_before_dhl(p_order_id,p_estimate_ids);
 IF EXISTS(SELECT 1 FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) AND (shipping_zone='international' OR dropoff_lat < -5 OR dropoff_lat > 5 OR dropoff_lng < 33 OR dropoff_lng > 43)) THEN
  RAISE EXCEPTION 'International shipping needs an approved quote before checkout';
 END IF;
 IF (SELECT count(DISTINCT shipping_destination) FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) AND shipping_destination<>'{}'::jsonb)>1 THEN
  RAISE EXCEPTION 'All parcels must use the same delivery address';
 END IF;
 SELECT shipping_destination,shipping_zone INTO destination,zone FROM public.delivery_estimates
 WHERE id=ANY(p_estimate_ids) ORDER BY shipping_destination='{}'::jsonb,id LIMIT 1;
 IF zone='rest_of_kenya' AND EXISTS(SELECT 1 FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) AND (shipping_zone<>'rest_of_kenya' OR courier_provider<>'dhl')) THEN
  RAISE EXCEPTION 'Domestic courier routing mismatch';
 END IF;
 UPDATE public.orders SET delivery_zone=zone,delivery_destination=destination WHERE id=p_order_id;
END $$;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) TO authenticated;

-- Quote requests enter the existing support inbox, where admins can reply to the customer.
-- This creates no payable order and does not invent a DHL international rate.
CREATE FUNCTION public.request_international_delivery_quote(p_request_id uuid,p_destination jsonb,p_items jsonb,p_recipient_name text,p_phone text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); saved public.support_tickets; items jsonb; destination jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to request a shipping quote'; END IF;
 IF p_request_id IS NULL THEN RAISE EXCEPTION 'Request reference required'; END IF;
 -- Serialize retries from the same caller; retries reuse their request ID.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
 SELECT * INTO saved FROM public.support_tickets WHERE id=p_request_id;
 IF saved.id IS NOT NULL THEN
  IF saved.user_id=actor AND saved.title='International shipping quote' THEN RETURN saved.id; END IF;
  RAISE EXCEPTION 'Request reference already used';
 END IF;
 IF (SELECT count(*) FROM public.support_tickets WHERE user_id=actor AND title='International shipping quote' AND created_at>now()-interval '15 minutes')>=5 THEN RAISE EXCEPTION 'Please wait before requesting another quote'; END IF;
 IF COALESCE(p_destination->>'countryCode','') NOT IN ('US','GB','CA','AE','ZA','DE','FR','AU','CN','IN','RW','UG','TZ','NG','GH','QA','SA','NL','SE','CH')
 OR length(trim(COALESCE(p_destination->>'city',''))) NOT BETWEEN 1 AND 120
 OR length(trim(COALESCE(p_destination->>'street',''))) NOT BETWEEN 3 AND 300
 OR length(COALESCE(p_destination->>'state',''))>120 OR length(COALESCE(p_destination->>'postalCode',''))>30
 OR length(trim(COALESCE(p_recipient_name,''))) NOT BETWEEN 1 AND 120
 OR regexp_replace(COALESCE(p_phone,''),'[^0-9]','','g') !~ '^[1-9][0-9]{6,14}$'
 OR length(trim(COALESCE(p_phone,''))) NOT BETWEEN 7 AND 30 OR p_phone !~ '^\+?[0-9 ()-]+$'
 THEN RAISE EXCEPTION 'Enter a valid destination, recipient name and phone with country code'; END IF;
 IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Cart items required'; END IF;
 IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) i
  WHERE COALESCE(i->>'product_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  OR COALESCE(i->>'quantity','') !~ '^[1-9][0-9]?$') THEN RAISE EXCEPTION 'Valid cart items and quantities required'; END IF;
 IF (SELECT count(DISTINCT i->>'product_id') FROM jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Duplicate cart items'; END IF;
 SELECT jsonb_agg(jsonb_build_object('product_id',p.id,'product',p.name,'quantity',(i->>'quantity')::integer,'vendor_id',p.vendor_id) ORDER BY p.id) INTO items
 FROM jsonb_array_elements(p_items) i JOIN public.products p ON p.id=(i->>'product_id')::uuid WHERE p.vendor_id IS NOT NULL;
 IF COALESCE(jsonb_array_length(items),0)<>jsonb_array_length(p_items) THEN RAISE EXCEPTION 'A cart product is unavailable'; END IF;
 destination=jsonb_build_object('countryCode',p_destination->>'countryCode','city',trim(p_destination->>'city'),
  'state',trim(COALESCE(p_destination->>'state','')),'postalCode',trim(COALESCE(p_destination->>'postalCode','')),'street',trim(p_destination->>'street'));
 INSERT INTO public.support_tickets(id,user_id,title,description,category,priority,status)
 VALUES(p_request_id,actor,'International shipping quote',
  'Shipping quote requested before payment. No order has been placed.'||E'\nRecipient: '||trim(p_recipient_name)||E'\nPhone: '||trim(p_phone)||E'\nDestination:\n'||jsonb_pretty(destination)||E'\nItems:\n'||jsonb_pretty(items),
  'general','medium','open');
 RETURN p_request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_international_delivery_quote(uuid,jsonb,jsonb,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_international_delivery_quote(uuid,jsonb,jsonb,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.vendor_delivery_progress(p_order_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('order_id',f.order_id,'order_number',o.order_number,'booking_state',f.booking_state,
 'courier_provider',COALESCE(d.courier_provider,e.courier_provider,'little_cab'),'status',COALESCE(d.status,f.parcel_status),'delivery_id',d.id,'driver_name',d.driver_name,'driver_phone',d.driver_phone,'vehicle_reg',d.vehicle_reg,
 'start_code',CASE WHEN d.status NOT IN ('delivered','cancelled','delivery_failed') THEN h.start_code END) ORDER BY o.created_at DESC),'[]'::jsonb)
 FROM public.vendor_fulfillments f JOIN public.orders o ON o.id=f.order_id LEFT JOIN public.deliveries d ON d.order_id=f.order_id AND d.vendor_id=f.vendor_id
 LEFT JOIN public.delivery_handover h ON h.delivery_id=d.id
 LEFT JOIN LATERAL(SELECT courier_provider FROM public.delivery_estimates WHERE order_id=o.id AND vendor_id=f.vendor_id ORDER BY created_at DESC LIMIT 1)e ON true
 WHERE f.vendor_id=auth.uid() AND f.acceptance='accepted' AND o.payment_status IN ('paid','completed') AND (p_order_id IS NULL OR o.id=p_order_id)
 AND COALESCE(d.status,f.parcel_status) NOT IN ('delivered','cancelled','delivery_failed');
$$;
REVOKE ALL ON FUNCTION public.vendor_delivery_progress(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_delivery_progress(uuid) TO authenticated;


NOTIFY pgrst,'reload schema';
