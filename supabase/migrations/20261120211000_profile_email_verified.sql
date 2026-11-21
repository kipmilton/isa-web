-- Track real email verification state independently of Supabase Auth's Confirm Email toggle.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

-- Backfill existing profiles created before this migration so existing users/vendors aren't re-prompted.
UPDATE public.profiles
SET email_verified = true,
    email_verified_at = coalesce(email_verified_at, created_at, now())
WHERE email_verified = false;

CREATE OR REPLACE FUNCTION public.mark_my_email_verified()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.profiles
  SET email_verified = true,
      email_verified_at = now()
  WHERE id = auth.uid();
END $$;

REVOKE ALL ON FUNCTION public.mark_my_email_verified() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_my_email_verified() TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
