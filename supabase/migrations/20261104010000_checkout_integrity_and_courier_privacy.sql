-- All courier quotes are server-created. Fargo uses postal branch addresses.
ALTER TABLE public.delivery_estimates DROP CONSTRAINT IF EXISTS delivery_estimates_courier_provider_check;
ALTER TABLE public.delivery_estimates ADD CONSTRAINT delivery_estimates_courier_provider_check CHECK(courier_provider IN ('little_cab','dhl','fargo')) NOT VALID;
ALTER TABLE public.deliveries DROP CONSTRAINT IF EXISTS deliveries_courier_provider_check;
ALTER TABLE public.deliveries ADD CONSTRAINT deliveries_courier_provider_check CHECK(courier_provider IN ('little_cab','dhl','fargo','other')) NOT VALID;
ALTER TABLE public.delivery_estimates DROP CONSTRAINT IF EXISTS courier_location_required;
ALTER TABLE public.delivery_estimates ADD CONSTRAINT courier_location_required CHECK(courier_provider IN ('dhl','fargo') OR (pickup_lat IS NOT NULL AND pickup_lng IS NOT NULL AND dropoff_lat IS NOT NULL AND dropoff_lng IS NOT NULL)) NOT VALID;
CREATE POLICY quote_insert_server_only ON public.delivery_estimates AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false);
CREATE POLICY quote_update_server_only ON public.delivery_estimates AS RESTRICTIVE FOR UPDATE TO authenticated USING(false);
CREATE POLICY quote_delete_server_only ON public.delivery_estimates AS RESTRICTIVE FOR DELETE TO authenticated USING(false);
REVOKE INSERT,UPDATE,DELETE ON public.transactions FROM authenticated,anon,PUBLIC;

CREATE OR REPLACE FUNCTION public.assert_checkout_totals(p_order_id uuid,p_current_catalog boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; subtotal numeric; delivery numeric; vendors integer; quotes integer;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 IF o.id IS NULL OR o.currency IS DISTINCT FROM 'KES' OR o.total_amount IS NULL OR o.total_amount<=0 OR o.total_amount::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid checkout order'; END IF;
 PERFORM id FROM public.order_items WHERE order_id=o.id ORDER BY id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id) OR EXISTS(
  SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND (i.quantity IS NULL OR i.quantity<1 OR i.unit_price IS NULL OR i.unit_price<=0 OR i.unit_price::text IN ('NaN','Infinity','-Infinity') OR round(i.total_price,2) IS DISTINCT FROM round(i.unit_price*i.quantity,2) OR i.vendor_id IS NULL)
 ) THEN RAISE EXCEPTION 'Invalid order items'; END IF;
 IF p_current_catalog AND EXISTS(
  SELECT 1 FROM public.order_items i LEFT JOIN public.products p ON p.id=i.product_id WHERE i.order_id=o.id AND
  (p.id IS NULL OR p.vendor_id IS DISTINCT FROM i.vendor_id OR p.price IS DISTINCT FROM i.unit_price OR p.status IS DISTINCT FROM 'approved' OR p.is_active IS DISTINCT FROM true OR COALESCE(p.banned,false) OR COALESCE(p.currency,'KES')<>'KES' OR p.stock_quantity IS NULL OR p.stock_quantity<(SELECT sum(j.quantity) FROM public.order_items j WHERE j.order_id=o.id AND j.product_id=p.id))
 ) THEN RAISE EXCEPTION 'Products changed. Refresh cart before payment'; END IF;
 SELECT sum(total_price),count(DISTINCT vendor_id) INTO subtotal,vendors FROM public.order_items WHERE order_id=o.id;
 SELECT count(*),COALESCE(sum(fee_kes),0) INTO quotes,delivery FROM public.delivery_estimates WHERE order_id=o.id;
 IF o.fulfillment_method='pickup' THEN
  IF quotes<>0 THEN RAISE EXCEPTION 'Pickup cannot contain courier quotes'; END IF;
  delivery:=0;
 ELSE
  IF quotes<>vendors OR (SELECT count(DISTINCT vendor_id) FROM public.delivery_estimates WHERE order_id=o.id)<>vendors OR EXISTS(
   SELECT 1 FROM public.delivery_estimates e WHERE e.order_id=o.id AND (e.customer_id IS DISTINCT FROM o.user_id OR e.currency IS DISTINCT FROM 'KES' OR e.fee_kes IS NULL OR e.fee_kes<0 OR e.fee_kes::text IN ('NaN','Infinity','-Infinity') OR e.courier_provider NOT IN ('little_cab','dhl','fargo') OR NOT EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id))
  ) THEN RAISE EXCEPTION 'One trusted delivery quote is required per vendor'; END IF;
  IF EXISTS(SELECT 1 FROM public.delivery_estimates e WHERE e.order_id=o.id AND e.courier_provider IN ('dhl','fargo') AND (
   e.shipping_destination IS DISTINCT FROM o.delivery_destination OR
   (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.product_id,'qty',x.qty) ORDER BY x.product_id),'[]') FROM (SELECT i.product_id::text product_id,sum(i.quantity) qty FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id GROUP BY i.product_id)x)
    IS DISTINCT FROM
   (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.product_id,'qty',x.qty) ORDER BY x.product_id),'[]') FROM (SELECT q#>>'{product,id}' product_id,sum((q->>'quantity')::integer) qty FROM jsonb_array_elements(e.dhl_quote->'items')q GROUP BY q#>>'{product,id}')x)
   OR (p_current_catalog AND COALESCE((e.dhl_quote->>'expiresAt')::timestamptz,'epoch')<=now())
  )) THEN RAISE EXCEPTION 'Shipping quote no longer matches checkout'; END IF;
  IF EXISTS(SELECT 1 FROM public.delivery_estimates e WHERE e.order_id=o.id AND e.courier_provider='little_cab' AND
   (o.delivery_location_lat IS NULL OR o.delivery_location_lng IS NULL OR e.dropoff_lat IS NULL OR e.dropoff_lng IS NULL OR abs(e.dropoff_lat-o.delivery_location_lat)>=0.00001 OR abs(e.dropoff_lng-o.delivery_location_lng)>=0.00001)) THEN RAISE EXCEPTION 'Rider quote location changed'; END IF;
 END IF;
 IF round(o.subtotal,2) IS DISTINCT FROM round(subtotal,2) OR round(o.delivery_fee,2) IS DISTINCT FROM round(delivery,2) OR round(o.shipping_amount,2) IS DISTINCT FROM round(delivery,2) OR round(o.total_amount,2) IS DISTINCT FROM round(subtotal+delivery,2) OR COALESCE(o.tax_amount,0)<>0 THEN RAISE EXCEPTION 'Checkout total must equal product subtotal plus delivery'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.assert_checkout_totals(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assert_checkout_totals(uuid,boolean) TO service_role;

ALTER TABLE public.transactions ADD COLUMN checkout_integrity_verified boolean NOT NULL DEFAULT false;

-- Validate again when the transaction is recorded, closing the gap between the
-- Edge check and gateway initiation. Parent row locks serialize item edits.
CREATE FUNCTION public.validate_checkout_transaction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;
BEGIN
 IF NEW.order_id IS NULL THEN RAISE EXCEPTION 'Order payment requires an order'; END IF;
 PERFORM public.assert_checkout_totals(NEW.order_id,true);
 SELECT * INTO o FROM public.orders WHERE id=NEW.order_id;
 IF NEW.user_id IS DISTINCT FROM o.user_id OR round(NEW.amount,2) IS DISTINCT FROM round(o.total_amount,2) OR NEW.currency IS DISTINCT FROM o.currency OR o.status IN ('cancelled','refunded','vendor_rejected') THEN RAISE EXCEPTION 'Transaction does not match checkout'; END IF;
 NEW.checkout_integrity_verified:=true;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_checkout_transaction BEFORE INSERT ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.validate_checkout_transaction();

CREATE FUNCTION public.freeze_checkout_in_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ids uuid[]; oid uuid;
BEGIN
 IF TG_TABLE_NAME='orders' THEN
  IF (SELECT jsonb_object_agg(k,to_jsonb(NEW)->k) FROM unnest(ARRAY['subtotal','total_amount','delivery_fee','shipping_amount','tax_amount','currency','user_id','fulfillment_method','delivery_zone','delivery_destination','delivery_location_lat','delivery_location_lng','shipping_address','billing_address','recipient_name','customer_phone','delivery_location_address','customer_address_id','delivery_estimate_id','delivery_instructions']) k)
   IS NOT DISTINCT FROM (SELECT jsonb_object_agg(k,to_jsonb(OLD)->k) FROM unnest(ARRAY['subtotal','total_amount','delivery_fee','shipping_amount','tax_amount','currency','user_id','fulfillment_method','delivery_zone','delivery_destination','delivery_location_lat','delivery_location_lng','shipping_address','billing_address','recipient_name','customer_phone','delivery_location_address','customer_address_id','delivery_estimate_id','delivery_instructions']) k) THEN RETURN NEW; END IF;
  ids:=ARRAY[OLD.id];
 ELSE
  IF TG_OP='INSERT' THEN ids:=ARRAY[NEW.order_id]; ELSIF TG_OP='DELETE' THEN ids:=ARRAY[OLD.order_id]; ELSE ids:=ARRAY[OLD.order_id,NEW.order_id]; END IF;
 END IF;
 FOR oid IN SELECT DISTINCT unnest(ids) ORDER BY 1 LOOP
  PERFORM id FROM public.orders WHERE id=oid FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.transactions WHERE order_id=oid) OR EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=oid) THEN RAISE EXCEPTION 'Checkout is locked while payment is pending or verified'; END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER freeze_checkout_order BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.freeze_checkout_in_payment();
CREATE TRIGGER freeze_checkout_items BEFORE INSERT OR UPDATE OR DELETE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.freeze_checkout_in_payment();
CREATE TRIGGER freeze_checkout_quotes BEFORE INSERT OR UPDATE OR DELETE ON public.delivery_estimates FOR EACH ROW EXECUTE FUNCTION public.freeze_checkout_in_payment();

CREATE OR REPLACE FUNCTION public.confirm_delivery_payment(p_order_id uuid,p_transaction_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;t public.transactions;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO t FROM public.transactions WHERE id=p_transaction_id;
 IF t.id IS NULL OR t.order_id IS DISTINCT FROM o.id OR t.user_id IS DISTINCT FROM o.user_id OR t.status IS DISTINCT FROM 'success' OR round(t.amount,2) IS DISTINCT FROM round(o.total_amount,2) OR t.currency IS DISTINCT FROM o.currency OR o.status IN ('cancelled','refunded','vendor_rejected') THEN RAISE EXCEPTION 'Verified matching payment required'; END IF;
 -- Older pending payments have no trusted snapshot marker: recheck the catalog.
 PERFORM public.assert_checkout_totals(p_order_id,NOT t.checkout_integrity_verified);
 INSERT INTO public.delivery_payment_confirmations(order_id,transaction_id) VALUES(o.id,t.id) ON CONFLICT DO NOTHING;
 INSERT INTO public.vendor_fulfillments(order_id,vendor_id,customer_id) SELECT DISTINCT o.id,i.vendor_id,o.user_id FROM public.order_items i WHERE i.order_id=o.id ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.confirm_delivery_payment(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_delivery_payment(uuid,uuid) TO service_role;

-- One ownership-checked postal/GPS linker for all three couriers.
CREATE OR REPLACE FUNCTION public.link_order_delivery_estimates(p_order_id uuid,p_estimate_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders;e public.delivery_estimates;vendors integer;total numeric:=0;destination jsonb;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 IF auth.uid() IS NULL OR o.id IS NULL OR o.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Order ownership required'; END IF;
 IF o.payment_status IN ('paid','completed') OR EXISTS(SELECT 1 FROM public.transactions WHERE order_id=o.id) THEN RAISE EXCEPTION 'Cannot change quotes after payment starts'; END IF;
 SELECT count(DISTINCT vendor_id) INTO vendors FROM public.order_items WHERE order_id=o.id;
 IF vendors=0 OR vendors<>COALESCE(cardinality(p_estimate_ids),0) OR EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND vendor_id IS NULL) THEN RAISE EXCEPTION 'A quote is required for every vendor'; END IF;
 PERFORM id FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) ORDER BY id FOR UPDATE;
 IF (SELECT count(*) FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids))<>vendors OR (SELECT count(DISTINCT vendor_id) FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids))<>vendors THEN RAISE EXCEPTION 'Duplicate or missing vendor quotes'; END IF;
 FOR e IN SELECT * FROM public.delivery_estimates WHERE id=ANY(p_estimate_ids) LOOP
  IF e.customer_id IS DISTINCT FROM o.user_id OR (e.order_id IS NOT NULL AND e.order_id<>o.id) OR e.currency IS DISTINCT FROM 'KES' OR e.fee_kes IS NULL OR e.fee_kes<0 OR NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=o.id AND vendor_id=e.vendor_id) THEN RAISE EXCEPTION 'Quote ownership or amount invalid'; END IF;
  IF e.courier_provider IN ('dhl','fargo') THEN
   IF (e.courier_provider='dhl' AND e.pricing_policy NOT IN ('dhl_account_rate','dhl_admin_approved')) OR (e.courier_provider='fargo' AND e.pricing_policy<>'fargo_standard_rate') OR COALESCE((e.dhl_quote->>'expiresAt')::timestamptz,'epoch')<=now() THEN RAISE EXCEPTION 'A fresh confirmed shipping quote is required'; END IF;
   IF e.courier_provider='dhl' AND e.pricing_policy='dhl_account_rate' AND COALESCE(e.dhl_quote->>'sandbox','true')<>'false' THEN RAISE EXCEPTION 'Test DHL quotes are not payable'; END IF;
   IF (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.product_id::text,'qty',i.quantity) ORDER BY i.product_id::text),'[]') FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id=e.vendor_id) IS DISTINCT FROM
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q#>>'{product,id}','qty',(q->>'quantity')::integer) ORDER BY q#>>'{product,id}'),'[]') FROM jsonb_array_elements(e.dhl_quote->'items') q) THEN RAISE EXCEPTION 'Cart changed. Refresh shipping quote'; END IF;
   IF COALESCE(e.shipping_destination->>'countryCode','')='' OR length(COALESCE(e.shipping_destination->>'street',''))<3 THEN RAISE EXCEPTION 'Delivery destination required'; END IF;
   IF destination IS NOT NULL AND destination IS DISTINCT FROM e.shipping_destination THEN RAISE EXCEPTION 'Parcel destinations must match'; END IF;
   destination:=e.shipping_destination;
  ELSIF e.courier_provider='little_cab' THEN
   IF e.dropoff_lat IS NULL OR e.dropoff_lng IS NULL OR o.delivery_location_lat IS NULL OR o.delivery_location_lng IS NULL OR abs(e.dropoff_lat-o.delivery_location_lat)>=0.00001 OR abs(e.dropoff_lng-o.delivery_location_lng)>=0.00001 THEN RAISE EXCEPTION 'Rider destination does not match quote'; END IF;
  ELSE RAISE EXCEPTION 'Invalid courier'; END IF;
  total:=total+e.fee_kes;
 END LOOP;
 IF round(o.delivery_fee,2) IS DISTINCT FROM round(total,2) OR round(o.shipping_amount,2) IS DISTINCT FROM round(total,2) THEN RAISE EXCEPTION 'Delivery total must match saved quotes'; END IF;
 IF EXISTS(SELECT 1 FROM public.delivery_estimates WHERE order_id=o.id AND NOT(id=ANY(p_estimate_ids))) THEN RAISE EXCEPTION 'Order already has different quotes'; END IF;
 UPDATE public.delivery_estimates SET order_id=o.id WHERE id=ANY(p_estimate_ids);
 IF destination IS NOT NULL THEN UPDATE public.orders SET delivery_destination=destination,delivery_zone=CASE WHEN destination->>'countryCode'='KE' THEN 'rest_of_kenya' ELSE 'international' END WHERE id=o.id; END IF;
END $$;
REVOKE ALL ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.link_order_delivery_estimates(uuid,uuid[]) TO authenticated;

-- Explicit ownership filtering is mandatory: this view is owner-executed to
-- project private delivery rows without exposing raw rider contact/provider data.
CREATE VIEW public.customer_deliveries_safe WITH (security_barrier=true) AS
 SELECT id,order_id,vendor_id,customer_id,status,driver_name,vehicle_reg,tracking_url,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,fee_kes,created_at,updated_at,completed_at,courier_provider,courier_reference,
 NULL::text AS driver_phone,NULL::text AS little_cab_trip_id
 FROM public.deliveries WHERE auth.uid() IS NOT NULL AND (customer_id=auth.uid() OR public.is_admin_actor(auth.uid()));
REVOKE ALL ON public.customer_deliveries_safe FROM PUBLIC,anon;
GRANT SELECT ON public.customer_deliveries_safe TO authenticated;
-- Enforced by the separate rider-contact migration after client rollout.

-- Acceptance queues domestic Express only. International bookings stay manual
-- even after customs approval; operations records the actual waybill.
CREATE OR REPLACE FUNCTION public.route_delivery_fulfillment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.delivery_estimates;
BEGIN
 IF NEW.acceptance='accepted' THEN
  SELECT * INTO e FROM public.delivery_estimates WHERE order_id=NEW.order_id AND vendor_id=NEW.vendor_id ORDER BY created_at DESC LIMIT 1;
  IF e.courier_provider='dhl' AND (NEW.booking_state IN ('queued','processing') OR (NEW.booking_state='blocked' AND NEW.last_error IN ('Vendor pickup location missing or invalid. Admin must arrange delivery.','Customer delivery coordinates missing. Admin must arrange delivery.'))) THEN
   IF e.shipping_destination->>'countryCode' IS DISTINCT FROM 'KE' THEN
    NEW.booking_state:='blocked';NEW.last_error:='International DHL shipment: manual admin booking required.';
   ELSIF (SELECT value FROM public.app_settings WHERE key='dhl_booking_enabled')='true' AND e.pricing_policy='dhl_account_rate' AND e.dhl_quote->>'sandbox'='false' AND length(COALESCE(e.dhl_quote->>'productCode',''))>0 THEN
    IF NEW.booking_state='blocked' THEN NEW.booking_state:='queued';END IF;NEW.last_error:=NULL;
   ELSE NEW.booking_state:='blocked';NEW.last_error:='DHL API activation pending. Admin follow-up required.';END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
NOTIFY pgrst,'reload schema';
