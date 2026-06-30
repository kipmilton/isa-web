ALTER TABLE public.admin_roles DROP CONSTRAINT IF EXISTS admin_roles_role_check;
ALTER TABLE public.admin_roles ADD CONSTRAINT admin_roles_role_check
  CHECK (role = ANY (ARRAY['main_admin','vendor_approver','product_approver','order_admin','customer_support','vendor_manager','digital_marketing_manager','vendor_admin','customer_service_admin']));