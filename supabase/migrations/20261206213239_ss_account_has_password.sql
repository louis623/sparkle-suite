CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.account_has_password()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.encrypted_password IS NOT NULL AND u.encrypted_password <> ''
  FROM auth.users AS u
  WHERE u.id = (SELECT auth.uid());
$$;

REVOKE ALL ON FUNCTION private.account_has_password() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.account_has_password()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
BEGIN ATOMIC
  SELECT COALESCE(private.account_has_password(), false);
END;

REVOKE ALL ON FUNCTION public.account_has_password() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.account_has_password() TO authenticated;
