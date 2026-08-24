-- Secure RPC Function to check if an email exists across auth.users and profiles
-- Allows anonymous users to check if an account exists for sign-in vs sign-up flow
-- without exposing any sensitive user details or profile attributes.

CREATE OR REPLACE FUNCTION public.check_email_exists(email_to_check text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM auth.users WHERE LOWER(email) = LOWER(email_to_check)
    UNION
    SELECT 1 FROM public.profiles WHERE LOWER(email) = LOWER(email_to_check)
  );
END;
$$;

-- Grant execution permission to anonymous and authenticated users
GRANT EXECUTE ON FUNCTION public.check_email_exists(text) TO anon, authenticated;
