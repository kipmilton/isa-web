-- Lock down user role & status privilege escalation on public.profiles and public.user_roles.
-- 1. Whitelist valid user_type and status values at the database layer.
-- 2. Harden handle_new_user() so signup metadata can never assign admin or arbitrary roles.
-- 3. Block authenticated user tokens from changing user_type, status, or other admin-controlled columns.
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

-- 1. Normalize any invalid/tampered legacy rows before adding CHECK constraints.
UPDATE public.profiles
SET user_type = 'customer'
WHERE user_type IS NULL
   OR user_type NOT IN ('customer', 'vendor', 'admin', 'delivery');

UPDATE public.profiles
SET status = CASE
  WHEN user_type IN ('vendor', 'delivery') THEN 'pending'
  ELSE 'approved'
END
WHERE status IS NULL
   OR status NOT IN ('pending', 'approved', 'rejected', 'suspended');

-- 2. Enforce strict database-level whitelists for user_type and status.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_user_type_whitelist_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_user_type_whitelist_check
  CHECK (user_type IN ('customer', 'vendor', 'admin', 'delivery'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_status_whitelist_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_status_whitelist_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'suspended'));

-- 3. Harden handle_new_user() so self-registration can only ever create customer, vendor (pending), or delivery (pending).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_requested_type text := lower(trim(coalesce(new.raw_user_meta_data ->> 'user_type', 'customer')));
  v_safe_type text;
  v_safe_status text;
BEGIN
  IF v_requested_type IN ('vendor', 'delivery') THEN
    v_safe_type := v_requested_type;
    v_safe_status := 'pending';
  ELSE
    -- Never allow self-registration as 'admin' or arbitrary roles like 'ADMINISTRATOR'.
    v_safe_type := 'customer';
    v_safe_status := 'approved';
  END IF;

  INSERT INTO public.profiles (
    id, first_name, last_name, date_of_birth, gender, location,
    phone_number, avatar_url, company, business_type, user_type,
    status, email
  ) VALUES (
    new.id,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    CASE
      WHEN new.raw_user_meta_data ->> 'date_of_birth' IS NOT NULL
        AND trim(new.raw_user_meta_data ->> 'date_of_birth') <> ''
      THEN (new.raw_user_meta_data ->> 'date_of_birth')::date
      ELSE NULL
    END,
    new.raw_user_meta_data ->> 'gender',
    new.raw_user_meta_data ->> 'location',
    new.raw_user_meta_data ->> 'phone_number',
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'company',
    new.raw_user_meta_data ->> 'business_type',
    v_safe_type,
    v_safe_status,
    new.email
  )
  ON CONFLICT (id) DO NOTHING;

  -- Always assign only the default customer role on signup.
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN new;
END;
$function$;

-- 4. Block authenticated user tokens from changing their own role, approval status, or privileged fields.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := current_setting('role', true);
  v_is_privileged boolean := false;
BEGIN
  -- Allow server-side service_role, auth triggers (auth.uid() IS NULL), and verified active admins.
  IF v_role = 'service_role' OR v_uid IS NULL THEN
    v_is_privileged := true;
  ELSIF public.is_admin_actor(v_uid) OR public.can_review_vendor_applications() THEN
    v_is_privileged := true;
  END IF;

  IF v_is_privileged THEN
    RETURN NEW;
  END IF;

  -- Non-admin authenticated user token:
  IF TG_OP = 'INSERT' THEN
    IF NEW.id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Cannot create a profile for another user' USING ERRCODE = '42501';
    END IF;

    -- Self-registration whitelist: only customer, vendor, or delivery; never admin or bogus roles.
    IF NEW.user_type IS NULL THEN
      NEW.user_type := 'customer';
    END IF;
    IF NEW.user_type NOT IN ('customer', 'vendor', 'delivery') THEN
      RAISE EXCEPTION 'Invalid user role' USING ERRCODE = '42501';
    END IF;

    -- Vendors and delivery accounts MUST start as pending; cannot self-approve on insert.
    IF NEW.user_type IN ('vendor', 'delivery') THEN
      IF NEW.status IS NOT NULL AND NEW.status <> 'pending' THEN
        RAISE EXCEPTION 'Cannot self-approve a vendor or delivery account' USING ERRCODE = '42501';
      END IF;
      NEW.status := 'pending';
    ELSE
      NEW.status := 'approved';
    END IF;

    NEW.admin_notes := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.id IS DISTINCT FROM v_uid OR NEW.id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Users can only update their own profile' USING ERRCODE = '42501';
    END IF;
    IF NEW.user_type IS DISTINCT FROM OLD.user_type THEN
      RAISE EXCEPTION 'User token cannot change user role' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'User token cannot change account approval status' USING ERRCODE = '42501';
    END IF;
    IF NEW.vendor_account_status IS DISTINCT FROM OLD.vendor_account_status THEN
      RAISE EXCEPTION 'User token cannot change vendor account status' USING ERRCODE = '42501';
    END IF;
    IF NEW.access_status IS DISTINCT FROM OLD.access_status THEN
      RAISE EXCEPTION 'User token cannot change access status' USING ERRCODE = '42501';
    END IF;
    IF NEW.admin_notes IS DISTINCT FROM OLD.admin_notes THEN
      RAISE EXCEPTION 'User token cannot edit admin notes' USING ERRCODE = '42501';
    END IF;
    IF NEW.email_verified IS DISTINCT FROM OLD.email_verified THEN
      RAISE EXCEPTION 'User token cannot change email verification status' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_fields
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- 4b. Restrictive RLS boundary: non-admins can ONLY ever update their own profile row.
DROP POLICY IF EXISTS profiles_strict_self_or_admin_update ON public.profiles;
CREATE POLICY profiles_strict_self_or_admin_update ON public.profiles
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications())
  WITH CHECK (id = auth.uid() OR public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications());

-- 5. Defense-in-depth on public.user_roles: block normal user tokens from self-assigning any role.
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_roles_block_self_insert ON public.user_roles;
CREATE POLICY user_roles_block_self_insert ON public.user_roles
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications());

DROP POLICY IF EXISTS user_roles_block_self_update ON public.user_roles;
CREATE POLICY user_roles_block_self_update ON public.user_roles
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications())
  WITH CHECK (public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications());

DROP POLICY IF EXISTS user_roles_block_self_delete ON public.user_roles;
CREATE POLICY user_roles_block_self_delete ON public.user_roles
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.is_admin_actor(auth.uid()) OR public.can_review_vendor_applications());

NOTIFY pgrst, 'reload schema';
COMMIT;
