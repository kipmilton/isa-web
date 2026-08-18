
-- 1. Admin-capable employee roles -> admin_roles sync
CREATE OR REPLACE FUNCTION public.admin_capable_role(_role text)
RETURNS boolean
LANGUAGE sql IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT _role IN (
    'ceo','cto','main_admin','vendor_manager','digital_marketing_manager',
    'vendor_admin','order_admin','customer_service_admin','vendor_approver',
    'product_approver','product_manager'
  );
$$;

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

DROP TRIGGER IF EXISTS trg_sync_employee_admin_role ON public.employees;
CREATE TRIGGER trg_sync_employee_admin_role
AFTER INSERT OR UPDATE OF employee_role, status, user_id ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.sync_employee_admin_role();

-- 2. Backfill from existing employee records
UPDATE public.employees SET updated_at = updated_at WHERE user_id IS NOT NULL;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM public.employees WHERE user_id IS NOT NULL LOOP
    IF r.status = 'active' AND public.admin_capable_role(r.employee_role) THEN
      IF EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = r.user_id) THEN
        UPDATE public.admin_roles SET role = r.employee_role, is_active = true,
               is_suspended = false, updated_at = now() WHERE user_id = r.user_id;
      ELSE
        INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password)
        VALUES (r.user_id, r.employee_role, true, false, false);
      END IF;
    END IF;
  END LOOP;
END $$;

-- 3. Effective admin role lookup for the app
CREATE OR REPLACE FUNCTION public.get_effective_admin_role(_user_id uuid DEFAULT auth.uid())
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT e.employee_role FROM public.employees e
      WHERE e.user_id = _user_id AND e.status = 'active'
        AND public.admin_capable_role(e.employee_role)
      ORDER BY e.created_at LIMIT 1),
    (SELECT a.role FROM public.admin_roles a
      WHERE a.user_id = _user_id AND a.is_active = true
        AND (a.is_suspended = false OR a.is_suspended IS NULL)
      LIMIT 1)
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_effective_admin_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_capable_role(text) TO authenticated;

-- can_manage_employees should honour employee directory too
CREATE OR REPLACE FUNCTION public.can_manage_employees(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.get_effective_admin_role(_user_id) IN ('main_admin','ceo','cto');
$$;

-- 4. Withdrawal requests
ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS request_type text NOT NULL DEFAULT 'early',
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS withdrawals_status_check;
ALTER TABLE public.withdrawals ADD CONSTRAINT withdrawals_status_check
  CHECK (status = ANY (ARRAY['pending','approved','rejected','completed','failed']));

DROP POLICY IF EXISTS "Admins can view all withdrawals" ON public.withdrawals;
DROP POLICY IF EXISTS "Admins can update withdrawal status" ON public.withdrawals;

CREATE POLICY "Executives can view all withdrawals"
ON public.withdrawals FOR SELECT TO authenticated
USING (public.get_effective_admin_role(auth.uid()) IN ('main_admin','ceo','cto'));

CREATE POLICY "Executives can update withdrawals"
ON public.withdrawals FOR UPDATE TO authenticated
USING (public.get_effective_admin_role(auth.uid()) IN ('main_admin','ceo','cto'))
WITH CHECK (public.get_effective_admin_role(auth.uid()) IN ('main_admin','ceo','cto'));

GRANT SELECT, INSERT, UPDATE ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
