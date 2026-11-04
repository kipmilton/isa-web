BEGIN;
ALTER TABLE public.product_reviews ADD COLUMN source_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;

CREATE TABLE public.vendor_store_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
 comment text CHECK(length(comment)<=5000),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(order_id,vendor_id)
);
ALTER TABLE public.vendor_store_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vendor_store_reviews FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.vendor_store_reviews TO service_role;
GRANT SELECT ON public.vendor_store_reviews TO authenticated;
CREATE POLICY store_review_participants ON public.vendor_store_reviews FOR SELECT TO authenticated
 USING(user_id=auth.uid() OR vendor_id=auth.uid() OR public.is_admin_actor(auth.uid()));
CREATE VIEW public.public_vendor_store_reviews WITH(security_barrier=true) AS
 SELECT id,vendor_id,rating,comment,created_at FROM public.vendor_store_reviews;
REVOKE ALL ON public.public_vendor_store_reviews FROM PUBLIC;
GRANT SELECT ON public.public_vendor_store_reviews TO anon,authenticated;

-- The aggregate runs as its owner so a customer review can update the product
-- rating even though the customer cannot update the vendor's product row.
CREATE OR REPLACE FUNCTION public.update_product_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target uuid;
BEGIN
 FOR target IN SELECT DISTINCT v FROM unnest(ARRAY[
  CASE WHEN TG_OP<>'DELETE' THEN NEW.product_id END,
  CASE WHEN TG_OP<>'INSERT' THEN OLD.product_id END]) v WHERE v IS NOT NULL LOOP
  UPDATE public.products SET rating=(SELECT COALESCE(avg(r.rating),0) FROM public.product_reviews r WHERE r.product_id=target),
   review_count=(SELECT count(*) FROM public.product_reviews r WHERE r.product_id=target) WHERE id=target;
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.update_product_rating() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.validate_customer_product_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.product_id IS NULL OR NEW.user_id IS NULL OR NEW.rating IS NULL OR NEW.rating NOT BETWEEN 1 AND 5
 OR length(COALESCE(NEW.comment,''))>5000 OR length(COALESCE(NEW.title,''))>200 THEN
  RAISE EXCEPTION 'Invalid product review';
 END IF;
 IF auth.uid() IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Own review required'; END IF;
 IF TG_OP='UPDATE' AND (NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.product_id IS DISTINCT FROM OLD.product_id) THEN
  RAISE EXCEPTION 'Review identity cannot change';
 END IF;
 IF NEW.source_order_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
  WHERE o.id=NEW.source_order_id AND o.user_id=NEW.user_id AND o.status='delivered' AND i.product_id=NEW.product_id) THEN
  RAISE EXCEPTION 'Delivered purchase required';
 END IF;
 NEW.is_verified_purchase:=EXISTS(SELECT 1 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
  WHERE o.user_id=NEW.user_id AND o.status='delivered' AND i.product_id=NEW.product_id);
 NEW.updated_at:=now();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_customer_product_review() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_customer_product_review BEFORE INSERT OR UPDATE ON public.product_reviews
 FOR EACH ROW EXECUTE FUNCTION public.validate_customer_product_review();

CREATE FUNCTION public.persist_order_reviews() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.status<>'delivered' THEN RETURN NEW; END IF;
 IF NEW.product_rating IS NOT NULL AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status
  OR OLD.product_rating IS DISTINCT FROM NEW.product_rating OR OLD.product_review_comment IS DISTINCT FROM NEW.product_review_comment) THEN
  INSERT INTO public.product_reviews(product_id,user_id,rating,comment,is_verified_purchase,source_order_id)
  SELECT DISTINCT i.product_id,NEW.user_id,NEW.product_rating,NEW.product_review_comment,true,NEW.id
  FROM public.order_items i WHERE i.order_id=NEW.id AND i.product_id IS NOT NULL
  ON CONFLICT(product_id,user_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,updated_at=now()
  WHERE public.product_reviews.source_order_id=EXCLUDED.source_order_id;
 END IF;
 IF NEW.delivery_rating IS NOT NULL AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status
  OR OLD.delivery_rating IS DISTINCT FROM NEW.delivery_rating OR OLD.delivery_review_comment IS DISTINCT FROM NEW.delivery_review_comment) THEN
  INSERT INTO public.vendor_store_reviews(vendor_id,user_id,order_id,rating,comment)
  SELECT DISTINCT p.vendor_id,NEW.user_id,NEW.id,NEW.delivery_rating,NEW.delivery_review_comment
  FROM public.order_items i JOIN public.products p ON p.id=i.product_id WHERE i.order_id=NEW.id AND p.vendor_id IS NOT NULL
  ON CONFLICT(order_id,vendor_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,updated_at=now();
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.persist_order_reviews() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER persist_order_reviews AFTER INSERT OR UPDATE OF status,product_rating,product_review_comment,delivery_rating,delivery_review_comment
 ON public.orders FOR EACH ROW EXECUTE FUNCTION public.persist_order_reviews();

-- Receipt feedback concerns the store's fulfilment experience, not the quality
-- of every product in a parcel. Keep it out of product star averages.
CREATE FUNCTION public.persist_handover_store_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.rating IS NOT NULL AND NEW.customer_confirmed_at IS NOT NULL THEN
  INSERT INTO public.vendor_store_reviews(vendor_id,user_id,order_id,rating,comment)
  SELECT d.vendor_id,o.user_id,o.id,NEW.rating,NEW.review FROM public.deliveries d
  JOIN public.orders o ON o.id=d.order_id WHERE d.id=NEW.delivery_id AND d.customer_id=o.user_id AND d.vendor_id IS NOT NULL
  ON CONFLICT(order_id,vendor_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,updated_at=now();
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.persist_handover_store_review() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER persist_handover_store_review AFTER INSERT OR UPDATE OF rating,review,customer_confirmed_at ON public.delivery_handover
 FOR EACH ROW EXECUTE FUNCTION public.persist_handover_store_review();

CREATE FUNCTION public.submit_order_review(p_order_id uuid,p_product_rating integer DEFAULT NULL,p_delivery_rating integer DEFAULT NULL,
 p_product_comment text DEFAULT NULL,p_delivery_comment text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved public.orders;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 SELECT * INTO saved FROM public.orders WHERE id=p_order_id AND user_id=auth.uid() FOR UPDATE;
 IF saved.id IS NULL OR saved.status<>'delivered' THEN RAISE EXCEPTION 'Your delivered order is required'; END IF;
 IF (p_product_rating IS NULL AND p_delivery_rating IS NULL) OR p_product_rating NOT BETWEEN 1 AND 5
 OR p_delivery_rating NOT BETWEEN 1 AND 5 OR length(COALESCE(p_product_comment,''))>5000
 OR length(COALESCE(p_delivery_comment,''))>5000 THEN RAISE EXCEPTION 'Choose 1-5 stars and a review under 5000 characters'; END IF;
 UPDATE public.orders SET
  product_rating=COALESCE(p_product_rating,product_rating),delivery_rating=COALESCE(p_delivery_rating,delivery_rating),
  product_review_comment=CASE WHEN p_product_rating IS NULL THEN product_review_comment ELSE NULLIF(trim(p_product_comment),'') END,
  delivery_review_comment=CASE WHEN p_delivery_rating IS NULL THEN delivery_review_comment ELSE NULLIF(trim(p_delivery_comment),'') END,
  rated_at=now() WHERE id=p_order_id;
 RETURN jsonb_build_object('saved',true);
END $$;
REVOKE ALL ON FUNCTION public.submit_order_review(uuid,integer,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_order_review(uuid,integer,integer,text,text) TO authenticated;

-- Recover already-saved feedback, preserving a customer's explicit product review.
INSERT INTO public.product_reviews(product_id,user_id,rating,comment,is_verified_purchase,source_order_id)
 SELECT DISTINCT ON(i.product_id,o.user_id) i.product_id,o.user_id,o.product_rating,o.product_review_comment,true,o.id
 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
 WHERE o.status='delivered' AND o.product_rating BETWEEN 1 AND 5 AND i.product_id IS NOT NULL
 ORDER BY i.product_id,o.user_id,o.rated_at DESC NULLS LAST,o.created_at DESC
 ON CONFLICT(product_id,user_id) DO NOTHING;
INSERT INTO public.vendor_store_reviews(vendor_id,user_id,order_id,rating,comment)
 SELECT DISTINCT p.vendor_id,o.user_id,o.id,o.delivery_rating,o.delivery_review_comment
 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id JOIN public.products p ON p.id=i.product_id
 WHERE o.status='delivered' AND o.delivery_rating BETWEEN 1 AND 5 AND p.vendor_id IS NOT NULL
 ON CONFLICT(order_id,vendor_id) DO NOTHING;
INSERT INTO public.vendor_store_reviews(vendor_id,user_id,order_id,rating,comment)
 SELECT DISTINCT ON(d.order_id,d.vendor_id) d.vendor_id,o.user_id,o.id,h.rating,h.review
 FROM public.delivery_handover h JOIN public.deliveries d ON d.id=h.delivery_id JOIN public.orders o ON o.id=d.order_id
 WHERE h.customer_confirmed_at IS NOT NULL AND h.rating BETWEEN 1 AND 5 AND d.vendor_id IS NOT NULL AND d.customer_id=o.user_id
 ORDER BY d.order_id,d.vendor_id,h.customer_confirmed_at DESC
 ON CONFLICT(order_id,vendor_id) DO NOTHING;
UPDATE public.products p SET rating=r.average_rating,review_count=r.review_count
 FROM (SELECT product_id,avg(rating) average_rating,count(*) review_count
       FROM public.product_reviews GROUP BY product_id) r WHERE p.id=r.product_id;
NOTIFY pgrst,'reload schema';
COMMIT;
