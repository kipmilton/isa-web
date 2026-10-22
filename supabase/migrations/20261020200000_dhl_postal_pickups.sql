-- Optional postal address alongside the existing rider GPS pickup.
ALTER TABLE public.vendor_pickup_locations ADD COLUMN dhl_address jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.vendor_pickup_locations ADD CONSTRAINT valid_dhl_pickup_address CHECK (
 dhl_address='{}'::jsonb OR (
 jsonb_typeof(dhl_address)='object' AND
 COALESCE(dhl_address->>'countryCode','')='KE' AND
 length(trim(COALESCE(dhl_address->>'county',''))) BETWEEN 1 AND 120 AND
 length(trim(COALESCE(dhl_address->>'city',''))) BETWEEN 1 AND 120 AND
 COALESCE(dhl_address->>'postalCode','') ~ '^[0-9]{5}$' AND
 length(trim(COALESCE(dhl_address->>'street',''))) BETWEEN 3 AND 300));
-- Existing pickup RLS applies. No coordinates or historical prices are changed.
ALTER TABLE public.delivery_estimates ADD COLUMN dhl_quote jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.delivery_estimates ALTER COLUMN pickup_lat DROP NOT NULL;
ALTER TABLE public.delivery_estimates ALTER COLUMN pickup_lng DROP NOT NULL;
ALTER TABLE public.delivery_estimates ALTER COLUMN dropoff_lat DROP NOT NULL;
ALTER TABLE public.delivery_estimates ALTER COLUMN dropoff_lng DROP NOT NULL;
ALTER TABLE public.delivery_estimates ADD CONSTRAINT courier_location_required CHECK (
 courier_provider='dhl' OR (pickup_lat IS NOT NULL AND pickup_lng IS NOT NULL AND dropoff_lat IS NOT NULL AND dropoff_lng IS NOT NULL)) NOT VALID;
CREATE OR REPLACE FUNCTION public.link_order_delivery_estimates(p_order_id uuid,p_estimate_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; e public.delivery_estimates; vendors integer; total numeric:=0; destination jsonb;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 IF auth.uid() IS NULL OR o.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Order ownership required'; END IF;
 IF o.payment_status IN ('paid','completed') THEN RAISE EXCEPTION 'Cannot change paid delivery quotes'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) AND courier_provider='dhl') THEN
  PERFORM public.link_order_delivery_estimates_before_live_dhl(p_order_id,p_estimate_ids); RETURN;
 END IF;
 SELECT count(DISTINCT vendor_id) INTO vendors FROM public.order_items WHERE order_id=o.id;
 IF vendors=0 OR vendors<>COALESCE(cardinality(p_estimate_ids),0) OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND vendor_id IS NULL) THEN RAISE EXCEPTION 'A quote is required for each vendor'; END IF;
 PERFORM id FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) ORDER BY id FOR UPDATE;
 IF (SELECT count(DISTINCT vendor_id) FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids))<>vendors THEN RAISE EXCEPTION 'Duplicate or missing vendor quotes'; END IF;
 FOR e IN SELECT * FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) LOOP
  IF e.customer_id IS DISTINCT FROM o.user_id OR e.order_id IS NOT NULL AND e.order_id<>o.id OR e.currency<>'KES' OR e.fee_kes<0
   OR NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND vendor_id=e.vendor_id) THEN RAISE EXCEPTION 'Quote ownership or amount invalid'; END IF;
  IF e.courier_provider<>'dhl' OR e.pricing_policy NOT IN ('dhl_account_rate','dhl_admin_approved') THEN RAISE EXCEPTION 'Confirmed DHL quotes required'; END IF;
  IF e.pricing_policy='dhl_account_rate' AND (COALESCE(e.dhl_quote->>'sandbox','true')<>'false' OR COALESCE((e.dhl_quote->>'expiresAt')::timestamptz,'epoch')<now()) THEN RAISE EXCEPTION 'Refresh expired or test DHL quote'; END IF;
  IF e.pricing_policy='dhl_account_rate' AND (
   (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.product_id,'qty',i.quantity) ORDER BY i.product_id),'[]'::jsonb) FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id)
   IS DISTINCT FROM (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q#>>'{product,id}','qty',(q->>'quantity')::integer) ORDER BY q#>>'{product,id}'),'[]'::jsonb) FROM jsonb_array_elements(e.dhl_quote->'items') q)) THEN RAISE EXCEPTION 'Cart changed. Refresh DHL quote'; END IF;
  IF e.shipping_destination->>'countryCode' IS NULL OR length(COALESCE(e.shipping_destination->>'city',e.shipping_destination->>'town',''))=0 OR length(COALESCE(e.shipping_destination->>'street',''))<3 THEN RAISE EXCEPTION 'DHL postal destination required'; END IF;
  IF destination IS NOT NULL AND destination IS DISTINCT FROM e.shipping_destination THEN RAISE EXCEPTION 'All parcels must use the same destination'; END IF;
  destination:=e.shipping_destination;total:=total+e.fee_kes;
 END LOOP;
 IF abs(total-greatest(COALESCE(o.delivery_fee,0),COALESCE(o.shipping_amount,0)))>0.01 THEN RAISE EXCEPTION 'Delivery charge does not match saved quotes'; END IF;
 IF EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=o.id AND NOT(id=ANY(p_estimate_ids))) THEN RAISE EXCEPTION 'Order already has other quotes'; END IF;
 UPDATE public.delivery_estimates SET order_id=o.id WHERE id=ANY(p_estimate_ids);
 UPDATE public.orders SET delivery_zone=CASE WHEN destination->>'countryCode'='KE' THEN 'rest_of_kenya' ELSE 'international' END,delivery_destination=destination WHERE id=o.id;
END $$;
CREATE TABLE public.dhl_booking_attempts (
 id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES public.orders(id),vendor_id uuid NOT NULL REFERENCES public.profiles(id),
 request_payload jsonb NOT NULL,response_payload jsonb,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.dhl_booking_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dhl_booking_attempts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.dhl_booking_attempts TO service_role;
CREATE FUNCTION public.complete_dhl_booking(p_attempt_id uuid,p_waybill text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.dhl_booking_attempts; f public.vendor_fulfillments; o public.orders; d public.deliveries; e public.delivery_estimates;
BEGIN
 SELECT * INTO a FROM public.dhl_booking_attempts WHERE id=p_attempt_id;
 IF a.id IS NULL OR p_waybill !~ '^[0-9]{10}$' OR a.response_payload->>'shipmentTrackingNumber' IS DISTINCT FROM p_waybill THEN RAISE EXCEPTION 'Verified DHL response required'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=a.order_id FOR UPDATE;
 SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=a.order_id AND vendor_id=a.vendor_id FOR UPDATE;
 IF f.attempt_id IS DISTINCT FROM a.id OR f.acceptance<>'accepted' OR o.payment_status NOT IN ('paid','completed') OR o.status IN ('cancelled','refunded')
 OR NOT EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id) THEN RAISE EXCEPTION 'Eligible accepted paid parcel required'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=a.order_id AND vendor_id=a.vendor_id FOR UPDATE;
 IF d.id IS NOT NULL THEN
  IF d.courier_provider='dhl' AND d.courier_reference=p_waybill THEN RETURN d.id; END IF;
  RAISE EXCEPTION 'Another shipment already linked';
 END IF;
 IF EXISTS(SELECT 1 FROM public.deliveries WHERE courier_provider='dhl' AND courier_reference=p_waybill) THEN RAISE EXCEPTION 'Waybill already linked'; END IF;
 SELECT * INTO e FROM public.delivery_estimates WHERE order_id=a.order_id AND vendor_id=a.vendor_id ORDER BY created_at DESC LIMIT 1;
 INSERT INTO public.deliveries(order_id,vendor_id,customer_id,courier_provider,courier_reference,status,pickup_address,dropoff_address,request_payload,latest_response,tracking_url,dispatched_at)
 VALUES(a.order_id,a.vendor_id,o.user_id,'dhl',p_waybill,'awaiting_dispatch',a.request_payload#>>'{customerDetails,shipperDetails,postalAddress,addressLine1}',
 a.request_payload#>>'{customerDetails,receiverDetails,postalAddress,addressLine1}',a.request_payload,a.response_payload,
 'https://www.dhl.com/global-en/home/tracking.html?tracking-id='||p_waybill,now()) RETURNING * INTO d;
 UPDATE public.vendor_fulfillments SET booking_state='booked',last_error=NULL,updated_at=now() WHERE order_id=a.order_id AND vendor_id=a.vendor_id;
 RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.complete_dhl_booking(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_dhl_booking(uuid,text) TO service_role;
-- The activation flag is intentionally separate from adding credentials.
INSERT INTO public.app_settings(key,value) VALUES('dhl_booking_enabled','false') ON CONFLICT(key) DO NOTHING;
CREATE OR REPLACE FUNCTION public.route_delivery_fulfillment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.delivery_estimates;
BEGIN
 IF NEW.acceptance='accepted' THEN
  SELECT * INTO e FROM public.delivery_estimates WHERE order_id=NEW.order_id AND vendor_id=NEW.vendor_id ORDER BY created_at DESC LIMIT 1;
  IF e.courier_provider='dhl' AND (NEW.booking_state IN ('queued','processing') OR (NEW.booking_state='blocked' AND NEW.last_error IN ('Vendor pickup location missing or invalid. Admin must arrange delivery.','Customer delivery coordinates missing. Admin must arrange delivery.'))) THEN
   IF (SELECT value FROM public.app_settings WHERE key='dhl_booking_enabled')='true' AND e.pricing_policy='dhl_account_rate'
    AND e.dhl_quote->>'sandbox'='false' AND length(COALESCE(e.dhl_quote->>'productCode',''))>0 THEN
    IF NEW.booking_state='blocked' THEN NEW.booking_state='queued'; END IF; NEW.last_error=NULL;
   ELSE NEW.booking_state='blocked'; NEW.last_error='DHL API activation pending. Admin follow-up required.'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
NOTIFY pgrst,'reload schema';
