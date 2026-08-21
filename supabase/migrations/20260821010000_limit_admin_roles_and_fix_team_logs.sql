-- Keep only the active admin roles MyPlug uses:
-- cto, ceo, vendor_manager, digital_marketing_manager.
-- This preserves the current linked users for those roles and removes unused
-- admin-role assignments without deleting auth users or historical employees.

BEGIN;

-- Normalize legacy CTO dashboard rows before tightening the role constraint.
UPDATE public.admin_roles ar
SET role = 'cto',
    updated_at = now()
WHERE ar.role = 'main_admin'
  AND EXISTS (
    SELECT 1
    FROM public.employees e
    WHERE e.user_id = ar.user_id
      AND e.employee_role = 'cto'
      AND e.status = 'active'
  );

-- Remove unused admin dashboard roles.
DELETE FROM public.admin_roles
WHERE role NOT IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager');

-- Only these roles should be mirrored from employees into admin_roles.
CREATE OR REPLACE FUNCTION public.admin_capable_role(_role text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT _role IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager');
$$;

-- Tighten admin_roles to the active role set.
ALTER TABLE public.admin_roles
DROP CONSTRAINT IF EXISTS admin_roles_role_check;

ALTER TABLE public.admin_roles
ADD CONSTRAINT admin_roles_role_check
CHECK (role IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager'));

-- Keep admin_roles linked to the current active employee records.
CREATE OR REPLACE FUNCTION public.sync_employee_admin_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_active boolean;
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_active := NEW.status = 'active' AND public.admin_capable_role(NEW.employee_role);

  IF v_active THEN
    IF EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = NEW.user_id) THEN
      UPDATE public.admin_roles
         SET role = NEW.employee_role,
             is_active = true,
             is_suspended = false,
             updated_at = now()
       WHERE user_id = NEW.user_id;
    ELSE
      INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password, created_by)
      VALUES (NEW.user_id, NEW.employee_role, true, false, false, NEW.created_by);
    END IF;
  ELSE
    UPDATE public.admin_roles
       SET is_active = false,
           is_suspended = (NEW.status = 'suspended'),
           updated_at = now()
     WHERE user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

-- Resync the four active linked users from employees into admin_roles.
UPDATE public.admin_roles ar
SET role = e.employee_role,
    is_active = true,
    is_suspended = false,
    updated_at = now()
FROM public.employees e
WHERE e.user_id = ar.user_id
  AND e.user_id IS NOT NULL
  AND e.status = 'active'
  AND e.employee_role IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager');

INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password)
SELECT e.user_id, e.employee_role, true, false, false
FROM public.employees e
WHERE e.user_id IS NOT NULL
  AND e.status = 'active'
  AND e.employee_role IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager')
  AND NOT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = e.user_id
  );

-- Effective role lookup should use the same active role set.
CREATE OR REPLACE FUNCTION public.get_effective_admin_role(_user_id uuid DEFAULT auth.uid())
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (
      SELECT e.employee_role
      FROM public.employees e
      WHERE e.user_id = _user_id
        AND e.status = 'active'
        AND public.admin_capable_role(e.employee_role)
      ORDER BY e.created_at
      LIMIT 1
    ),
    (
      SELECT a.role
      FROM public.admin_roles a
      WHERE a.user_id = _user_id
        AND a.is_active = true
        AND (a.is_suspended = false OR a.is_suspended IS NULL)
        AND a.role IN ('cto', 'ceo', 'vendor_manager', 'digital_marketing_manager')
      LIMIT 1
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_employees(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.get_effective_admin_role(_user_id) IN ('cto', 'ceo');
$$;

GRANT EXECUTE ON FUNCTION public.get_effective_admin_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_capable_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_employees(uuid) TO authenticated;

-- Team Performance: executives need to read vendor manager and marketing logs.
DROP POLICY IF EXISTS "vm logs admin read" ON public.vendor_manager_logs;
CREATE POLICY "vm logs admin read" ON public.vendor_manager_logs
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_effective_admin_role(auth.uid()) IN ('cto', 'ceo')
  );

DROP POLICY IF EXISTS "mc logs admin read" ON public.marketing_content_logs;
CREATE POLICY "mc logs admin read" ON public.marketing_content_logs
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_effective_admin_role(auth.uid()) IN ('cto', 'ceo')
  );

DROP POLICY IF EXISTS "mcamp logs admin read" ON public.marketing_campaign_logs;
CREATE POLICY "mcamp logs admin read" ON public.marketing_campaign_logs
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_effective_admin_role(auth.uid()) IN ('cto', 'ceo')
  );

COMMIT;
