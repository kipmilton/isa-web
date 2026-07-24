
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS training_skipped BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS training_skipped_at TIMESTAMPTZ;

ALTER TABLE public.training_modules
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS training_modules_updated_at ON public.training_modules;
CREATE TRIGGER training_modules_updated_at BEFORE UPDATE ON public.training_modules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_training_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.training_modules(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, module_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_training_progress TO authenticated;
GRANT ALL ON public.user_training_progress TO service_role;
ALTER TABLE public.user_training_progress ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_training_progress' AND policyname='utp_select_own') THEN
    CREATE POLICY utp_select_own ON public.user_training_progress FOR SELECT USING (auth.uid() = user_id); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_training_progress' AND policyname='utp_insert_own') THEN
    CREATE POLICY utp_insert_own ON public.user_training_progress FOR INSERT WITH CHECK (auth.uid() = user_id); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_training_progress' AND policyname='utp_update_own') THEN
    CREATE POLICY utp_update_own ON public.user_training_progress FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id); END IF;
END $$;
DROP TRIGGER IF EXISTS user_training_progress_updated_at ON public.user_training_progress;
CREATE TRIGGER user_training_progress_updated_at BEFORE UPDATE ON public.user_training_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX IF NOT EXISTS idx_utp_user ON public.user_training_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_utp_module ON public.user_training_progress(module_id);

INSERT INTO public.training_modules (title, description, module_order, duration_minutes, is_active)
SELECT * FROM (VALUES
  ('Getting Started as a Vendor','Set up your vendor account and profile on MyPlug.',1,10,TRUE),
  ('Product Management Essentials','Add, edit and manage your product listings effectively.',2,12,TRUE),
  ('Pricing & Inventory Management','Optimize pricing, manage stock and avoid stockouts.',3,8,TRUE),
  ('Order Fulfillment Best Practices','Fulfill orders quickly and reliably every time.',4,10,TRUE),
  ('Customer Service Excellence','Handle customer questions and feedback like a pro.',5,9,TRUE),
  ('Financial Management','Track earnings, understand fees and manage payouts.',6,8,TRUE)
) AS v(title, description, module_order, duration_minutes, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.training_modules LIMIT 1);
