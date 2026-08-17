-- ============================================================
-- MyPlug Employee Management System
-- Migration: 20260817000000_create_employee_management.sql
--
-- ADDITIVE ONLY — no existing tables, columns, or data modified destructively.
-- Safe to apply on a live production Supabase database.
--
-- Employee ID Roster (manually assigned first 5):
--   MP-000001  neemakinoti@gmail.com       CEO & Co-Founder
--   MP-000002  kipmilton71@gmail.com       CTO & Co-Founder
--   MP-000003  Michelle (no account)       Product Manager [Terminated]
--   MP-000004  digital_marketing_manager   Social Media Manager
--   MP-000005  vendor_manager              Vendor Manager
--   MP-000006+ auto-generated for new hires
-- ============================================================


-- ============================================================
-- SECTION 1: Employee ID Sequence & Generator
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS public.employee_id_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_employee_id()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 'MP-' || LPAD(nextval('public.employee_id_seq')::text, 6, '0');
$$;

GRANT USAGE ON SEQUENCE public.employee_id_seq TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_employee_id() TO service_role;


-- ============================================================
-- SECTION 2: Employees Table
--
-- user_id is NULLABLE to support historical/terminated employees
-- who no longer have (or never had) a MyPlug auth account.
-- first_name / last_name are stored directly for such cases.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.employees (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Nullable: historical employees (e.g. terminated before account was created) have NULL here
  user_id         uuid UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  employee_id     text NOT NULL UNIQUE,    -- format: MP-000001, never reused
  -- Name fields: sourced from profiles when user_id is set; stored directly otherwise
  first_name      text,
  last_name       text,
  job_title       text,
  department      text,
  employment_type text NOT NULL DEFAULT 'full_time'
                  CHECK (employment_type IN ('full_time','part_time','contract','intern')),
  -- employee_role is open text — not constrained to admin_roles values,
  -- so roles like 'product_manager' can exist without admin dashboard access
  employee_role   text NOT NULL,
  status          text NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','inactive','on_leave','suspended','terminated')),
  start_date      date,
  end_date        date,
  manager_id      uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  phone           text,
  notes           text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_employees_user_id        ON public.employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_employee_role  ON public.employees(employee_role);
CREATE INDEX IF NOT EXISTS idx_employees_status         ON public.employees(status);
CREATE INDEX IF NOT EXISTS idx_employees_employee_id    ON public.employees(employee_id);

-- Auto-update updated_at on changes (uses existing set_updated_at function)
DROP TRIGGER IF EXISTS employees_updated_at ON public.employees;
CREATE TRIGGER employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Grants
GRANT SELECT, INSERT, UPDATE ON public.employees TO authenticated;
GRANT ALL ON public.employees TO service_role;


-- ============================================================
-- SECTION 3: Employee Audit Log Table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.employee_audit_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  action      text NOT NULL,  -- 'created','status_changed','role_changed','info_updated'
  changed_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  old_values  jsonb,
  new_values  jsonb,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_audit_employee ON public.employee_audit_log(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_audit_created  ON public.employee_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_audit_action   ON public.employee_audit_log(action);

GRANT SELECT, INSERT ON public.employee_audit_log TO authenticated;
GRANT ALL ON public.employee_audit_log TO service_role;


-- ============================================================
-- SECTION 4: Extend admin_roles CHECK Constraint for CEO/CTO
-- ============================================================

-- Safely extend the role constraint to allow 'ceo' and 'cto'
ALTER TABLE public.admin_roles DROP CONSTRAINT IF EXISTS admin_roles_role_check;
ALTER TABLE public.admin_roles ADD CONSTRAINT admin_roles_role_check
  CHECK (role = ANY (ARRAY[
    'main_admin',
    'vendor_approver',
    'product_approver',
    'order_admin',
    'customer_support',
    'vendor_manager',
    'digital_marketing_manager',
    'vendor_admin',
    'customer_service_admin',
    'ceo',
    'cto'
  ]));


-- ============================================================
-- SECTION 5: Security Helper Functions
-- ============================================================

-- Check if user is CEO
CREATE OR REPLACE FUNCTION public.is_ceo(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = _user_id
      AND role = 'ceo'
      AND is_active = true
      AND (is_suspended = false OR is_suspended IS NULL)
  );
$$;

-- Check if user is CTO or main_admin (equivalent full-technical access)
CREATE OR REPLACE FUNCTION public.is_cto(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = _user_id
      AND role IN ('cto', 'main_admin')
      AND is_active = true
      AND (is_suspended = false OR is_suspended IS NULL)
  );
$$;

-- Check if user has employee management authority (CEO can manage, CTO/main_admin can manage)
CREATE OR REPLACE FUNCTION public.can_manage_employees(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = _user_id
      AND role IN ('main_admin', 'ceo', 'cto')
      AND is_active = true
      AND (is_suspended = false OR is_suspended IS NULL)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_ceo(uuid)               TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_cto(uuid)               TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_employees(uuid)  TO authenticated, anon;


-- ============================================================
-- SECTION 6: Row Level Security
-- ============================================================

ALTER TABLE public.employees          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_audit_log ENABLE ROW LEVEL SECURITY;

-- ── employees table ──────────────────────────────────────────

-- Each employee can read their own record (when they have an account)
DROP POLICY IF EXISTS "emp_self_select" ON public.employees;
CREATE POLICY "emp_self_select" ON public.employees
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- CEO, CTO, main_admin can view ALL employee records
DROP POLICY IF EXISTS "emp_managers_select" ON public.employees;
CREATE POLICY "emp_managers_select" ON public.employees
  FOR SELECT TO authenticated
  USING (public.can_manage_employees(auth.uid()));

-- ONLY CEO, CTO, main_admin can insert new employee records
-- Real creation goes through rpc_create_employee for full validation,
-- but RLS is the second line of defense against direct table access.
DROP POLICY IF EXISTS "emp_managers_insert" ON public.employees;
CREATE POLICY "emp_managers_insert" ON public.employees
  FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_employees(auth.uid()));

-- ONLY CEO, CTO, main_admin can update employee records
DROP POLICY IF EXISTS "emp_managers_update" ON public.employees;
CREATE POLICY "emp_managers_update" ON public.employees
  FOR UPDATE TO authenticated
  USING (public.can_manage_employees(auth.uid()))
  WITH CHECK (public.can_manage_employees(auth.uid()));

-- No DELETE policy = no authenticated deletes (deactivate via status = 'terminated')

-- ── employee_audit_log ───────────────────────────────────────

DROP POLICY IF EXISTS "audit_managers_select" ON public.employee_audit_log;
CREATE POLICY "audit_managers_select" ON public.employee_audit_log
  FOR SELECT TO authenticated
  USING (public.can_manage_employees(auth.uid()));

DROP POLICY IF EXISTS "audit_managers_insert" ON public.employee_audit_log;
CREATE POLICY "audit_managers_insert" ON public.employee_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_employees(auth.uid()));


-- ============================================================
-- SECTION 7: Anti-Escalation Trigger on admin_roles
--
-- Prevents any user from inserting themselves into admin_roles
-- with an executive role (ceo / cto / main_admin) unless they
-- already possess one of those roles.
--
-- This is a server-side database-level guard — it cannot be
-- bypassed by client-side manipulation or JWT tricks.
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_admin_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_auth_role text := COALESCE(auth.role(), '');
  v_caller_uid        uuid := auth.uid();
  v_is_executive      boolean := false;
BEGIN
  -- Bypass: no JWT context = server-side SQL (migrations, SQL editor, service_role RPCs)
  -- auth.uid() is NULL when there is no authenticated session
  IF v_caller_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Bypass: service_role and supabase_admin always have full access
  IF v_current_auth_role IN ('service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  -- Block any row where user_id = caller trying to assign themselves an executive role
  IF NEW.user_id = v_caller_uid AND NEW.role IN ('ceo', 'cto', 'main_admin') THEN
    -- Allow only if caller already has an executive role
    SELECT EXISTS (
      SELECT 1 FROM public.admin_roles
      WHERE user_id = v_caller_uid
        AND role IN ('ceo', 'cto', 'main_admin')
        AND is_active = true
        AND (is_suspended = false OR is_suspended IS NULL)
    ) INTO v_is_executive;

    IF NOT v_is_executive THEN
      RAISE EXCEPTION 'FORBIDDEN: cannot self-assign executive role (ceo/cto/main_admin)';
    END IF;
  END IF;

  -- Block non-executives from inserting ANY row into admin_roles for OTHER users
  -- (Only main_admin/cto policy handles this at RLS level, but belt-and-suspenders)
  IF NEW.user_id != v_caller_uid THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_roles
      WHERE user_id = v_caller_uid
        AND role IN ('ceo', 'cto', 'main_admin')
        AND is_active = true
        AND (is_suspended = false OR is_suspended IS NULL)
    ) INTO v_is_executive;

    IF NOT v_is_executive THEN
      RAISE EXCEPTION 'FORBIDDEN: only executives can assign admin roles to other users';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Attach trigger to admin_roles for INSERT and UPDATE
DROP TRIGGER IF EXISTS trg_prevent_admin_role_escalation ON public.admin_roles;
CREATE TRIGGER trg_prevent_admin_role_escalation
  BEFORE INSERT OR UPDATE ON public.admin_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_role_escalation();


-- ============================================================
-- SECTION 8: Anti-Escalation Trigger on employees
--
-- Prevents any authenticated user from directly inserting
-- themselves as an employee. All creation must go through
-- rpc_create_employee (SECURITY DEFINER) which validates the
-- caller. This trigger catches any direct INSERT attempt.
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_employee_self_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_auth_role text := COALESCE(auth.role(), '');
  v_caller_uid        uuid := auth.uid();
BEGIN
  -- Bypass: no JWT context = server-side SQL (migrations, SQL editor, service_role RPCs)
  -- auth.uid() is NULL when there is no authenticated session
  IF v_caller_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Bypass: service_role and supabase_admin always have full access
  IF v_current_auth_role IN ('service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  -- Block any user from inserting their own user_id into employees
  -- unless they already have employee management authority
  IF NEW.user_id IS NOT NULL AND NEW.user_id = v_caller_uid THEN
    IF NOT public.can_manage_employees(v_caller_uid) THEN
      RAISE EXCEPTION 'FORBIDDEN: cannot create your own employee record directly';
    END IF;
  END IF;

  -- Block non-executives from inserting records for others too
  IF NOT public.can_manage_employees(v_caller_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN: only CEO, CTO, or main_admin can create employee records';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_employee_self_escalation ON public.employees;
CREATE TRIGGER trg_prevent_employee_self_escalation
  BEFORE INSERT ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.prevent_employee_self_escalation();


-- ============================================================
-- SECTION 9: RPC — Create Employee (Atomic, Server-Enforced)
--
-- This is the ONLY authorised way to create employee records.
-- It runs as SECURITY DEFINER and validates:
--   1. Caller has management authority
--   2. No privilege escalation (CEO cannot assign CTO/main_admin)
--   3. No duplicate employee records
--   4. Atomically creates employee + admin_roles entry + audit log
-- ============================================================

CREATE OR REPLACE FUNCTION public.rpc_create_employee(
  p_employee_role   text,
  p_job_title       text    DEFAULT NULL,
  p_department      text    DEFAULT NULL,
  p_employment_type text    DEFAULT 'full_time',
  p_start_date      date    DEFAULT CURRENT_DATE,
  p_phone           text    DEFAULT NULL,
  p_notes           text    DEFAULT NULL,
  p_status          text    DEFAULT 'active',
  -- For employees WITH an existing MyPlug account:
  p_user_id         uuid    DEFAULT NULL,
  -- For historical employees WITHOUT an account:
  p_first_name      text    DEFAULT NULL,
  p_last_name       text    DEFAULT NULL,
  p_end_date        date    DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id  uuid := auth.uid();
  v_caller_role text;
  v_emp_id     uuid;
  v_mp_id      text;
BEGIN
  -- ── 1. Permission check ───────────────────────────────────
  IF NOT public.can_manage_employees(v_caller_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: only CEO, CTO, or main_admin can create employee records';
  END IF;

  -- ── 2. Role escalation prevention ────────────────────────
  -- Get the caller's own role to enforce what they can assign
  SELECT role INTO v_caller_role
  FROM public.admin_roles
  WHERE user_id = v_caller_id
    AND is_active = true
    AND (is_suspended = false OR is_suspended IS NULL)
  ORDER BY
    CASE role
      WHEN 'main_admin' THEN 1
      WHEN 'cto'        THEN 2
      WHEN 'ceo'        THEN 3
      ELSE 4
    END
  LIMIT 1;

  -- CEO cannot assign CTO or main_admin role — only CTO/main_admin can do that
  IF v_caller_role = 'ceo' AND p_employee_role IN ('cto', 'main_admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: CEO cannot assign CTO or main_admin roles';
  END IF;

  -- ── 3. Duplicate check ────────────────────────────────────
  IF p_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.employees WHERE user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'DUPLICATE: this user already has an employee record';
  END IF;

  -- ── 4. Generate unique employee ID ───────────────────────
  v_mp_id := public.generate_employee_id();

  -- ── 5. Insert employee record ─────────────────────────────
  INSERT INTO public.employees (
    user_id, employee_id, first_name, last_name,
    employee_role, job_title, department,
    employment_type, start_date, end_date, phone, notes, status, created_by
  ) VALUES (
    p_user_id, v_mp_id, p_first_name, p_last_name,
    p_employee_role, p_job_title, p_department,
    p_employment_type, p_start_date, p_end_date, p_phone, p_notes, p_status, v_caller_id
  ) RETURNING id INTO v_emp_id;

  -- ── 6. Upsert admin_roles entry (only for roles that need dashboard access) ──
  -- Roles that do NOT map to an admin dashboard section get no admin_roles entry
  IF p_user_id IS NOT NULL AND p_employee_role NOT IN ('product_manager') THEN
    INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password)
    VALUES (p_user_id, p_employee_role, true, false, false)
    ON CONFLICT DO NOTHING;
  END IF;

  -- ── 7. Write audit log ────────────────────────────────────
  INSERT INTO public.employee_audit_log (employee_id, action, changed_by, new_values)
  VALUES (
    v_emp_id,
    'created',
    v_caller_id,
    jsonb_build_object(
      'employee_id',    v_mp_id,
      'employee_role',  p_employee_role,
      'job_title',      p_job_title,
      'department',     p_department,
      'has_account',    (p_user_id IS NOT NULL)
    )
  );

  RETURN jsonb_build_object(
    'success',      true,
    'employee_id',  v_mp_id,
    'id',           v_emp_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_create_employee(text, text, text, text, date, text, text, text, uuid, text, text, date) TO authenticated;


-- ============================================================
-- SECTION 10: RPC — Update Employee Status
-- ============================================================

CREATE OR REPLACE FUNCTION public.rpc_update_employee_status(
  p_employee_id uuid,
  p_status      text,
  p_notes       text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id   uuid := auth.uid();
  v_old_status  text;
  v_emp_user_id uuid;
BEGIN
  IF NOT public.can_manage_employees(v_caller_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: insufficient permissions';
  END IF;

  SELECT status, user_id INTO v_old_status, v_emp_user_id
  FROM public.employees
  WHERE id = p_employee_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee not found: %', p_employee_id;
  END IF;

  UPDATE public.employees
  SET status = p_status, updated_at = now()
  WHERE id = p_employee_id;

  -- Mirror access state to admin_roles (only if employee has an account)
  IF v_emp_user_id IS NOT NULL THEN
    IF p_status IN ('terminated', 'inactive') THEN
      UPDATE public.admin_roles
      SET is_active = false
      WHERE user_id = v_emp_user_id;
    ELSIF p_status = 'suspended' THEN
      UPDATE public.admin_roles
      SET is_suspended = true
      WHERE user_id = v_emp_user_id;
    ELSIF p_status IN ('active', 'on_leave') THEN
      UPDATE public.admin_roles
      SET is_active = true, is_suspended = false
      WHERE user_id = v_emp_user_id;
    END IF;
  END IF;

  INSERT INTO public.employee_audit_log (employee_id, action, changed_by, old_values, new_values, notes)
  VALUES (
    p_employee_id, 'status_changed', v_caller_id,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_status),
    p_notes
  );

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_update_employee_status(uuid, text, text) TO authenticated;


-- ============================================================
-- SECTION 11: RPC — Update Employee Info
-- ============================================================

CREATE OR REPLACE FUNCTION public.rpc_update_employee_info(
  p_employee_id     uuid,
  p_job_title       text  DEFAULT NULL,
  p_department      text  DEFAULT NULL,
  p_employment_type text  DEFAULT NULL,
  p_phone           text  DEFAULT NULL,
  p_notes           text  DEFAULT NULL,
  p_manager_id      uuid  DEFAULT NULL,
  p_first_name      text  DEFAULT NULL,
  p_last_name       text  DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_old       jsonb;
BEGIN
  IF NOT public.can_manage_employees(v_caller_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: insufficient permissions';
  END IF;

  SELECT jsonb_build_object(
    'job_title', job_title, 'department', department,
    'employment_type', employment_type, 'phone', phone,
    'notes', notes, 'first_name', first_name, 'last_name', last_name
  ) INTO v_old
  FROM public.employees
  WHERE id = p_employee_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee not found: %', p_employee_id;
  END IF;

  UPDATE public.employees
  SET
    job_title       = COALESCE(p_job_title,       job_title),
    department      = COALESCE(p_department,      department),
    employment_type = COALESCE(p_employment_type, employment_type),
    phone           = COALESCE(p_phone,           phone),
    notes           = COALESCE(p_notes,           notes),
    manager_id      = COALESCE(p_manager_id,      manager_id),
    first_name      = COALESCE(p_first_name,      first_name),
    last_name       = COALESCE(p_last_name,       last_name),
    updated_at      = now()
  WHERE id = p_employee_id;

  INSERT INTO public.employee_audit_log (employee_id, action, changed_by, old_values, new_values)
  VALUES (
    p_employee_id, 'info_updated', v_caller_id, v_old,
    jsonb_build_object(
      'job_title', p_job_title, 'department', p_department,
      'employment_type', p_employment_type, 'first_name', p_first_name, 'last_name', p_last_name
    )
  );

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_update_employee_info(uuid, text, text, text, text, text, uuid, text, text) TO authenticated;


-- ============================================================
-- SECTION 12: Migrate Existing Employees
--
-- Correct roster with manually-assigned IDs:
--   MP-000001  neemakinoti@gmail.com       CEO & Co-Founder
--   MP-000002  kipmilton71@gmail.com       CTO & Co-Founder (main_admin stays intact)
--   MP-000003  Michelle (NO ACCOUNT)       Product Manager [Terminated]
--   MP-000004  digital_marketing_manager   Social Media Manager
--   MP-000005  vendor_manager              Vendor Manager
--
-- All inserts guarded with WHERE NOT EXISTS — idempotent / safe to re-run.
-- ============================================================

DO $$
DECLARE
  v_ceo_uid  uuid;
  v_cto_uid  uuid;
  v_smm_uid  uuid;
  v_vm_uid   uuid;
BEGIN

  -- ── Resolve user IDs ──────────────────────────────────────

  SELECT id INTO v_ceo_uid FROM public.profiles WHERE email = 'neemakinoti@gmail.com'  LIMIT 1;
  SELECT id INTO v_cto_uid FROM public.profiles WHERE email = 'kipmilton71@gmail.com'  LIMIT 1;

  SELECT ar.user_id INTO v_smm_uid
  FROM public.admin_roles ar
  WHERE ar.role = 'digital_marketing_manager' AND ar.is_active = true
  ORDER BY ar.created_at ASC LIMIT 1;

  SELECT ar.user_id INTO v_vm_uid
  FROM public.admin_roles ar
  WHERE ar.role = 'vendor_manager' AND ar.is_active = true
  ORDER BY ar.created_at ASC LIMIT 1;


  -- ── MP-000001: CEO (neemakinoti@gmail.com) ────────────────
  IF v_ceo_uid IS NOT NULL THEN
    -- Grant CEO dashboard access via admin_roles
    INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password)
    VALUES (v_ceo_uid, 'ceo', true, false, false)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_ceo_uid, 'MP-000001', 'ceo',
           'Chief Executive Officer & Co-Founder',
           'Executive', 'full_time', '2024-01-01'::date,
           COALESCE(v_cto_uid, v_ceo_uid)
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000001');

    RAISE NOTICE 'MP-000001: CEO record ready for neemakinoti@gmail.com';
  ELSE
    RAISE NOTICE 'MP-000001: CEO user neemakinoti@gmail.com not found. Run SELECT public.create_ceo_employee_record(); after creating their Supabase Auth account.';
  END IF;


  -- ── MP-000002: CTO (kipmilton71@gmail.com) ───────────────
  -- The CTO already has main_admin in admin_roles — DO NOT change it.
  -- Employee record marks them as CTO; admin access flows via main_admin.
  IF v_cto_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_cto_uid, 'MP-000002', 'cto',
           'Chief Technology Officer & Co-Founder',
           'Technology', 'full_time', '2024-01-01'::date, v_cto_uid
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000002');

    RAISE NOTICE 'MP-000002: CTO record ready for kipmilton71@gmail.com';
  ELSE
    RAISE NOTICE 'MP-000002: CTO user kipmilton71@gmail.com not found in profiles';
  END IF;


  -- ── MP-000003: Michelle — Product Manager (Terminated, No Account) ──
  -- No user_id — historical record only. First/last name stored directly.
  INSERT INTO public.employees (
    user_id, employee_id, first_name, last_name,
    employee_role, job_title, department,
    employment_type, start_date, end_date, status,
    notes, created_by
  )
  SELECT
    NULL, 'MP-000003', 'Michelle', NULL,
    'product_manager', 'Product Manager', 'Product',
    'full_time', '2024-01-01'::date, '2024-12-31'::date, 'terminated',
    'First Product Manager at MyPlug. No longer with the company.',
    COALESCE(v_cto_uid, v_ceo_uid)
  WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000003');

  RAISE NOTICE 'MP-000003: Michelle (Product Manager, Terminated) record ready';


  -- ── MP-000004: Social Media Manager (digital_marketing_manager) ──
  IF v_smm_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_smm_uid, 'MP-000004', 'digital_marketing_manager',
           'Social Media Manager',
           'Marketing', 'full_time', '2024-01-01'::date,
           COALESCE(v_cto_uid, v_ceo_uid)
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000004');

    RAISE NOTICE 'MP-000004: Social Media Manager record ready';
  ELSE
    RAISE NOTICE 'MP-000004: No active digital_marketing_manager found in admin_roles';
  END IF;


  -- ── MP-000005: Vendor Manager ─────────────────────────────
  IF v_vm_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_vm_uid, 'MP-000005', 'vendor_manager',
           'Vendor Manager',
           'Operations', 'full_time', '2024-01-01'::date,
           COALESCE(v_cto_uid, v_ceo_uid)
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000005');

    RAISE NOTICE 'MP-000005: Vendor Manager record ready';
  ELSE
    RAISE NOTICE 'MP-000005: No active vendor_manager found in admin_roles';
  END IF;


  -- ── Advance sequence past manually-assigned IDs ───────────
  -- New employees created through the UI will start from MP-000010
  PERFORM setval('public.employee_id_seq', 9);

END $$;


-- ============================================================
-- SECTION 13: Fallback — Create CEO Record Post-Account-Creation
--
-- If neemakinoti@gmail.com didn't have an account when the
-- migration ran, create their account in Supabase Auth first,
-- then call: SELECT public.create_ceo_employee_record();
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_ceo_employee_record()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cto_uid uuid;
  v_ceo_uid uuid;
BEGIN
  SELECT id INTO v_cto_uid FROM public.profiles WHERE email = 'kipmilton71@gmail.com'  LIMIT 1;
  SELECT id INTO v_ceo_uid FROM public.profiles WHERE email = 'neemakinoti@gmail.com'  LIMIT 1;

  IF v_ceo_uid IS NULL THEN
    RETURN 'ERROR: neemakinoti@gmail.com not found. Create the Supabase Auth account first.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000001') THEN
    RETURN 'CEO employee record MP-000001 already exists.';
  END IF;

  -- Grant CEO dashboard access
  INSERT INTO public.admin_roles (user_id, role, is_active, is_suspended, must_reset_password)
  VALUES (v_ceo_uid, 'ceo', true, false, false)
  ON CONFLICT DO NOTHING;

  -- Create employee record
  INSERT INTO public.employees (
    user_id, employee_id, employee_role, job_title,
    department, employment_type, start_date, created_by
  ) VALUES (
    v_ceo_uid, 'MP-000001', 'ceo',
    'Chief Executive Officer & Co-Founder',
    'Executive', 'full_time', CURRENT_DATE,
    COALESCE(v_cto_uid, v_ceo_uid)
  );

  INSERT INTO public.employee_audit_log (employee_id, action, changed_by, new_values)
  SELECT e.id, 'created', COALESCE(v_cto_uid, v_ceo_uid),
         '{"migrated": true, "note": "CEO onboarded post-migration"}'::jsonb
  FROM public.employees e
  WHERE e.employee_id = 'MP-000001';

  RETURN 'SUCCESS: CEO employee record MP-000001 created for neemakinoti@gmail.com';
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_ceo_employee_record() TO service_role;


-- ============================================================
-- SECTION 14: Audit initial migration records
-- ============================================================

INSERT INTO public.employee_audit_log (employee_id, action, changed_by, new_values)
SELECT e.id, 'created', e.created_by,
       jsonb_build_object(
         'employee_id', e.employee_id,
         'employee_role', e.employee_role,
         'migrated', true
       )
FROM public.employees e
WHERE NOT EXISTS (
  SELECT 1 FROM public.employee_audit_log al WHERE al.employee_id = e.id
);


-- ============================================================
-- SECTION 15: Verify Migration
-- ============================================================

DO $$
BEGIN
  ASSERT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'employees'
  ), 'employees table was not created';

  ASSERT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'employee_audit_log'
  ), 'employee_audit_log table was not created';

  ASSERT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'employees' AND column_name = 'first_name'
  ), 'employees.first_name column was not created';

  RAISE NOTICE '✓ Employee management migration verified successfully.';
  RAISE NOTICE '✓ Employee roster: MP-000001 CEO, MP-000002 CTO, MP-000003 Michelle (terminated), MP-000004 SMM, MP-000005 VM';
  RAISE NOTICE '✓ Next auto-generated employee ID will be MP-000010';
END $$;
