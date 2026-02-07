-- Drop problematic policies that cause infinite recursion
DROP POLICY IF EXISTS "Admins can manage all reviews" ON public.homepage_reviews;
DROP POLICY IF EXISTS "Main admins can manage all admin roles v2" ON public.admin_roles;

-- Create a security definer function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin_for_reviews()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = auth.uid()
    AND is_active = true
    AND (is_suspended = false OR is_suspended IS NULL)
  );
$$;

-- Create a security definer function to check if user is main admin
CREATE OR REPLACE FUNCTION public.is_main_admin_for_roles()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role = 'main_admin'
    AND ar.is_active = true
    AND (ar.is_suspended = false OR ar.is_suspended IS NULL)
  );
$$;

-- Recreate policies using the security definer functions
CREATE POLICY "Admins can manage all reviews" 
ON public.homepage_reviews
FOR ALL
USING (public.is_admin_for_reviews())
WITH CHECK (public.is_admin_for_reviews());

CREATE POLICY "Main admins can manage all admin roles" 
ON public.admin_roles
FOR ALL
USING (public.is_main_admin_for_roles())
WITH CHECK (public.is_main_admin_for_roles());