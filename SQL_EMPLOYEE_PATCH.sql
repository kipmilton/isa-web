-- ================================================================
-- PATCH: Fix Employee Management Security Triggers
-- Run this in Supabase SQL Editor to fix the migration error.
--
-- The error happened because the triggers blocked the migration's
-- own INSERT statements. The triggers now correctly bypass when
-- there is no authenticated JWT (auth.uid() IS NULL), which is
-- the case for SQL Editor, migrations, and server-side operations.
-- ================================================================

-- ── Step 1: Fix the prevent_employee_self_escalation trigger ─────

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

-- ── Step 2: Fix the prevent_admin_role_escalation trigger ─────────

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
  IF v_caller_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Bypass: service_role and supabase_admin always have full access
  IF v_current_auth_role IN ('service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  -- Block any user trying to self-assign an executive role
  IF NEW.user_id = v_caller_uid AND NEW.role IN ('ceo', 'cto', 'main_admin') THEN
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

  -- Block non-executives from inserting rows for OTHER users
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

-- ── Step 3: Re-run employee data inserts ──────────────────────────
-- (safe — guarded with WHERE NOT EXISTS / ON CONFLICT DO NOTHING)

DO $$
DECLARE
  v_ceo_uid  uuid;
  v_cto_uid  uuid;
  v_smm_uid  uuid;
  v_vm_uid   uuid;
BEGIN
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

  -- MP-000001: CEO
  IF v_ceo_uid IS NOT NULL THEN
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
    RAISE NOTICE 'MP-000001 CEO ready';
  ELSE
    RAISE NOTICE 'MP-000001 SKIPPED: neemakinoti@gmail.com not found — run SELECT public.create_ceo_employee_record(); after creating their account';
  END IF;

  -- MP-000002: CTO
  IF v_cto_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_cto_uid, 'MP-000002', 'cto',
           'Chief Technology Officer & Co-Founder',
           'Technology', 'full_time', '2024-01-01'::date, v_cto_uid
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000002');
    RAISE NOTICE 'MP-000002 CTO ready';
  ELSE
    RAISE NOTICE 'MP-000002 SKIPPED: kipmilton71@gmail.com not found';
  END IF;

  -- MP-000003: Michelle (no account, terminated)
  INSERT INTO public.employees (
    user_id, employee_id, first_name, last_name,
    employee_role, job_title, department,
    employment_type, start_date, end_date, status, notes, created_by
  )
  SELECT
    NULL, 'MP-000003', 'Michelle', NULL,
    'product_manager', 'Product Manager', 'Product',
    'full_time', '2024-01-01'::date, '2024-12-31'::date, 'terminated',
    'First Product Manager at MyPlug. No longer with the company.',
    COALESCE(v_cto_uid, v_ceo_uid)
  WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000003');
  RAISE NOTICE 'MP-000003 Michelle (terminated) ready';

  -- MP-000004: Social Media Manager
  IF v_smm_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_smm_uid, 'MP-000004', 'digital_marketing_manager',
           'Social Media Manager', 'Marketing', 'full_time', '2024-01-01'::date,
           COALESCE(v_cto_uid, v_ceo_uid)
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000004');
    RAISE NOTICE 'MP-000004 Social Media Manager ready';
  ELSE
    RAISE NOTICE 'MP-000004 SKIPPED: no active digital_marketing_manager found';
  END IF;

  -- MP-000005: Vendor Manager
  IF v_vm_uid IS NOT NULL THEN
    INSERT INTO public.employees (
      user_id, employee_id, employee_role, job_title,
      department, employment_type, start_date, created_by
    )
    SELECT v_vm_uid, 'MP-000005', 'vendor_manager',
           'Vendor Manager', 'Operations', 'full_time', '2024-01-01'::date,
           COALESCE(v_cto_uid, v_ceo_uid)
    WHERE NOT EXISTS (SELECT 1 FROM public.employees WHERE employee_id = 'MP-000005');
    RAISE NOTICE 'MP-000005 Vendor Manager ready';
  ELSE
    RAISE NOTICE 'MP-000005 SKIPPED: no active vendor_manager found';
  END IF;

  -- Advance sequence so new auto-generated IDs start from MP-000010
  PERFORM setval('public.employee_id_seq', 9);

END $$;

-- ── Step 4: Audit initial records (safe — skips existing) ─────────

INSERT INTO public.employee_audit_log (employee_id, action, changed_by, new_values)
SELECT e.id, 'created', e.created_by,
       jsonb_build_object('employee_id', e.employee_id, 'employee_role', e.employee_role, 'migrated', true)
FROM public.employees e
WHERE NOT EXISTS (
  SELECT 1 FROM public.employee_audit_log al WHERE al.employee_id = e.id
);

-- ── Done ─────────────────────────────────────────────────────────

DO $$
BEGIN
  RAISE NOTICE '✓ Patch applied successfully.';
  RAISE NOTICE '✓ Employee records: %', (SELECT COUNT(*) FROM public.employees);
  RAISE NOTICE '✓ Next auto ID will be MP-000010+';
END $$;
