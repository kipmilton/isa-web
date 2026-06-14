ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS access_status text NOT NULL DEFAULT 'active'
  CHECK (access_status IN ('active','waitlisted'));

CREATE INDEX IF NOT EXISTS profiles_access_status_idx ON public.profiles(access_status);

CREATE TABLE IF NOT EXISTS public.customer_waitlist_surveys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  categories text[] NOT NULL DEFAULT '{}',
  expected_solution text,
  fulfillment_preference text,
  exciting_feature text,
  additional_thoughts text,
  completed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.customer_waitlist_surveys TO authenticated;
GRANT ALL ON public.customer_waitlist_surveys TO service_role;

ALTER TABLE public.customer_waitlist_surveys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own survey"
  ON public.customer_waitlist_surveys FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own survey"
  ON public.customer_waitlist_surveys FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own survey"
  ON public.customer_waitlist_surveys FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all surveys"
  ON public.customer_waitlist_surveys FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
