-- Fix RLS policies for vendor_manager_logs, marketing_content_logs, and marketing_campaign_logs
-- Allow all active admin and employee roles in admin_roles to view logs.

-- 1. vendor_manager_logs
DROP POLICY IF EXISTS "vm logs owner all" ON public.vendor_manager_logs;
DROP POLICY IF EXISTS "vm logs admin read" ON public.vendor_manager_logs;

CREATE POLICY "vm logs owner all" ON public.vendor_manager_logs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "vm logs admin read" ON public.vendor_manager_logs
  FOR SELECT TO authenticated
  USING (
    public.is_admin_active(auth.uid()) 
    OR auth.uid() = user_id
  );

-- 2. marketing_content_logs
DROP POLICY IF EXISTS "mc logs owner all" ON public.marketing_content_logs;
DROP POLICY IF EXISTS "mc logs admin read" ON public.marketing_content_logs;

CREATE POLICY "mc logs owner all" ON public.marketing_content_logs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "mc logs admin read" ON public.marketing_content_logs
  FOR SELECT TO authenticated
  USING (
    public.is_admin_active(auth.uid()) 
    OR auth.uid() = user_id
  );

-- 3. marketing_campaign_logs
DROP POLICY IF EXISTS "mcamp logs owner all" ON public.marketing_campaign_logs;
DROP POLICY IF EXISTS "mcamp logs admin read" ON public.marketing_campaign_logs;

CREATE POLICY "mcamp logs owner all" ON public.marketing_campaign_logs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "mcamp logs admin read" ON public.marketing_campaign_logs
  FOR SELECT TO authenticated
  USING (
    public.is_admin_active(auth.uid()) 
    OR auth.uid() = user_id
  );
