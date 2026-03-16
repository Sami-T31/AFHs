-- CP03: application profile + role system

-- Core application profile table mapped 1:1 to auth user.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.profiles IS 'Application-level profile metadata and authorization role for each auth user.';
COMMENT ON COLUMN public.profiles.user_id IS 'FK to auth.users.id; one application profile per authenticated identity.';
COMMENT ON COLUMN public.profiles.role IS 'Business role used for route and data authorization decisions.';

-- Helper to safely check admin role from RLS policies.
CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND p.role = 'admin'::public.app_role
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;

COMMENT ON FUNCTION public.is_current_user_admin() IS 'Returns true when auth.uid() belongs to an admin profile.';

-- RLS policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_current_user_admin());

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = user_id OR public.is_current_user_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_current_user_admin());

-- Trigger function for profile creation on auth signup.
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role_text text;
  selected_role public.app_role;
  selected_display_name text;
BEGIN
  requested_role_text := NEW.raw_user_meta_data ->> 'requested_role';

  -- Admin role is never assignable via signup metadata; defaults to patient.
  selected_role := CASE
    WHEN requested_role_text = 'hospital' THEN 'hospital'::public.app_role
    WHEN requested_role_text = 'afh_owner' THEN 'afh_owner'::public.app_role
    WHEN requested_role_text = 'patient' THEN 'patient'::public.app_role
    WHEN requested_role_text = 'pharmacy' THEN 'pharmacy'::public.app_role
    ELSE 'patient'::public.app_role
  END;

  selected_display_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
    ''
  );

  INSERT INTO public.profiles (user_id, role, display_name)
  VALUES (NEW.id, selected_role, selected_display_name)
  ON CONFLICT (user_id) DO UPDATE
    SET role = EXCLUDED.role,
        display_name = CASE
          WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
          ELSE public.profiles.display_name
        END,
        updated_at = now();

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user_profile() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_auth_users_create_profile ON auth.users;
CREATE TRIGGER trg_auth_users_create_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

COMMENT ON FUNCTION public.handle_new_user_profile()
  IS 'Creates/updates public.profiles row when an auth.users record is inserted.';

-- Backfill existing auth users without a profile row.
-- Admin role is never assignable via backfill; defaults to patient.
INSERT INTO public.profiles (user_id, role, display_name)
SELECT
  u.id,
  CASE
    WHEN (u.raw_user_meta_data ->> 'requested_role') = 'hospital' THEN 'hospital'::public.app_role
    WHEN (u.raw_user_meta_data ->> 'requested_role') = 'afh_owner' THEN 'afh_owner'::public.app_role
    WHEN (u.raw_user_meta_data ->> 'requested_role') = 'patient' THEN 'patient'::public.app_role
    WHEN (u.raw_user_meta_data ->> 'requested_role') = 'pharmacy' THEN 'pharmacy'::public.app_role
    ELSE 'patient'::public.app_role
  END,
  COALESCE(
    NULLIF(u.raw_user_meta_data ->> 'display_name', ''),
    NULLIF(u.raw_user_meta_data ->> 'name', ''),
    ''
  ) AS display_name
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL;

-- Standardize updated_at trigger strategy from CP01.
SELECT public.attach_updated_at_trigger('public', 'profiles');

