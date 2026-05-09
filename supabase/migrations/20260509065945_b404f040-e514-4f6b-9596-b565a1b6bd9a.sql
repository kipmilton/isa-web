
CREATE TABLE IF NOT EXISTS public.user_facecards (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  summary text,
  interests text[],
  recent_topics text[],
  message_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_facecards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own facecard" ON public.user_facecards;
CREATE POLICY "Users view own facecard"
  ON public.user_facecards FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins view all facecards" ON public.user_facecards;
CREATE POLICY "Admins view all facecards"
  ON public.user_facecards FOR SELECT
  USING (public.is_admin_actor(auth.uid()));

-- service role bypasses RLS so edge functions can upsert freely

-- Ensure we can upsert PesaPal IPN id from edge fn
INSERT INTO public.app_settings (key, value)
VALUES ('pesapal_ipn_id', '')
ON CONFLICT (key) DO NOTHING;
