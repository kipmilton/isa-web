-- Keep return eligibility anchored to confirmed delivery completion and make
-- return requests visible to the same support/admin actors used by the app.
CREATE OR REPLACE FUNCTION public.return_block_reason(p_order uuid,p_item uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.orders; i public.order_items; p public.products; d public.deliveries; received timestamptz;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order;
 SELECT * INTO i FROM public.order_items WHERE id=p_item AND order_id=p_order;
 IF i.id IS NULL OR o.id IS NULL THEN RETURN 'This item is not part of the order.'; END IF;
 SELECT * INTO p FROM public.products WHERE id=i.product_id;
 IF p.return_eligible IS NOT TRUE THEN RETURN 'This item does not qualify for a return. Kindly contact support.'; END IF;
 IF coalesce(o.payment_status,'') NOT IN ('paid','completed') THEN RETURN 'Payment must be confirmed before a return can be filed. Kindly contact support.'; END IF;
 SELECT * INTO d FROM public.deliveries WHERE order_id=p_order AND vendor_id=i.vendor_id;
 IF coalesce(d.status,'')<>'delivered' AND coalesce(o.status,'') NOT IN ('delivered','completed') THEN RETURN 'The item has not been marked delivered. Kindly contact support.'; END IF;
 received:=coalesce(d.completed_at,o.return_received_at,o.actual_delivery_date::timestamp AT TIME ZONE 'Africa/Nairobi');
 IF received IS NULL OR received>now() THEN RETURN 'Delivery completion time needs confirmation. Kindly contact support.'; END IF;
 IF now()>=received+interval '24 hours' THEN RETURN 'The 24-hour return window has ended. You can contact support for help.'; END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.return_block_reason(uuid,uuid) FROM PUBLIC,anon,authenticated;

DROP POLICY IF EXISTS "Admins can view all return requests" ON public.return_requests;
DROP POLICY IF EXISTS "Admins can update all return requests" ON public.return_requests;
CREATE POLICY "Admins can view all return requests" ON public.return_requests
 FOR SELECT TO authenticated USING (coalesce(public.is_admin_actor(auth.uid()),false));
CREATE POLICY "Admins can update all return requests" ON public.return_requests
 FOR UPDATE TO authenticated
 USING (coalesce(public.is_admin_actor(auth.uid()),false))
 WITH CHECK (coalesce(public.is_admin_actor(auth.uid()),false));
