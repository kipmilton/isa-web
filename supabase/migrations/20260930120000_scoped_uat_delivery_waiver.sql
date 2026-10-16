-- Temporary, one-order UAT waiver. No other account or product is eligible.
CREATE TABLE public.delivery_uat_waiver (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 customer_id uuid NOT NULL, product_id uuid NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '48 hours',
 order_id uuid UNIQUE REFERENCES public.orders(id)
);
ALTER TABLE public.delivery_uat_waiver ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_uat_waiver FROM anon,authenticated;
INSERT INTO public.delivery_uat_waiver(id,customer_id,product_id) VALUES(true,'2923685b-b3c5-4d92-8521-4e0b684c71d3','762e5a72-0f1e-4244-ad84-66521180fe96');
CREATE FUNCTION public.uat_delivery_waiver_eligible(p_product_id uuid,p_quantity integer) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM delivery_uat_waiver w JOIN products p ON p.id=w.product_id
 WHERE w.customer_id=auth.uid() AND w.product_id=p_product_id AND p_quantity=1
 AND p.price=1 AND p.is_active AND w.order_id IS NULL AND w.expires_at>now());
$$;
REVOKE ALL ON FUNCTION public.uat_delivery_waiver_eligible(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.uat_delivery_waiver_eligible(uuid,integer) TO authenticated;
CREATE FUNCTION public.apply_uat_delivery_waiver(p_order_id uuid) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w delivery_uat_waiver; o orders;
BEGIN
 SELECT * INTO w FROM delivery_uat_waiver WHERE customer_id=auth.uid() FOR UPDATE;
 IF w.id IS NULL OR w.expires_at<=now() THEN RAISE EXCEPTION 'Test waiver unavailable'; END IF;
 SELECT * INTO o FROM orders WHERE id=p_order_id AND user_id=auth.uid() FOR UPDATE;
 IF o.id IS NULL OR o.status<>'pending' OR coalesce(o.payment_status,'pending')<>'pending'
 OR coalesce(o.currency,'KES')<>'KES' THEN RAISE EXCEPTION 'Unpaid test order required'; END IF;
 IF w.order_id IS NOT NULL AND w.order_id<>o.id THEN RAISE EXCEPTION 'Test waiver already used'; END IF;
 IF (SELECT count(*) FROM order_items WHERE order_id=o.id)<>1 OR NOT EXISTS(
 SELECT 1 FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=o.id
 AND i.product_id=w.product_id AND i.quantity=1 AND i.unit_price=1 AND i.total_price=1 AND p.price=1)
 THEN RAISE EXCEPTION 'One KES 1 Test product required'; END IF;
 IF EXISTS(SELECT 1 FROM transactions WHERE order_id=o.id) OR EXISTS(SELECT 1 FROM payments WHERE order_id=o.id)
 THEN RAISE EXCEPTION 'Apply waiver before starting payment'; END IF;
 UPDATE orders SET delivery_fee=shipping_amount,shipping_amount=0,tax_amount=0,discount_amount=0,subtotal=1,total_amount=1 WHERE id=o.id;
 UPDATE delivery_uat_waiver SET order_id=o.id WHERE id=w.id;
 RETURN 1;
END $$;
REVOKE ALL ON FUNCTION public.apply_uat_delivery_waiver(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_uat_delivery_waiver(uuid) TO authenticated;
NOTIFY pgrst,'reload schema';
