-- Use the same active admin identity as orders and returns for the ticket inbox.
DROP POLICY IF EXISTS support_tickets_active_admin_read ON public.support_tickets;
CREATE POLICY support_tickets_active_admin_read ON public.support_tickets
FOR SELECT TO authenticated USING (public.is_admin_actor(auth.uid()));
DROP POLICY IF EXISTS support_tickets_active_admin_update ON public.support_tickets;
CREATE POLICY support_tickets_active_admin_update ON public.support_tickets
FOR UPDATE TO authenticated USING (public.is_admin_actor(auth.uid()))
WITH CHECK (public.is_admin_actor(auth.uid()));
