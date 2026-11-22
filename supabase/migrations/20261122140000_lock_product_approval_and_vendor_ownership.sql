-- Prevent outsiders, customers, and vendors from approving products or inserting products without approved vendor status.
-- Only verified admins (or service_role) can change product status (pending -> approved/rejected) or banned flags.
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

CREATE OR REPLACE FUNCTION public.protect_product_approval_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := current_setting('role', true);
  v_is_admin boolean := false;
  v_is_approved_vendor boolean := false;
BEGIN
  -- Allow server-side service_role and internal migrations/triggers (auth.uid() IS NULL)
  IF v_role = 'service_role' OR v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Check if caller is an active admin
  SELECT (
    public.is_admin_actor(v_uid)
    OR EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = v_uid
        AND ar.is_active = true
        AND coalesce(ar.is_suspended, false) = false
    )
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.user_id = v_uid
        AND e.status = 'active'
    )
  ) INTO v_is_admin;

  IF v_is_admin THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Only approved, active vendors can create products, and only under their own vendor_id
    SELECT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = v_uid
        AND p.user_type = 'vendor'
        AND p.status = 'approved'
        AND coalesce(p.vendor_account_status, 'active') = 'active'
    ) INTO v_is_approved_vendor;

    IF NOT v_is_approved_vendor THEN
      RAISE EXCEPTION 'Only approved active vendors can create products' USING ERRCODE = '42501';
    END IF;

    IF NEW.vendor_id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Cannot create products for another vendor' USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS NOT NULL AND NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'Only admins can approve or reject products' USING ERRCODE = '42501';
    END IF;
    NEW.status := 'pending';

    IF NEW.banned IS TRUE THEN
      RAISE EXCEPTION 'Cannot set banned flag' USING ERRCODE = '42501';
    END IF;
    NEW.banned := COALESCE(NEW.banned, false);

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.vendor_id IS DISTINCT FROM v_uid OR NEW.vendor_id IS DISTINCT FROM OLD.vendor_id THEN
      RAISE EXCEPTION 'Only admins or the owning vendor can update this product' USING ERRCODE = '42501';
    END IF;

    IF OLD.banned IS TRUE OR (NEW.banned IS DISTINCT FROM OLD.banned) THEN
      RAISE EXCEPTION 'Only admins can modify banned status' USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Only admins can change product approval status' USING ERRCODE = '42501';
    END IF;

    IF OLD.status <> 'approved' AND NEW.is_active IS TRUE AND (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
      RAISE EXCEPTION 'Pending or rejected products cannot be activated until approved by an admin' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_product_approval_fields ON public.products;
CREATE TRIGGER trg_protect_product_approval_fields
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_product_approval_fields();

NOTIFY pgrst, 'reload schema';
COMMIT;
