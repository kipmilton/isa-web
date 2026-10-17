-- Use the same admin identity check as the private order SELECT guard and
-- delivery operations. Older policies use a different admin-role helper.
DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
CREATE POLICY "Admins can update orders" ON public.orders
FOR UPDATE TO authenticated
USING (COALESCE(public.is_admin_actor(auth.uid()), false))
WITH CHECK (COALESCE(public.is_admin_actor(auth.uid()), false));
