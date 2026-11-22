-- Allow verified admins to permanently delete a customer account from the Admin Dashboard.
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

CREATE OR REPLACE FUNCTION public.admin_delete_customer(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_admin boolean := false;
  v_target record;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT (
    public.is_admin_actor(v_caller)
    OR EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = v_caller
        AND ar.is_active = true
        AND coalesce(ar.is_suspended, false) = false
    )
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.user_id = v_caller
        AND e.status = 'active'
    )
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Only active admins can delete customer accounts' USING ERRCODE = '42501';
  END IF;

  IF p_user_id IS NULL OR p_user_id = v_caller THEN
    RAISE EXCEPTION 'Invalid target user' USING ERRCODE = '42501';
  END IF;

  SELECT id, user_type, role INTO v_target
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found';
  END IF;

  IF v_target.user_type IS DISTINCT FROM 'customer'
     OR coalesce(v_target.role, 'customer') IN ('admin', 'super_admin')
     OR EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = p_user_id)
     OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Only customer accounts can be deleted with this action' USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_customer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_customer(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
