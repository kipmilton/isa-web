BEGIN;
-- Owner-executed projection deliberately exposes only public storefront fields.
-- preferences can contain bank/payout data: never project that document wholesale.
CREATE VIEW public.public_vendor_profiles WITH(security_barrier=true) AS
 SELECT id,first_name,last_name,company,brand_name,logo_url,avatar_url,county,store_description,is_temp_offline,
 jsonb_build_object('store_description',store_description,'is_temp_offline',is_temp_offline) AS preferences
 FROM public.profiles WHERE user_type='vendor' AND status='approved' AND vendor_account_status='active';
REVOKE ALL ON public.public_vendor_profiles FROM PUBLIC;
GRANT SELECT ON public.public_vendor_profiles TO anon,authenticated;
CREATE POLICY profiles_private_read ON public.profiles AS RESTRICTIVE FOR SELECT TO anon,authenticated
USING(auth.uid() IS NOT NULL AND (id=auth.uid() OR public.is_admin_actor(auth.uid())));
NOTIFY pgrst,'reload schema';
COMMIT;
