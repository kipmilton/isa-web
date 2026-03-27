
-- Create plans table
CREATE TABLE IF NOT EXISTS public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  price_monthly numeric NOT NULL DEFAULT 0,
  price_annually numeric NOT NULL DEFAULT 0,
  product_limit integer NOT NULL DEFAULT 40,
  is_active boolean NOT NULL DEFAULT true,
  features jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Insert default plans
INSERT INTO public.plans (name, slug, price_monthly, price_annually, product_limit, features) VALUES
  ('Freemium', 'freemium', 0, 0, 40, '["Basic product listing","Email support","Order management dashboard"]'::jsonb),
  ('Starter', 'starter', 500, 5000, 100, '["100 product listings","Priority email support","Basic analytics","Order management"]'::jsonb),
  ('Pro', 'pro', 1000, 10000, 300, '["300 product listings","Priority support","Advanced analytics","Featured placement","Boosted search","Direct customer messaging"]'::jsonb),
  ('Enterprise', 'enterprise', 0, 0, -1, '["Unlimited products","Dedicated account manager","Custom integrations","API access","White-label solutions"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- Add level column to product_categories if not exists
ALTER TABLE public.product_categories ADD COLUMN IF NOT EXISTS level integer DEFAULT 1;

-- Create imported_products table for temporary import previews
CREATE TABLE IF NOT EXISTS public.imported_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  name text NOT NULL,
  description text,
  price numeric DEFAULT 0,
  stock integer DEFAULT 0,
  category text,
  subcategory text,
  sub_subcategory text,
  image_url text,
  images jsonb DEFAULT '[]'::jsonb,
  selected boolean DEFAULT false,
  source text DEFAULT 'csv',
  raw_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Add new columns to vendor_subscriptions
ALTER TABLE public.vendor_subscriptions 
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.plans(id),
  ADD COLUMN IF NOT EXISTS billing_cycle text DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS amount_paid numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS onboarded_by_admin uuid REFERENCES auth.users(id);

-- Create enterprise_contact_requests table
CREATE TABLE IF NOT EXISTS public.enterprise_contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imported_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enterprise_contact_requests ENABLE ROW LEVEL SECURITY;

-- Plans are readable by everyone
CREATE POLICY "plans_read_all" ON public.plans FOR SELECT TO authenticated USING (true);

-- Imported products: vendors can manage their own
CREATE POLICY "imported_products_vendor_crud" ON public.imported_products 
  FOR ALL TO authenticated 
  USING (vendor_id = auth.uid())
  WITH CHECK (vendor_id = auth.uid());

-- Enterprise contact requests: vendors can insert their own
CREATE POLICY "enterprise_contacts_insert" ON public.enterprise_contact_requests
  FOR INSERT TO authenticated
  WITH CHECK (vendor_id = auth.uid());

CREATE POLICY "enterprise_contacts_read_own" ON public.enterprise_contact_requests
  FOR SELECT TO authenticated
  USING (vendor_id = auth.uid());

-- Create cleanup function for old imported products (>24 hours)
CREATE OR REPLACE FUNCTION public.cleanup_old_imports()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.imported_products 
  WHERE created_at < now() - interval '24 hours';
END;
$$;
