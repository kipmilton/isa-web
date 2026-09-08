-- Create promotions table for home dashboard banner promotions
CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  images TEXT[] NOT NULL DEFAULT '{}',
  product_ids UUID[] DEFAULT '{}',
  vendor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  badge_text TEXT DEFAULT 'Weekend deal',
  button_text TEXT DEFAULT 'Shop now',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;

-- Allow public read access to active promotions
DROP POLICY IF EXISTS "Public can view active promotions" ON public.promotions;
CREATE POLICY "Public can view active promotions"
  ON public.promotions
  FOR SELECT
  USING (true);

-- Allow authenticated admins to manage promotions
DROP POLICY IF EXISTS "Admins can manage promotions" ON public.promotions;
CREATE POLICY "Admins can manage promotions"
  ON public.promotions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles
      WHERE admin_roles.user_id = auth.uid()
      AND admin_roles.is_active = true
      AND (admin_roles.is_suspended IS NULL OR admin_roles.is_suspended = false)
    )
    OR
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.user_type = 'admin'
    )
  );

-- Sample initial promotion data
INSERT INTO public.promotions (title, description, badge_text, button_text, images, is_active, sort_order)
VALUES (
  '20% off swimwear this week only',
  'Upgrade your summer wardrobe with premium swimwear sets, quick-dry shorts, and beach accessories.',
  'Weekend deal',
  'Shop now',
  ARRAY[
    'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1590402494682-cd3fb53b1f70?auto=format&fit=crop&w=600&q=80'
  ],
  true,
  0
)
ON CONFLICT DO NOTHING;
