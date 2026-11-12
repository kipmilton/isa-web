BEGIN;

-- Product policies can consult profiles. Do not evaluate authenticated-only
-- reviewer helpers while planning an anonymous catalog request.
ALTER POLICY profiles_private_read ON public.profiles TO authenticated;

-- Retain the restrictive privacy boundary for every anonymous profile read.
DROP POLICY IF EXISTS profiles_anonymous_read_denied ON public.profiles;
CREATE POLICY profiles_anonymous_read_denied ON public.profiles
AS RESTRICTIVE FOR SELECT TO anon
USING (false);

NOTIFY pgrst, 'reload schema';
COMMIT;
