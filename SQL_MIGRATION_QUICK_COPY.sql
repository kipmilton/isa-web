-- ================================================================
-- QUICK COPY: SQL Migration for Vendor Admin & Social Media Admin
-- Copy this entire file and execute in Supabase SQL Editor
-- ================================================================

-- Update admin_roles constraint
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

-- Orders RLS Policies
DROP POLICY IF EXISTS "Vendor admins can manage orders" ON public.orders;
CREATE POLICY "Vendor admins can manage orders" ON public.orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Vendor admins can update order status" ON public.orders;
CREATE POLICY "Vendor admins can update order status" ON public.orders FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Returns RLS Policies
DROP POLICY IF EXISTS "Vendor admins can view all returns" ON public.order_returns;
CREATE POLICY "Vendor admins can view all returns" ON public.order_returns FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Vendor admins can update returns" ON public.order_returns;
CREATE POLICY "Vendor admins can update returns" ON public.order_returns FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Order Status History RLS Policies
DROP POLICY IF EXISTS "Admins can view order status history" ON public.order_status_history;
CREATE POLICY "Admins can view order status history" ON public.order_status_history FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Admins can insert order status history" ON public.order_status_history;
CREATE POLICY "Admins can insert order status history" ON public.order_status_history FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Support Tickets RLS Policies
DROP POLICY IF EXISTS "Vendor admins can view all tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can view all tickets" ON public.support_tickets FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Vendor admins can update tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can update tickets" ON public.support_tickets FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Training Modules RLS Policies
DROP POLICY IF EXISTS "Vendor admins can view training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can view training modules" ON public.training_modules FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin') AND ar.is_active = true AND ar.is_suspended = false) OR is_active = true
);

DROP POLICY IF EXISTS "Vendor admins can edit training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can edit training modules" ON public.training_modules FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Vendor admins can insert training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can insert training modules" ON public.training_modules FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Vendor Guidelines RLS Policies
DROP POLICY IF EXISTS "Vendor admins can view guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can view guidelines" ON public.vendor_guidelines FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false) OR (is_active = true AND EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.user_type = 'vendor'))
);

DROP POLICY IF EXISTS "Vendor admins can update guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can update guidelines" ON public.vendor_guidelines FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Vendor admins can insert guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can insert guidelines" ON public.vendor_guidelines FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Style Quiz RLS Policies
DROP POLICY IF EXISTS "Marketing managers can view all quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can view all quiz questions" ON public.style_quiz_questions FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false) OR is_active = true
);

DROP POLICY IF EXISTS "Marketing managers can edit quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can edit quiz questions" ON public.style_quiz_questions FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Marketing managers can insert quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can insert quiz questions" ON public.style_quiz_questions FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Trending Posts RLS Policies
DROP POLICY IF EXISTS "Marketing managers can view trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can view trending posts" ON public.trending_posts FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false) OR true
);

DROP POLICY IF EXISTS "Marketing managers can update trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can update trending posts" ON public.trending_posts FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Marketing managers can insert trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can insert trending posts" ON public.trending_posts FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

DROP POLICY IF EXISTS "Marketing managers can delete trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can delete trending posts" ON public.trending_posts FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Support Responses Table
CREATE TABLE IF NOT EXISTS public.support_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  support_ticket_id uuid REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  responder_id uuid REFERENCES auth.users(id),
  response_text text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.support_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view support responses" ON public.support_responses FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false) OR EXISTS (SELECT 1 FROM public.support_tickets st WHERE st.id = support_ticket_id AND st.user_id = auth.uid())
);

CREATE POLICY "Admins can create support responses" ON public.support_responses FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager') AND ar.is_active = true AND ar.is_suspended = false)
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_admin_roles_vendor_admin ON public.admin_roles(user_id, role) WHERE role IN ('vendor_admin', 'digital_marketing_manager') AND is_active = true AND is_suspended = false;
