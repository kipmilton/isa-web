-- Migration: Vendor Temp Offline Mode & Increase Freemium Limit to 100

-- 1. Add is_temp_offline column to profiles table
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS is_temp_offline boolean NOT NULL DEFAULT false;

-- 2. Add temp_offline_hidden column to products table
ALTER TABLE public.products 
  ADD COLUMN IF NOT EXISTS temp_offline_hidden boolean NOT NULL DEFAULT false;

-- 3. Increase Freemium product limit from 40 to 100 in plans table
UPDATE public.plans 
SET product_limit = 100,
    features = jsonb_set(
      COALESCE(features, '[]'::jsonb),
      '{0}',
      '"100 product listings"'::jsonb
    )
WHERE slug = 'freemium';

-- Also ensure default product_limit in plans table definition defaults to 100
ALTER TABLE public.plans 
  ALTER COLUMN product_limit SET DEFAULT 100;

-- 4. Create RPC to atomically toggle vendor temp offline mode
CREATE OR REPLACE FUNCTION public.toggle_vendor_temp_offline(p_vendor_id uuid, p_offline boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  -- Verify caller is the vendor themselves or an admin
  IF auth.uid() <> p_vendor_id AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Not authorized to change store offline status';
  END IF;

  -- Update profiles table
  UPDATE public.profiles
  SET 
    is_temp_offline = p_offline,
    preferences = jsonb_set(
      COALESCE(preferences, '{}'::jsonb),
      '{is_temp_offline}',
      to_jsonb(p_offline)
    ),
    updated_at = now()
  WHERE id = p_vendor_id;

  IF p_offline THEN
    -- Turning offline: hide active products and tag them as temp_offline_hidden
    UPDATE public.products
    SET 
      is_active = false,
      temp_offline_hidden = true,
      updated_at = now()
    WHERE vendor_id = p_vendor_id AND is_active = true;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  ELSE
    -- Turning online: restore previously active products
    UPDATE public.products
    SET 
      is_active = true,
      temp_offline_hidden = false,
      updated_at = now()
    WHERE vendor_id = p_vendor_id AND temp_offline_hidden = true;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'is_temp_offline', p_offline,
    'affected_products', v_count
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_vendor_temp_offline(uuid, boolean) TO authenticated, service_role;
