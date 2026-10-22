-- Fix Admin RLS policy on vendor_pickup_locations
-- The previous policy checked has_role(auth.uid(), 'admin') which fails for administrators
-- who have system admin roles (e.g., ceo, cto, vendor_manager) or profiles.user_type='admin'.
-- Using public.is_admin_actor(auth.uid()) aligns with the rest of the administrative platform.

DROP POLICY IF EXISTS "Admins manage all pickup locations" ON public.vendor_pickup_locations;
CREATE POLICY "Admins manage all pickup locations"
  ON public.vendor_pickup_locations
  FOR ALL TO authenticated
  USING (public.is_admin_actor(auth.uid()) OR has_role(auth.uid(), 'admin'::text))
  WITH CHECK (public.is_admin_actor(auth.uid()) OR has_role(auth.uid(), 'admin'::text));

NOTIFY pgrst, 'reload schema';
