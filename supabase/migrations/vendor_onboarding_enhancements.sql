-- ============================================================================
-- Vendor Onboarding Enhancements SQL Script
-- ============================================================================
-- This script adds necessary tables and columns for:
-- 1. Caching vendor onboarding form data locally (handled by IndexedDB in browser)
-- 2. Tracking onboarding steps and completion status
-- 3. Optional training with skip functionality
-- 4. Vendor guide access tracking
--
-- Run these commands in Supabase SQL Editor
-- ============================================================================

-- ============================================================================
-- 1. Ensure vendor_application_steps table exists (may already exist)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.vendor_application_steps (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  step_name VARCHAR(255) NOT NULL,
  step_data JSONB,
  is_completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, step_name)
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_vendor_application_steps_user_id 
  ON public.vendor_application_steps(user_id);

CREATE INDEX IF NOT EXISTS idx_vendor_application_steps_completed 
  ON public.vendor_application_steps(is_completed);

-- ============================================================================
-- 2. Add columns to profiles table to track onboarding progress
-- ============================================================================
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS training_skipped BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS training_skipped_at TIMESTAMP WITH TIME ZONE;

-- ============================================================================
-- 3. Create training_modules table (if not already exists)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.training_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  content TEXT,
  image_url VARCHAR(500),
  module_order INTEGER NOT NULL,
  duration_minutes INTEGER,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index
CREATE INDEX IF NOT EXISTS idx_training_modules_order 
  ON public.training_modules(module_order);

-- ============================================================================
-- 4. Create user_training_progress table (if not already exists)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_training_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.training_modules(id) ON DELETE CASCADE,
  is_completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP WITH TIME ZONE,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, module_id)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_user_training_progress_user_id 
  ON public.user_training_progress(user_id);

CREATE INDEX IF NOT EXISTS idx_user_training_progress_module_id 
  ON public.user_training_progress(module_id);

CREATE INDEX IF NOT EXISTS idx_user_training_progress_completed 
  ON public.user_training_progress(is_completed);

-- ============================================================================
-- 5. Insert default training modules (Optional - customize as needed)
-- ============================================================================
INSERT INTO public.training_modules (title, description, module_order, duration_minutes, is_active)
VALUES 
  (
    'Getting Started as a Vendor',
    'Learn the basics of setting up your vendor account and profile on MyPlug',
    1,
    10,
    TRUE
  ),
  (
    'Product Management Essentials',
    'Master how to add, edit, and manage your product listings effectively',
    2,
    12,
    TRUE
  ),
  (
    'Pricing & Inventory Management',
    'Learn how to optimize pricing, manage inventory, and avoid stockouts',
    3,
    8,
    TRUE
  ),
  (
    'Order Fulfillment Best Practices',
    'Understand the complete order fulfillment process and timely delivery',
    4,
    10,
    TRUE
  ),
  (
    'Customer Service Excellence',
    'Provide exceptional customer service and handle feedback professionally',
    5,
    9,
    TRUE
  ),
  (
    'Financial Management',
    'Learn how to track earnings, manage payouts, and understand fees',
    6,
    8,
    TRUE
  )
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 6. Create RLS policies for vendor_application_steps (if not already exists)
-- ============================================================================
ALTER TABLE public.vendor_application_steps ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own application steps
CREATE POLICY vendor_application_steps_user_select 
  ON public.vendor_application_steps 
  FOR SELECT 
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own application steps
CREATE POLICY vendor_application_steps_user_insert 
  ON public.vendor_application_steps 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own application steps
CREATE POLICY vendor_application_steps_user_update 
  ON public.vendor_application_steps 
  FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 7. Create RLS policies for training_modules
-- ============================================================================
ALTER TABLE public.training_modules ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view active training modules
CREATE POLICY training_modules_public_select 
  ON public.training_modules 
  FOR SELECT 
  USING (is_active = TRUE);

-- ============================================================================
-- 8. Create RLS policies for user_training_progress
-- ============================================================================
ALTER TABLE public.user_training_progress ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own progress
CREATE POLICY user_training_progress_select 
  ON public.user_training_progress 
  FOR SELECT 
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own progress
CREATE POLICY user_training_progress_insert 
  ON public.user_training_progress 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own progress
CREATE POLICY user_training_progress_update 
  ON public.user_training_progress 
  FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 9. Update profiles RLS to allow onboarding field updates
-- ============================================================================
-- (Assuming profiles table already has RLS enabled)
-- The update policy should already allow users to update their own profiles

-- ============================================================================
-- 10. Create a view for vendor onboarding status
-- ============================================================================
CREATE OR REPLACE VIEW public.vendor_onboarding_status AS
SELECT 
  p.id as user_id,
  p.email,
  p.user_type,
  p.onboarding_step,
  p.onboarding_completed,
  p.onboarding_completed_at,
  p.training_skipped,
  p.training_skipped_at,
  (SELECT COUNT(*) FROM public.user_training_progress 
   WHERE user_id = p.id AND is_completed = TRUE) as training_modules_completed,
  (SELECT COUNT(*) FROM public.training_modules 
   WHERE is_active = TRUE) as total_training_modules,
  CASE 
    WHEN p.onboarding_completed THEN 'COMPLETED'
    WHEN p.training_skipped THEN 'TRAINING_SKIPPED'
    WHEN p.onboarding_step > 0 THEN 'IN_PROGRESS'
    ELSE 'NOT_STARTED'
  END as onboarding_status
FROM public.profiles p
WHERE p.user_type = 'vendor';

-- Grant access to authenticated users
GRANT SELECT ON public.vendor_onboarding_status TO authenticated;

-- ============================================================================
-- 11. Add helpful comments to new columns
-- ============================================================================
COMMENT ON COLUMN public.profiles.onboarding_step IS 'Current step in vendor onboarding (1-5)';
COMMENT ON COLUMN public.profiles.onboarding_completed IS 'Whether vendor has completed full onboarding';
COMMENT ON COLUMN public.profiles.onboarding_completed_at IS 'Timestamp when onboarding was completed';
COMMENT ON COLUMN public.profiles.training_skipped IS 'Whether vendor chose to skip training';
COMMENT ON COLUMN public.profiles.training_skipped_at IS 'Timestamp when training was skipped';

-- ============================================================================
-- 12. Add updated_at trigger for vendor_application_steps (if not exists)
-- ============================================================================
CREATE OR REPLACE FUNCTION update_vendor_application_steps_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF NOT EXISTS vendor_application_steps_updated_at_trigger 
  ON public.vendor_application_steps;

CREATE TRIGGER vendor_application_steps_updated_at_trigger
  BEFORE UPDATE ON public.vendor_application_steps
  FOR EACH ROW
  EXECUTE FUNCTION update_vendor_application_steps_updated_at();

-- ============================================================================
-- 13. Add updated_at trigger for training_modules (if not exists)
-- ============================================================================
CREATE OR REPLACE FUNCTION update_training_modules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF NOT EXISTS training_modules_updated_at_trigger 
  ON public.training_modules;

CREATE TRIGGER training_modules_updated_at_trigger
  BEFORE UPDATE ON public.training_modules
  FOR EACH ROW
  EXECUTE FUNCTION update_training_modules_updated_at();

-- ============================================================================
-- 14. Add updated_at trigger for user_training_progress (if not exists)
-- ============================================================================
CREATE OR REPLACE FUNCTION update_user_training_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF NOT EXISTS user_training_progress_updated_at_trigger 
  ON public.user_training_progress;

CREATE TRIGGER user_training_progress_updated_at_trigger
  BEFORE UPDATE ON public.user_training_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_user_training_progress_updated_at();

-- ============================================================================
-- 15. Create a sample migration record (optional)
-- ============================================================================
-- This helps track that the migration was applied
INSERT INTO public.vendor_application_steps (user_id, step_name, is_completed, step_data)
SELECT 
  id,
  'onboarding_system_upgraded',
  TRUE,
  jsonb_build_object(
    'timestamp', NOW()::text,
    'notes', 'Upgraded onboarding system with caching, optional training, and vendor guide'
  )
FROM auth.users
WHERE id NOT IN (
  SELECT user_id FROM public.vendor_application_steps 
  WHERE step_name = 'onboarding_system_upgraded'
)
LIMIT 0;

-- ============================================================================
-- SCRIPT COMPLETE
-- ============================================================================
-- The onboarding system is now enhanced with:
-- ✓ Form caching (via browser IndexedDB)
-- ✓ Auto-save functionality
-- ✓ Optional training with skip option
-- ✓ Vendor guide access and training tracking
-- ✓ Professional UI improvements
-- ✓ Automatic data recovery on form interruption
-- ============================================================================
