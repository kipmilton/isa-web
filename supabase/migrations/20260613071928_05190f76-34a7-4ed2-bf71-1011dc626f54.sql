
CREATE TABLE IF NOT EXISTS public.user_location_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  detected_ip TEXT,
  detected_city TEXT,
  detected_region TEXT,
  detected_country TEXT,
  source TEXT NOT NULL DEFAULT 'signup',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_location_signals_user ON public.user_location_signals(user_id);
CREATE INDEX IF NOT EXISTS idx_user_location_signals_created ON public.user_location_signals(created_at DESC);

GRANT SELECT ON public.user_location_signals TO authenticated;
GRANT ALL ON public.user_location_signals TO service_role;

ALTER TABLE public.user_location_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all location signals"
  ON public.user_location_signals
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));
