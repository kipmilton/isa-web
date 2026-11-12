BEGIN;

CREATE OR REPLACE FUNCTION public.can_review_vendor_applications()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = auth.uid() AND is_active = true
      AND COALESCE(is_suspended, false) = false
      AND role IN ('main_admin', 'vendor_approver', 'vendor_manager', 'ceo', 'cto')
  );
$$;

CREATE OR REPLACE FUNCTION public.review_vendor_application(
  application_id uuid, review_action text, review_notes text DEFAULT NULL
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE application_status text;
BEGIN
  IF NOT public.can_review_vendor_applications() THEN
    RAISE EXCEPTION 'An active vendor approval administrator is required' USING ERRCODE = '42501';
  END IF;
  IF review_action NOT IN ('approve', 'reject', 'delete', 'prepare_delete') OR review_action IS NULL THEN
    RAISE EXCEPTION 'Invalid application action';
  END IF;
  IF application_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.admin_roles WHERE user_id = application_id
  ) OR EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = application_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Administrator accounts cannot be managed as vendor applications';
  END IF;
  SELECT status INTO application_status FROM public.profiles
    WHERE id = application_id AND user_type = 'vendor' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vendor application no longer exists'; END IF;
  IF review_action IN ('delete', 'prepare_delete') THEN
    IF application_status NOT IN ('pending', 'rejected') THEN
      RAISE EXCEPTION 'Only pending or rejected applications can be deleted';
    END IF;
    IF review_action = 'prepare_delete' THEN
      -- Block new sessions before irreversible Storage API cleanup. Retrying is safe.
      UPDATE auth.users SET banned_until = '9999-12-31 00:00:00+00'::timestamptz WHERE id = application_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Authentication account no longer exists'; END IF;
      RETURN true;
    END IF;
    -- Auth deletion cascades sessions, identities and onboarding records.
    -- Storage files must first be removed through the Storage API by the Edge Function.
    IF EXISTS (SELECT 1 FROM storage.objects WHERE owner_id = application_id::text) THEN
      RAISE EXCEPTION 'Account still owns uploaded files; use the admin delete function';
    END IF;
    DELETE FROM public.profiles WHERE id = application_id;
    DELETE FROM auth.users WHERE id = application_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Authentication account no longer exists'; END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM auth.users WHERE id = application_id AND banned_until = '9999-12-31 00:00:00+00'::timestamptz) THEN
      RAISE EXCEPTION 'Account deletion is in progress. Retry Delete Account to finish';
    END IF;
    IF application_status <> 'pending' THEN
      RAISE EXCEPTION 'This application has already been reviewed. Refresh the list';
    END IF;
    UPDATE public.profiles SET status = CASE review_action WHEN 'approve' THEN 'approved' ELSE 'rejected' END,
      admin_notes = review_notes WHERE id = application_id;
    IF review_action = 'approve' THEN
      INSERT INTO public.user_roles(user_id, role, assigned_by)
      VALUES(application_id, 'vendor', auth.uid()) ON CONFLICT(user_id, role) DO NOTHING;
    ELSE
      DELETE FROM public.user_roles WHERE user_id = application_id AND role = 'vendor';
    END IF;
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.vendor_application_deletion_files(application_id uuid)
RETURNS TABLE(bucket_id text, name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.can_review_vendor_applications() THEN
    RAISE EXCEPTION 'Vendor approval administrator required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id = p.id
    WHERE p.id = application_id AND p.user_type = 'vendor' AND p.status IN ('pending', 'rejected')
      AND u.banned_until = '9999-12-31 00:00:00+00'::timestamptz
  ) THEN RAISE EXCEPTION 'Account is not prepared for deletion'; END IF;
  RETURN QUERY SELECT o.bucket_id, o.name FROM storage.objects o
    WHERE o.owner_id = application_id::text ORDER BY o.id LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.vendor_application_deletion_files(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vendor_application_deletion_files(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.can_review_vendor_applications() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_vendor_application(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_review_vendor_applications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_vendor_application(uuid, text, text) TO authenticated;

-- Preserve profile privacy while explicitly admitting vendor reviewers for vendor rows.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_private_read') THEN
    ALTER POLICY profiles_private_read ON public.profiles USING (
      auth.uid() IS NOT NULL AND (id = auth.uid() OR public.is_admin_actor(auth.uid())
        OR (user_type = 'vendor' AND public.can_review_vendor_applications()))
    );
  END IF;
END $$;
DROP POLICY IF EXISTS vendor_review_profiles_read ON public.profiles;
CREATE POLICY vendor_review_profiles_read ON public.profiles FOR SELECT TO authenticated
USING (user_type = 'vendor' AND public.can_review_vendor_applications());
DROP POLICY IF EXISTS vendor_review_steps_read ON public.vendor_application_steps;
CREATE POLICY vendor_review_steps_read ON public.vendor_application_steps FOR SELECT TO authenticated
USING (public.can_review_vendor_applications());
DROP POLICY IF EXISTS vendor_review_training_read ON public.user_training_progress;
CREATE POLICY vendor_review_training_read ON public.user_training_progress FOR SELECT TO authenticated
USING (public.can_review_vendor_applications());
NOTIFY pgrst, 'reload schema';
COMMIT;
