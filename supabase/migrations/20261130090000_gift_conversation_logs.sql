CREATE TABLE IF NOT EXISTS public.gift_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  platform text NOT NULL DEFAULT 'mobile_app' CHECK (platform IN ('website', 'mobile_app')),
  recipient_profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  recommendations jsonb NOT NULL DEFAULT '[]'::jsonb,
  suggestion_summary text NOT NULL DEFAULT '',
  recommendation_count integer NOT NULL DEFAULT 0 CHECK (recommendation_count >= 0),
  request_status text NOT NULL DEFAULT 'completed' CHECK (request_status IN ('completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS gift_conversations_created_at_idx
  ON public.gift_conversations (created_at DESC);
CREATE INDEX IF NOT EXISTS gift_conversations_user_created_at_idx
  ON public.gift_conversations (user_id, created_at DESC);

ALTER TABLE public.gift_conversations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gift_conversations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gift_conversations TO authenticated;

DROP POLICY IF EXISTS gift_conversations_admin_read ON public.gift_conversations;
CREATE POLICY gift_conversations_admin_read
  ON public.gift_conversations FOR SELECT TO authenticated
  USING (public.is_admin_actor(auth.uid()));

CREATE TABLE IF NOT EXISTS public.conversation_outcomes (
  conversation_id uuid PRIMARY KEY REFERENCES public.conversations(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  outcome text NOT NULL DEFAULT 'unreviewed' CHECK (outcome IN ('unreviewed', 'got_what_they_wanted', 'still_looking', 'unclear')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.conversation_outcomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.conversation_outcomes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.conversation_outcomes TO authenticated;

DROP POLICY IF EXISTS conversation_outcomes_admin_read ON public.conversation_outcomes;
CREATE POLICY conversation_outcomes_admin_read
  ON public.conversation_outcomes FOR SELECT TO authenticated
  USING (public.is_admin_actor(auth.uid()));
DROP POLICY IF EXISTS conversation_outcomes_admin_insert ON public.conversation_outcomes;
CREATE POLICY conversation_outcomes_admin_insert
  ON public.conversation_outcomes FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_actor(auth.uid()) AND admin_id = auth.uid());
DROP POLICY IF EXISTS conversation_outcomes_admin_update ON public.conversation_outcomes;
CREATE POLICY conversation_outcomes_admin_update
  ON public.conversation_outcomes FOR UPDATE TO authenticated
  USING (public.is_admin_actor(auth.uid()))
  WITH CHECK (public.is_admin_actor(auth.uid()) AND admin_id = auth.uid());
