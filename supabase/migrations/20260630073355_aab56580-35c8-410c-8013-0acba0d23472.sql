CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_role text := COALESCE(auth.role(), '');
  is_admin_actor boolean := false;
BEGIN
  IF current_role IN ('service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    ) OR EXISTS (
      SELECT 1 FROM public.admin_roles
      WHERE user_id = auth.uid()
        AND is_active = true
        AND (is_suspended = false OR is_suspended IS NULL)
    ) OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND user_type = 'admin'
    ) INTO is_admin_actor;
  END IF;

  IF is_admin_actor THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'admin' OR NEW.user_type = 'admin' THEN
      RAISE EXCEPTION 'Forbidden: cannot self-assign admin role';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF (NEW.role IS DISTINCT FROM OLD.role) AND NEW.role = 'admin' THEN
      RAISE EXCEPTION 'Forbidden: cannot self-assign admin role';
    END IF;
    IF (NEW.user_type IS DISTINCT FROM OLD.user_type) AND NEW.user_type = 'admin' THEN
      RAISE EXCEPTION 'Forbidden: cannot self-assign admin user_type';
    END IF;
    IF (NEW.status IS DISTINCT FROM OLD.status) AND NEW.status IN ('approved','rejected') THEN
      RAISE EXCEPTION 'Forbidden: only admins can change approval status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;