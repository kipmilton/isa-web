-- Migration: Fix Admin Product Approval Permissions & Category Normalization

-- 1. Fix RLS policies on public.products so admins can update any product
DROP POLICY IF EXISTS "Admins can update all products" ON public.products;
DROP POLICY IF EXISTS "Admins can manage all products" ON public.products;

CREATE POLICY "Admins can update all products"
ON public.products
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'super_admin')
  )
  OR EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE admin_roles.user_id = auth.uid()
    AND admin_roles.is_active = true
    AND (admin_roles.is_suspended = false OR admin_roles.is_suspended IS NULL)
  )
  OR EXISTS (
    SELECT 1 FROM public.employees
    WHERE employees.user_id = auth.uid()
    AND employees.status = 'active'
  )
  OR (auth.uid() = vendor_id)
)
WITH CHECK (true);

-- 2. Allow admins to insert/delete in product_images and product_attributes
DROP POLICY IF EXISTS "Admins can manage product images" ON public.product_images;
CREATE POLICY "Admins can manage product images"
ON public.product_images
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'super_admin')
  )
  OR EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE admin_roles.user_id = auth.uid()
    AND admin_roles.is_active = true
  )
  OR EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id
    AND p.vendor_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Admins can manage product attributes" ON public.product_attributes;
CREATE POLICY "Admins can manage product attributes"
ON public.product_attributes
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('admin', 'super_admin')
  )
  OR EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE admin_roles.user_id = auth.uid()
    AND admin_roles.is_active = true
  )
  OR EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_attributes.product_id
    AND p.vendor_id = auth.uid()
  )
);

-- 3. Atomic SECURITY DEFINER RPC to update product as admin
CREATE OR REPLACE FUNCTION public.admin_update_product(
  p_product_id uuid,
  p_updates jsonb,
  p_auto_approve boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated record;
  v_user_role text;
BEGIN
  -- Verify caller is admin
  SELECT role INTO v_user_role FROM public.profiles WHERE id = auth.uid();
  IF v_user_role NOT IN ('admin', 'super_admin') AND NOT EXISTS (
    SELECT 1 FROM public.admin_roles WHERE user_id = auth.uid() AND is_active = true
  ) AND NOT EXISTS (
    SELECT 1 FROM public.employees WHERE user_id = auth.uid() AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Not authorized as admin to update products';
  END IF;

  UPDATE public.products
  SET
    name = COALESCE(p_updates->>'name', name),
    description = COALESCE(p_updates->>'description', description),
    price = COALESCE((p_updates->>'price')::numeric, price),
    original_price = (p_updates->>'original_price')::numeric,
    stock_quantity = COALESCE((p_updates->>'stock_quantity')::integer, stock_quantity),
    brand = p_updates->>'brand',
    brand_level = COALESCE(p_updates->>'brand_level', brand_level),
    sku = COALESCE(p_updates->>'sku', sku),
    category = COALESCE(p_updates->>'category', category),
    main_category = COALESCE(p_updates->>'main_category', main_category),
    subcategory = p_updates->>'subcategory',
    sub_subcategory = p_updates->>'sub_subcategory',
    tags = CASE WHEN p_updates ? 'tags' THEN ARRAY(SELECT jsonb_array_elements_text(p_updates->'tags')) ELSE tags END,
    main_image = COALESCE(p_updates->>'main_image', main_image),
    images = CASE WHEN p_updates ? 'images' THEN ARRAY(SELECT jsonb_array_elements_text(p_updates->'images')) ELSE images END,
    specifications = COALESCE(p_updates->'specifications', specifications),
    status = CASE WHEN p_auto_approve THEN 'approved' ELSE COALESCE(p_updates->>'status', status) END,
    is_active = CASE WHEN p_auto_approve THEN true ELSE COALESCE((p_updates->>'is_active')::boolean, is_active) END,
    rejection_reason = CASE WHEN p_auto_approve THEN NULL ELSE p_updates->>'rejection_reason' END,
    updated_at = now()
  WHERE id = p_product_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found', p_product_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_updated.id,
    'status', v_updated.status,
    'is_active', v_updated.is_active,
    'category', v_updated.category,
    'main_category', v_updated.main_category,
    'subcategory', v_updated.subcategory
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_product(uuid, jsonb, boolean) TO authenticated, service_role;

-- 4. Atomic SECURITY DEFINER RPC to approve a product with category normalization
CREATE OR REPLACE FUNCTION public.admin_approve_product(
  p_product_id uuid,
  p_category text DEFAULT NULL,
  p_main_category text DEFAULT NULL,
  p_subcategory text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated record;
  v_user_role text;
  v_cat text;
  v_main_cat text;
  v_subcat text;
BEGIN
  -- Verify caller is admin
  SELECT role INTO v_user_role FROM public.profiles WHERE id = auth.uid();
  IF v_user_role NOT IN ('admin', 'super_admin') AND NOT EXISTS (
    SELECT 1 FROM public.admin_roles WHERE user_id = auth.uid() AND is_active = true
  ) AND NOT EXISTS (
    SELECT 1 FROM public.employees WHERE user_id = auth.uid() AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Not authorized as admin to approve products';
  END IF;

  SELECT category, main_category, subcategory INTO v_cat, v_main_cat, v_subcat
  FROM public.products WHERE id = p_product_id;

  -- Normalization fallback: if category is a known tech tag, normalize to Electronics
  IF p_main_category IS NOT NULL AND p_main_category <> '' THEN
    v_main_cat := p_main_category;
    v_cat := p_main_category;
  ELSIF v_cat IN ('Accessories', 'AirPods', 'Mac', 'iPhone', 'iPad', 'Apple Watch', 'Display', 'Smartphones', 'Tablets', 'Laptops', 'Audio') THEN
    v_subcat := COALESCE(p_subcategory, v_cat);
    v_main_cat := 'Electronics';
    v_cat := 'Electronics';
  END IF;

  IF p_subcategory IS NOT NULL AND p_subcategory <> '' THEN
    v_subcat := p_subcategory;
  END IF;

  UPDATE public.products
  SET 
    status = 'approved',
    is_active = true,
    rejection_reason = NULL,
    category = COALESCE(v_cat, category),
    main_category = COALESCE(v_main_cat, main_category),
    subcategory = COALESCE(v_subcat, subcategory),
    updated_at = now()
  WHERE id = p_product_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found', p_product_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_updated.id,
    'status', v_updated.status,
    'is_active', v_updated.is_active,
    'category', v_updated.category,
    'main_category', v_updated.main_category,
    'subcategory', v_updated.subcategory
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_approve_product(uuid, text, text, text) TO authenticated, service_role;

-- 5. Auto-fix existing products with WooCommerce category tags
UPDATE public.products
SET 
  subcategory = CASE WHEN subcategory IS NULL OR subcategory = '' THEN category ELSE subcategory END,
  category = 'Electronics',
  main_category = 'Electronics',
  updated_at = now()
WHERE category IN ('Accessories', 'AirPods', 'Mac', 'iPhone', 'iPad', 'Apple Watch', 'Display');

-- Overloads supporting non-prefixed parameter names
CREATE OR REPLACE FUNCTION public.admin_update_product(
  product_id uuid,
  payload jsonb,
  auto_approve boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT public.admin_update_product(product_id, payload, auto_approve);
$$;

CREATE OR REPLACE FUNCTION public.admin_approve_product(
  product_id uuid,
  category text DEFAULT NULL,
  main_category text DEFAULT NULL,
  subcategory text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT public.admin_approve_product(product_id, category, main_category, subcategory);
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_product(uuid, jsonb, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_approve_product(uuid, text, text, text) TO authenticated, service_role;
