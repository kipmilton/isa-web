-- ============================================================
-- Add role-based access for Vendor Admin and Social Media Admin
-- This migration grants access to:
-- - Vendor Admin (vendor_admin): Orders, Returns, Training, Support Tickets, Vendor Guidelines
-- - Social Media Admin (digital_marketing_manager): Style Quiz, Customer Support, Trending Posts
-- Both roles can now reset passwords via settings
-- ============================================================

-- ============================================================
-- PART 1: Update admin_roles table constraint to include new roles
-- ============================================================

-- First, let's check if the constraint exists and update it
-- We need to allow the new admin roles
ALTER TABLE public.admin_roles 
DROP CONSTRAINT IF EXISTS admin_roles_role_check;

ALTER TABLE public.admin_roles
ADD CONSTRAINT admin_roles_role_check CHECK (role IN (
  'main_admin',
  'vendor_approver',
  'product_approver',
  'vendor_admin',
  'customer_service_admin',
  'order_admin',
  'vendor_manager',
  'digital_marketing_manager'
));

-- ============================================================
-- PART 2: Update/Add RLS Policies for Orders Table
-- ============================================================

-- Allow vendor_admin to view and update all orders
DROP POLICY IF EXISTS "Vendor admins can manage orders" ON public.orders;
CREATE POLICY "Vendor admins can manage orders" ON public.orders
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to update order status
DROP POLICY IF EXISTS "Vendor admins can update order status" ON public.orders;
CREATE POLICY "Vendor admins can update order status" ON public.orders
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 3: Update/Add RLS Policies for Order Returns Table
-- ============================================================

-- Allow vendor_admin to view all returns
DROP POLICY IF EXISTS "Vendor admins can view all returns" ON public.order_returns;
CREATE POLICY "Vendor admins can view all returns" ON public.order_returns
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to update return status
DROP POLICY IF EXISTS "Vendor admins can update returns" ON public.order_returns;
CREATE POLICY "Vendor admins can update returns" ON public.order_returns
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 4: Update/Add RLS Policies for Order Status History Table
-- ============================================================

-- Allow vendor_admin to view order status history
DROP POLICY IF EXISTS "Admins can view order status history" ON public.order_status_history;
CREATE POLICY "Admins can view order status history" ON public.order_status_history
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to create order status history records
DROP POLICY IF EXISTS "Admins can insert order status history" ON public.order_status_history;
CREATE POLICY "Admins can insert order status history" ON public.order_status_history
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 5: Update/Add RLS Policies for Support Tickets Table
-- ============================================================

-- Allow vendor_admin to view all support tickets
DROP POLICY IF EXISTS "Vendor admins can view all tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can view all tickets" ON public.support_tickets
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to update support tickets (respond to them)
DROP POLICY IF EXISTS "Vendor admins can update tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can update tickets" ON public.support_tickets
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 6: Update/Add RLS Policies for Training Modules Table
-- ============================================================

-- Allow vendor_admin to view training modules
DROP POLICY IF EXISTS "Vendor admins can view training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can view training modules" ON public.training_modules
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR is_active = true
);

-- Allow vendor_admin to edit training modules
DROP POLICY IF EXISTS "Vendor admins can edit training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can edit training modules" ON public.training_modules
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to insert training modules
DROP POLICY IF EXISTS "Vendor admins can insert training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can insert training modules" ON public.training_modules
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 7: Update/Add RLS Policies for Vendor Guidelines Table
-- ============================================================

-- Allow vendor_admin to view and edit vendor guidelines
DROP POLICY IF EXISTS "Vendor admins can view guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can view guidelines" ON public.vendor_guidelines
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR (
    is_active = true AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.user_type = 'vendor'
    )
  )
);

-- Allow vendor_admin to update vendor guidelines
DROP POLICY IF EXISTS "Vendor admins can update guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can update guidelines" ON public.vendor_guidelines
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow vendor_admin to insert vendor guidelines
DROP POLICY IF EXISTS "Vendor admins can insert guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can insert guidelines" ON public.vendor_guidelines
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 8: Update/Add RLS Policies for Style Quiz Questions Table
-- ============================================================

-- Allow digital_marketing_manager to view all quiz questions
DROP POLICY IF EXISTS "Marketing managers can view all quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can view all quiz questions" ON public.style_quiz_questions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR is_active = true
);

-- Allow digital_marketing_manager to edit quiz questions
DROP POLICY IF EXISTS "Marketing managers can edit quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can edit quiz questions" ON public.style_quiz_questions
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow digital_marketing_manager to insert quiz questions
DROP POLICY IF EXISTS "Marketing managers can insert quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can insert quiz questions" ON public.style_quiz_questions
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 9: Update/Add RLS Policies for Trending Posts Table
-- ============================================================

-- Allow digital_marketing_manager to view all trending posts
DROP POLICY IF EXISTS "Marketing managers can view trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can view trending posts" ON public.trending_posts
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR true  -- Public can see trending posts
);

-- Allow digital_marketing_manager to update trending posts
DROP POLICY IF EXISTS "Marketing managers can update trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can update trending posts" ON public.trending_posts
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow digital_marketing_manager to insert trending posts
DROP POLICY IF EXISTS "Marketing managers can insert trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can insert trending posts" ON public.trending_posts
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Allow digital_marketing_manager to delete trending posts
DROP POLICY IF EXISTS "Marketing managers can delete trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can delete trending posts" ON public.trending_posts
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 10: Add support table for customer support messages (if not exists)
-- Used by AdminCustomerSupport component
-- ============================================================

CREATE TABLE IF NOT EXISTS public.support_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  support_ticket_id uuid REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  responder_id uuid REFERENCES auth.users(id),
  response_text text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.support_responses ENABLE ROW LEVEL SECURITY;

-- Allow admins to view support responses
CREATE POLICY "Admins can view support responses" ON public.support_responses
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR
  EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.id = support_ticket_id AND st.user_id = auth.uid()
  )
);

-- Allow admins to create support responses
CREATE POLICY "Admins can create support responses" ON public.support_responses
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- NOTES FOR IMPLEMENTATION
-- ============================================================
-- 1. Password reset functionality is already available in PasswordResetDialog component
--    both vendor_admin and digital_marketing_manager can use it via the Settings section
--
-- 2. Ensure the frontend AdminDashboard and AdminSidebar components are updated with:
--    - vendor_admin role permissions: orders, returns, training, tickets, vendor_guidelines, settings
--    - digital_marketing_manager role permissions: style-quiz, customer-support, trending-posts, settings
--
-- 3. The RLS policies above allow:
--    - Vendor Admin to manage orders, returns, support tickets, training modules, and vendor guidelines
--    - Social Media Admin to manage style quiz questions, trending posts, and customer support
--    - Both can reset passwords via the Settings section
--
-- 4. All policy checks include is_active and is_suspended flags to ensure suspended admins cannot access data
--
-- 5. Create indexes for better query performance:
CREATE INDEX IF NOT EXISTS idx_admin_roles_vendor_admin ON public.admin_roles(user_id, role)
  WHERE role IN ('vendor_admin', 'digital_marketing_manager') AND is_active = true AND is_suspended = false;

-- ============================================================
-- END OF MIGRATION
-- ============================================================
