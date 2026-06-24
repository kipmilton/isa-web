
-- =========================
-- Employee targets config
-- =========================
CREATE TABLE public.employee_targets_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 3),
  metric_key text NOT NULL,
  target_value numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, month, metric_key)
);
GRANT SELECT ON public.employee_targets_config TO authenticated;
GRANT ALL ON public.employee_targets_config TO service_role;
ALTER TABLE public.employee_targets_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "targets readable by authenticated" ON public.employee_targets_config
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "targets writable by main admin" ON public.employee_targets_config
  FOR ALL TO authenticated
  USING (public.has_admin_role(auth.uid(), 'main_admin'))
  WITH CHECK (public.has_admin_role(auth.uid(), 'main_admin'));

INSERT INTO public.employee_targets_config (role, month, metric_key, target_value) VALUES
  ('vendor_manager', 1, 'onboarded', 10),
  ('vendor_manager', 2, 'onboarded', 15),
  ('vendor_manager', 3, 'onboarded', 15),
  ('vendor_manager', 1, 'outreach', 120),
  ('vendor_manager', 2, 'outreach', 150),
  ('vendor_manager', 3, 'outreach', 180),
  ('digital_marketing_manager', 1, 'signups', 500),
  ('digital_marketing_manager', 2, 'signups', 1000),
  ('digital_marketing_manager', 3, 'signups', 2000),
  ('digital_marketing_manager', 1, 'content', 20),
  ('digital_marketing_manager', 2, 'content', 30),
  ('digital_marketing_manager', 3, 'content', 40),
  ('digital_marketing_manager', 1, 'campaigns', 2),
  ('digital_marketing_manager', 2, 'campaigns', 3),
  ('digital_marketing_manager', 3, 'campaigns', 4),
  ('digital_marketing_manager', 1, 'reach', 50000),
  ('digital_marketing_manager', 2, 'reach', 120000),
  ('digital_marketing_manager', 3, 'reach', 300000),
  ('digital_marketing_manager', 1, 'engagement_rate', 3),
  ('digital_marketing_manager', 2, 'engagement_rate', 4),
  ('digital_marketing_manager', 3, 'engagement_rate', 5),
  ('digital_marketing_manager', 1, 'leads', 100),
  ('digital_marketing_manager', 2, 'leads', 250),
  ('digital_marketing_manager', 3, 'leads', 500);

-- =========================
-- Vendor manager logs
-- =========================
CREATE TABLE public.vendor_manager_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 3),
  brand_name text NOT NULL,
  contact_email text,
  phone text,
  outreach_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'undecided' CHECK (status IN ('undecided','accepted','refused','onboarded')),
  category text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_manager_logs TO authenticated;
GRANT ALL ON public.vendor_manager_logs TO service_role;
ALTER TABLE public.vendor_manager_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vm logs owner all" ON public.vendor_manager_logs
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "vm logs admin read" ON public.vendor_manager_logs
  FOR SELECT TO authenticated USING (public.is_admin_actor(auth.uid()));

-- =========================
-- Marketing content logs
-- =========================
CREATE TABLE public.marketing_content_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 3),
  platform text,
  content_type text,
  description text,
  published_date date,
  reach int NOT NULL DEFAULT 0,
  engagement_rate numeric NOT NULL DEFAULT 0,
  leads int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_content_logs TO authenticated;
GRANT ALL ON public.marketing_content_logs TO service_role;
ALTER TABLE public.marketing_content_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mc logs owner all" ON public.marketing_content_logs
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "mc logs admin read" ON public.marketing_content_logs
  FOR SELECT TO authenticated USING (public.is_admin_actor(auth.uid()));

-- =========================
-- Marketing campaign logs
-- =========================
CREATE TABLE public.marketing_campaign_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 3),
  name text NOT NULL,
  platform text,
  budget_kes numeric NOT NULL DEFAULT 0,
  reach int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  leads int NOT NULL DEFAULT 0,
  conversion_rate numeric NOT NULL DEFAULT 0,
  status text DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_campaign_logs TO authenticated;
GRANT ALL ON public.marketing_campaign_logs TO service_role;
ALTER TABLE public.marketing_campaign_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mcamp logs owner all" ON public.marketing_campaign_logs
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "mcamp logs admin read" ON public.marketing_campaign_logs
  FOR SELECT TO authenticated USING (public.is_admin_actor(auth.uid()));

-- =========================
-- Product comments + replies
-- =========================
CREATE TABLE public.product_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  user_id uuid NOT NULL,
  body text NOT NULL,
  original_body text,
  is_flagged boolean NOT NULL DEFAULT false,
  is_reported boolean NOT NULL DEFAULT false,
  report_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_comments TO authenticated;
GRANT ALL ON public.product_comments TO service_role;
ALTER TABLE public.product_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pc read all" ON public.product_comments FOR SELECT USING (true);
CREATE POLICY "pc insert own" ON public.product_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc update own report" ON public.product_comments
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pc admin all" ON public.product_comments
  FOR ALL TO authenticated USING (public.is_admin_actor(auth.uid())) WITH CHECK (public.is_admin_actor(auth.uid()));

CREATE TABLE public.product_comment_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.product_comments(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL,
  body text NOT NULL,
  original_body text,
  is_flagged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_comment_replies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_comment_replies TO authenticated;
GRANT ALL ON public.product_comment_replies TO service_role;
ALTER TABLE public.product_comment_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pcr read all" ON public.product_comment_replies FOR SELECT USING (true);
CREATE POLICY "pcr vendor insert own product" ON public.product_comment_replies
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = vendor_id AND EXISTS (
      SELECT 1 FROM public.product_comments c
      JOIN public.products p ON p.id = c.product_id
      WHERE c.id = comment_id AND p.vendor_id = auth.uid()
    )
  );
CREATE POLICY "pcr admin all" ON public.product_comment_replies
  FOR ALL TO authenticated USING (public.is_admin_actor(auth.uid())) WITH CHECK (public.is_admin_actor(auth.uid()));

CREATE TABLE public.comment_user_mutes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  muted_at timestamptz NOT NULL DEFAULT now(),
  reason text
);
GRANT SELECT ON public.comment_user_mutes TO authenticated;
GRANT ALL ON public.comment_user_mutes TO service_role;
ALTER TABLE public.comment_user_mutes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mute self read" ON public.comment_user_mutes
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_admin_actor(auth.uid()));
CREATE POLICY "mute admin all" ON public.comment_user_mutes
  FOR ALL TO authenticated USING (public.is_admin_actor(auth.uid())) WITH CHECK (public.is_admin_actor(auth.uid()));
