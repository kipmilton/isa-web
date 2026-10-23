ALTER TABLE public.products ADD COLUMN customs_description text,
 ADD COLUMN hs_code text, ADD COLUMN manufacturer_country text;
CREATE TABLE public.product_shipping_admin_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id uuid NOT NULL REFERENCES public.products(id),
 actor_id uuid NOT NULL REFERENCES public.profiles(id),values jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.product_shipping_admin_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_shipping_admin_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.product_shipping_admin_audit TO authenticated;
GRANT ALL ON public.product_shipping_admin_audit TO service_role;
CREATE POLICY product_shipping_audit_read ON public.product_shipping_admin_audit FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));

CREATE TABLE public.dhl_customs_reviews (
 order_id uuid NOT NULL REFERENCES public.orders(id),
 vendor_id uuid NOT NULL REFERENCES public.profiles(id),
 status text NOT NULL CHECK(status IN ('draft','approved')) DEFAULT 'draft',
 form_data jsonb NOT NULL DEFAULT '{}', approved_payload jsonb,
 estimate_id uuid REFERENCES public.delivery_estimates(id),
 reviewed_by uuid REFERENCES public.profiles(id), reviewed_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(order_id,vendor_id)
);
ALTER TABLE public.dhl_customs_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dhl_customs_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.dhl_customs_reviews TO authenticated;
GRANT ALL ON public.dhl_customs_reviews TO service_role;
CREATE POLICY customs_admin_read ON public.dhl_customs_reviews FOR SELECT TO authenticated
 USING(public.is_admin_actor(auth.uid()));

-- Runs after the existing routing trigger. Every retry path retains the hold.
CREATE FUNCTION public.hold_international_customs() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.delivery_estimates;
BEGIN
 IF NEW.acceptance='accepted' AND NEW.booking_state IN ('queued','processing') THEN
  SELECT * INTO e FROM public.delivery_estimates WHERE order_id=NEW.order_id AND vendor_id=NEW.vendor_id ORDER BY created_at DESC LIMIT 1;
  IF e.courier_provider='dhl' AND e.shipping_destination->>'countryCode'<>'KE' AND NOT EXISTS(
   SELECT 1 FROM public.dhl_customs_reviews c WHERE c.order_id=NEW.order_id AND c.vendor_id=NEW.vendor_id
    AND c.status='approved' AND c.estimate_id=e.id AND c.approved_payload IS NOT NULL) THEN
   NEW.booking_state:='blocked'; NEW.last_error:='Awaiting admin customs review. Vendor can continue packaging.';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_international_customs_hold BEFORE INSERT OR UPDATE ON public.vendor_fulfillments
 FOR EACH ROW EXECUTE FUNCTION public.hold_international_customs();

-- Only the authenticated admin endpoint can write a validated approval snapshot.
CREATE FUNCTION public.save_dhl_customs_review(p_order_id uuid,p_vendor_id uuid,p_estimate_id uuid,p_actor uuid,p_form jsonb,p_payload jsonb) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.orders; f public.vendor_fulfillments; e public.delivery_estimates;
BEGIN
 IF NOT COALESCE(public.is_admin_actor(p_actor),false) THEN RAISE EXCEPTION 'Admin access required'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id FOR UPDATE;
 SELECT * INTO f FROM public.vendor_fulfillments WHERE order_id=p_order_id AND vendor_id=p_vendor_id FOR UPDATE;
 SELECT * INTO e FROM public.delivery_estimates WHERE order_id=p_order_id AND vendor_id=p_vendor_id ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF o.id IS NULL OR f.order_id IS NULL OR f.acceptance<>'accepted' OR o.payment_status NOT IN ('paid','completed')
  OR o.status IN ('cancelled','refunded','delivered','vendor_rejected','delivery_cancelled') OR o.fulfillment_method='pickup'
  OR NOT EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id)
  OR e.id IS DISTINCT FROM p_estimate_id OR e.courier_provider<>'dhl' OR e.shipping_destination->>'countryCode'='KE'
  THEN RAISE EXCEPTION 'Accepted, verified paid international parcel required'; END IF;
 IF f.booking_state IN ('queued','processing','submitted','booked','needs_review') OR EXISTS(
  SELECT 1 FROM public.deliveries WHERE order_id=p_order_id AND vendor_id=p_vendor_id) OR EXISTS(
  SELECT 1 FROM public.dhl_booking_attempts WHERE order_id=p_order_id AND vendor_id=p_vendor_id)
  THEN RAISE EXCEPTION 'An existing booking must be reconciled before changing customs'; END IF;
 IF p_payload IS NOT NULL AND (p_payload->>'confirmed' IS DISTINCT FROM 'true' OR p_payload->>'incoterm' IS DISTINCT FROM 'DAP'
  OR p_payload->>'currency' IS DISTINCT FROM 'KES' OR jsonb_typeof(p_payload->'items') IS DISTINCT FROM 'array') THEN RAISE EXCEPTION 'Validated customs payload required'; END IF;
 INSERT INTO public.dhl_customs_reviews(order_id,vendor_id,status,form_data,approved_payload,estimate_id,reviewed_by,reviewed_at)
 VALUES(p_order_id,p_vendor_id,CASE WHEN p_payload IS NULL THEN 'draft' ELSE 'approved' END,p_form,p_payload,e.id,p_actor,CASE WHEN p_payload IS NOT NULL THEN now() END)
 ON CONFLICT(order_id,vendor_id) DO UPDATE SET status=excluded.status,form_data=excluded.form_data,approved_payload=excluded.approved_payload,
  estimate_id=excluded.estimate_id,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at,updated_at=now();
 INSERT INTO public.delivery_admin_audit(order_id,vendor_id,actor_id,action,details)
 VALUES(p_order_id,p_vendor_id,p_actor,CASE WHEN p_payload IS NULL THEN 'customs_draft' ELSE 'customs_approved' END,
  jsonb_build_object('estimate_id',e.id,'paid_fee',e.fee_kes,'reviewed_fee',p_payload->'rateFee','variance_absorbed',p_payload->'absorbExtraCost'));
 IF p_payload IS NOT NULL THEN
  UPDATE public.vendor_fulfillments SET booking_state='queued',attempts=0,attempt_id=gen_random_uuid(),next_attempt_at=now(),last_error=NULL,updated_at=now()
   WHERE order_id=p_order_id AND vendor_id=p_vendor_id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.save_dhl_customs_review(uuid,uuid,uuid,uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_dhl_customs_review(uuid,uuid,uuid,uuid,jsonb,jsonb) TO service_role;

CREATE FUNCTION public.admin_product_shipping_update(p_product_id uuid,p_values jsonb) RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=p_product_id AND status='approved') THEN RAISE EXCEPTION 'Approved product required'; END IF;
 IF nullif(p_values->>'hs_code','') IS NOT NULL AND p_values->>'hs_code' !~ '^[0-9]{6,12}$' THEN RAISE EXCEPTION 'Invalid HS code'; END IF;
 IF nullif(p_values->>'manufacturer_country','') IS NOT NULL AND p_values->>'manufacturer_country' !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'Invalid country of manufacture'; END IF;
 UPDATE public.products SET weight_kg=(p_values->>'weight_kg')::numeric,length_cm=(p_values->>'length_cm')::numeric,
  width_cm=(p_values->>'width_cm')::numeric,height_cm=(p_values->>'height_cm')::numeric,
  customs_description=nullif(trim(p_values->>'customs_description'),''),hs_code=nullif(p_values->>'hs_code',''),
  manufacturer_country=nullif(p_values->>'manufacturer_country','') WHERE id=p_product_id;
 INSERT INTO public.product_shipping_admin_audit(product_id,actor_id,values) VALUES(p_product_id,auth.uid(),p_values);
END $$;
REVOKE ALL ON FUNCTION public.admin_product_shipping_update(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_product_shipping_update(uuid,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
