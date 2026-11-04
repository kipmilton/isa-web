BEGIN;
-- These legacy definer RPCs bypass table RLS; payment status must come from
-- provider-verified Edge reconciliation, never a caller-supplied status string.
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname=ANY(ARRAY[
 'handle_pesapal_webhook','anonymize_user_data','create_admin_user','reset_admin_password',
 'toggle_admin_suspension','enable_customer_premium','disable_customer_premium',
 'get_vendor_applications_with_emails','debug_admin_roles','cleanup_old_imports',
 'cleanup_old_security_records','log_admin_activity','log_audit_event','log_security_event',
 'record_delivery_booking_history']) LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',r.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',r.signature);
 END LOOP;
END $$;

-- A caller may export only their own data; never accept a bare user UUID as authority.
CREATE OR REPLACE FUNCTION public.get_user_data_export(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN RAISE EXCEPTION 'Own account required'; END IF;
 RETURN jsonb_build_object('export_date',now(),
  'profile',(SELECT to_jsonb(p) FROM public.profiles p WHERE p.id=p_user_id),
  'orders',COALESCE((SELECT jsonb_agg(to_jsonb(o)) FROM public.orders o WHERE o.user_id=p_user_id),'[]'::jsonb),
  'consent_records',COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM public.user_consent c WHERE c.user_id=p_user_id),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.get_user_data_export(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_user_data_export(uuid) TO authenticated;

-- Vendors must not inject items into other customers' unpaid orders.
CREATE POLICY order_items_owned_checkout_insert ON public.order_items AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_id AND o.user_id=auth.uid()) OR public.is_admin_actor(auth.uid()));
CREATE POLICY conversations_private_read ON public.conversations AS RESTRICTIVE FOR SELECT TO anon,authenticated
USING(auth.uid() IS NOT NULL AND (user_id=auth.uid() OR public.is_admin_actor(auth.uid())));
CREATE POLICY conversations_private_insert ON public.conversations AS RESTRICTIVE FOR INSERT TO anon,authenticated
WITH CHECK(auth.uid() IS NOT NULL AND user_id=auth.uid());
CREATE POLICY conversations_private_update ON public.conversations AS RESTRICTIVE FOR UPDATE TO anon,authenticated
USING(auth.uid() IS NOT NULL AND user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
NOTIFY pgrst,'reload schema';
COMMIT;
