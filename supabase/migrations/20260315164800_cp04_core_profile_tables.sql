-- CP04: core marketplace profile tables and role-scoped policies

-- Helper for role checks inside table policies.
CREATE OR REPLACE FUNCTION public.current_user_has_role(expected_role public.app_role)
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
      AND p.role = expected_role
  );
$$;

REVOKE ALL ON FUNCTION public.current_user_has_role(public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_has_role(public.app_role) TO authenticated;

COMMENT ON FUNCTION public.current_user_has_role(public.app_role)
  IS 'Returns true if auth.uid() has the given app role in public.profiles.';

CREATE TABLE IF NOT EXISTS public.hospital_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_name TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  zip TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pharmacy_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  pharmacy_name TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  zip TEXT NOT NULL DEFAULT '',
  npi TEXT NOT NULL DEFAULT '',
  accepting_new BOOLEAN NOT NULL DEFAULT true,
  hours TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.patient_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  preferred_contact TEXT NOT NULL DEFAULT 'phone',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure all role-scoped profile tables are linked to public.profiles identity.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'hospital_profiles_user_id_profiles_fkey'
      AND conrelid = 'public.hospital_profiles'::regclass
  ) THEN
    ALTER TABLE public.hospital_profiles
      ADD CONSTRAINT hospital_profiles_user_id_profiles_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pharmacy_profiles_user_id_profiles_fkey'
      AND conrelid = 'public.pharmacy_profiles'::regclass
  ) THEN
    ALTER TABLE public.pharmacy_profiles
      ADD CONSTRAINT pharmacy_profiles_user_id_profiles_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'patient_profiles_user_id_profiles_fkey'
      AND conrelid = 'public.patient_profiles'::regclass
  ) THEN
    ALTER TABLE public.patient_profiles
      ADD CONSTRAINT patient_profiles_user_id_profiles_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'afh_profiles_user_id_profiles_fkey'
      AND conrelid = 'public.afh_profiles'::regclass
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_user_id_profiles_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id) ON DELETE CASCADE;
  END IF;
END
$$;

ALTER TABLE public.hospital_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_profiles ENABLE ROW LEVEL SECURITY;

-- Hospital profile policies
DROP POLICY IF EXISTS "Hospital profiles owner/admin select" ON public.hospital_profiles;
CREATE POLICY "Hospital profiles owner/admin select"
  ON public.hospital_profiles
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_current_user_admin());

DROP POLICY IF EXISTS "Hospital users insert own profile" ON public.hospital_profiles;
CREATE POLICY "Hospital users insert own profile"
  ON public.hospital_profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (public.current_user_has_role('hospital'::public.app_role) OR public.is_current_user_admin())
  );

DROP POLICY IF EXISTS "Hospital users update own profile" ON public.hospital_profiles;
CREATE POLICY "Hospital users update own profile"
  ON public.hospital_profiles
  FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  );

-- Pharmacy profile policies
DROP POLICY IF EXISTS "Pharmacy profiles owner/admin select" ON public.pharmacy_profiles;
CREATE POLICY "Pharmacy profiles owner/admin select"
  ON public.pharmacy_profiles
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_current_user_admin());

DROP POLICY IF EXISTS "Pharmacy users insert own profile" ON public.pharmacy_profiles;
CREATE POLICY "Pharmacy users insert own profile"
  ON public.pharmacy_profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (public.current_user_has_role('pharmacy'::public.app_role) OR public.is_current_user_admin())
  );

DROP POLICY IF EXISTS "Pharmacy users update own profile" ON public.pharmacy_profiles;
CREATE POLICY "Pharmacy users update own profile"
  ON public.pharmacy_profiles
  FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  );

-- Patient profile policies
DROP POLICY IF EXISTS "Patient profiles owner/admin select" ON public.patient_profiles;
CREATE POLICY "Patient profiles owner/admin select"
  ON public.patient_profiles
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_current_user_admin());

DROP POLICY IF EXISTS "Patient users insert own profile" ON public.patient_profiles;
CREATE POLICY "Patient users insert own profile"
  ON public.patient_profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (public.current_user_has_role('patient'::public.app_role) OR public.is_current_user_admin())
  );

DROP POLICY IF EXISTS "Patient users update own profile" ON public.patient_profiles;
CREATE POLICY "Patient users update own profile"
  ON public.patient_profiles
  FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  );

-- Tighten AFH ownership policies to role-aware enforcement.
DROP POLICY IF EXISTS "Users can insert their own AFH profile" ON public.afh_profiles;
CREATE POLICY "Users can insert their own AFH profile"
  ON public.afh_profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (public.current_user_has_role('afh_owner'::public.app_role) OR public.is_current_user_admin())
  );

DROP POLICY IF EXISTS "Users can update their own AFH profile" ON public.afh_profiles;
CREATE POLICY "Users can update their own AFH profile"
  ON public.afh_profiles
  FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_current_user_admin()
  );

-- Keep signup-triggered profile creation aligned with role-scoped profile rows.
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

  IF selected_role = 'hospital'::public.app_role THEN
    INSERT INTO public.hospital_profiles (user_id, organization_name, contact_name)
    VALUES (NEW.id, selected_display_name, selected_display_name)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF selected_role = 'afh_owner'::public.app_role THEN
    INSERT INTO public.afh_profiles (user_id, name)
    VALUES (NEW.id, selected_display_name)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF selected_role = 'patient'::public.app_role THEN
    INSERT INTO public.patient_profiles (user_id, full_name)
    VALUES (NEW.id, selected_display_name)
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF selected_role = 'pharmacy'::public.app_role THEN
    INSERT INTO public.pharmacy_profiles (user_id, pharmacy_name, contact_name)
    VALUES (NEW.id, selected_display_name, selected_display_name)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user_profile() FROM PUBLIC;

-- Backfill missing role-specific profile rows for existing users.
INSERT INTO public.hospital_profiles (user_id, organization_name, contact_name)
SELECT p.user_id, p.display_name, p.display_name
FROM public.profiles p
WHERE p.role = 'hospital'::public.app_role
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.pharmacy_profiles (user_id, pharmacy_name, contact_name)
SELECT p.user_id, p.display_name, p.display_name
FROM public.profiles p
WHERE p.role = 'pharmacy'::public.app_role
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.patient_profiles (user_id, full_name)
SELECT p.user_id, p.display_name
FROM public.profiles p
WHERE p.role = 'patient'::public.app_role
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.afh_profiles (user_id, name)
SELECT p.user_id, p.display_name
FROM public.profiles p
WHERE p.role = 'afh_owner'::public.app_role
ON CONFLICT (user_id) DO NOTHING;

-- Standard updated_at trigger strategy for mutable profile tables.
SELECT public.attach_updated_at_trigger('public', 'hospital_profiles');
SELECT public.attach_updated_at_trigger('public', 'pharmacy_profiles');
SELECT public.attach_updated_at_trigger('public', 'patient_profiles');

