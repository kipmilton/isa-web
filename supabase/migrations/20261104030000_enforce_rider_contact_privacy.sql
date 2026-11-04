-- Apply after customers use customer_deliveries_safe, including the website.
CREATE POLICY deliveries_raw_contact_admin_only ON public.deliveries AS RESTRICTIVE FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));
NOTIFY pgrst,'reload schema';
