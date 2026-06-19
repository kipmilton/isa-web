-- Fix admin access to waitlist survey data.
-- The previous policy depended on a role helper that is not reliably populated,
-- so admins could still be blocked from reading survey submissions.

DROP POLICY IF EXISTS "Admins can read all surveys" ON public.customer_waitlist_surveys;

CREATE POLICY "Admins can read all surveys"
  ON public.customer_waitlist_surveys
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid()
        AND ar.is_active = true
    )
  );
