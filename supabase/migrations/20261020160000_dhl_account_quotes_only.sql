-- DHL costs must come from an account quote, never a flat tariff.
-- Existing paid orders/verified payments keep their agreed prices.
CREATE FUNCTION public.reject_flat_dhl_quote() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.courier_provider='dhl' AND NEW.pricing_policy NOT IN ('dhl_account_rate','dhl_admin_approved') THEN
  RAISE EXCEPTION 'A confirmed DHL shipping quote is required';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reject_flat_dhl_quote BEFORE INSERT ON public.delivery_estimates FOR EACH ROW EXECUTE FUNCTION public.reject_flat_dhl_quote();
ALTER FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) RENAME TO link_order_delivery_estimates_before_live_dhl;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates_before_live_dhl(uuid,uuid[]) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.link_order_delivery_estimates(p_order_id uuid,p_estimate_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.link_order_delivery_estimates_before_live_dhl(p_order_id,p_estimate_ids);
 IF EXISTS(SELECT 1 FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) AND courier_provider='dhl'
  AND pricing_policy NOT IN ('dhl_account_rate','dhl_admin_approved')) THEN RAISE EXCEPTION 'Request a fresh DHL shipping quote before payment'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) TO authenticated;
CREATE OR REPLACE FUNCTION public.route_delivery_fulfillment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.acceptance='accepted' AND NEW.booking_state IN ('queued','processing') AND EXISTS(
 SELECT 1 FROM public.delivery_estimates WHERE order_id=NEW.order_id AND vendor_id=NEW.vendor_id AND courier_provider='dhl') THEN
  NEW.booking_state='blocked';NEW.last_error='DHL collection needs a confirmed shipping quote.';
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.request_delivery_shipping_quote(p_request_id uuid,p_destination jsonb,p_items jsonb,p_recipient_name text,p_phone text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); saved public.support_tickets; items jsonb; destination jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to request a shipping quote'; END IF;
 IF p_request_id IS NULL THEN RAISE EXCEPTION 'Request reference required'; END IF;
 -- Serialize retries from the same caller; retries reuse their request ID.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
 SELECT * INTO saved FROM public.support_tickets WHERE id=p_request_id;
 IF saved.id IS NOT NULL THEN
  IF saved.user_id=actor AND saved.title='DHL shipping quote' THEN RETURN saved.id; END IF;
  RAISE EXCEPTION 'Request reference already used';
 END IF;
 IF (SELECT count(*) FROM public.support_tickets WHERE user_id=actor AND title='DHL shipping quote' AND created_at>now()-interval '15 minutes')>=5 THEN RAISE EXCEPTION 'Please wait before requesting another quote'; END IF;
 IF COALESCE(p_destination->>'countryCode','') NOT IN ('KE','US','GB','CA','AE','ZA','DE','FR','AU','CN','IN','RW','UG','TZ','NG','GH','QA','SA','NL','SE','CH')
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
 destination=jsonb_build_object('county',p_destination->>'county','town',p_destination->>'town','countryCode',p_destination->>'countryCode','city',trim(p_destination->>'city'),
  'state',trim(COALESCE(p_destination->>'state','')),'postalCode',trim(COALESCE(p_destination->>'postalCode','')),'street',trim(p_destination->>'street'));
 INSERT INTO public.support_tickets(id,user_id,title,description,category,priority,status)
 VALUES(p_request_id,actor,'DHL shipping quote',
  'Shipping quote requested before payment. No order has been placed.'||E'\nRecipient: '||trim(p_recipient_name)||E'\nPhone: '||trim(p_phone)||E'\nDestination:\n'||jsonb_pretty(destination)||E'\nItems:\n'||jsonb_pretty(items),
  'general','medium','open');
 RETURN p_request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_delivery_shipping_quote(uuid,jsonb,jsonb,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_delivery_shipping_quote(uuid,jsonb,jsonb,text,text) TO authenticated;

NOTIFY pgrst,'reload schema';
