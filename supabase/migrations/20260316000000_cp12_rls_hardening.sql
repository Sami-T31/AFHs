-- CP12: security and RLS hardening across implemented tables

-- Prevent self-service admin role assignment during auth signup profile creation.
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

COMMENT ON FUNCTION public.handle_new_user_profile()
  IS 'Creates role/profile rows on signup while disallowing self-service admin role assignment.';

-- Prevent direct client insert of admin role rows unless current actor is already admin.
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      role <> 'admin'::public.app_role
      OR public.is_current_user_admin()
    )
  );

-- Guard against profile role escalation or ownership reassignment on update.
CREATE OR REPLACE FUNCTION public.set_profile_mutation_guardrails()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only admins can change profile roles';
    END IF;

    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Profile ownership cannot be reassigned by non-admin users';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.set_profile_mutation_guardrails()
  IS 'Blocks non-admin role changes and ownership reassignment for public.profiles rows.';

DROP TRIGGER IF EXISTS trg_profiles_mutation_guardrails ON public.profiles;
CREATE TRIGGER trg_profiles_mutation_guardrails
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_profile_mutation_guardrails();

-- Replace publicly readable AFH data with authenticated role-scoped policies.
DROP POLICY IF EXISTS "AFH profiles viewable by everyone" ON public.afh_profiles;
DROP POLICY IF EXISTS "Patient/hospital users can browse AFH profiles" ON public.afh_profiles;
DROP POLICY IF EXISTS "AFH owners/admin can view own AFH profile" ON public.afh_profiles;
DROP POLICY IF EXISTS "Pharmacy users/admin can view AFHs linked by prescriptions" ON public.afh_profiles;

CREATE POLICY "Patient/hospital users can browse AFH profiles"
  ON public.afh_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR public.current_user_has_role('patient'::public.app_role)
    OR public.current_user_has_role('hospital'::public.app_role)
  );

CREATE POLICY "AFH owners/admin can view own AFH profile"
  ON public.afh_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR auth.uid() = user_id
  );

CREATE POLICY "Pharmacy users/admin can view AFHs linked by prescriptions"
  ON public.afh_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('pharmacy'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.pharmacy_profiles pp
        JOIN public.prescriptions pr
          ON pr.pharmacy_profile_id = pp.id
        WHERE pp.user_id = auth.uid()
          AND pr.receiving_afh_profile_id = afh_profiles.id
      )
    )
  );

DROP POLICY IF EXISTS "AFH photos viewable by everyone" ON public.afh_photos;
DROP POLICY IF EXISTS "Patient/hospital users can browse AFH photos" ON public.afh_photos;
DROP POLICY IF EXISTS "AFH owners/admin can view own AFH photos metadata" ON public.afh_photos;
DROP POLICY IF EXISTS "Pharmacy users/admin can view AFH photos linked by prescriptions" ON public.afh_photos;

CREATE POLICY "Patient/hospital users can browse AFH photos"
  ON public.afh_photos
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR public.current_user_has_role('patient'::public.app_role)
    OR public.current_user_has_role('hospital'::public.app_role)
  );

CREATE POLICY "AFH owners/admin can view own AFH photos metadata"
  ON public.afh_photos
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = afh_photos.profile_id
        AND ap.user_id = auth.uid()
    )
  );

CREATE POLICY "Pharmacy users/admin can view AFH photos linked by prescriptions"
  ON public.afh_photos
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('pharmacy'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.pharmacy_profiles pp
        JOIN public.prescriptions pr
          ON pr.pharmacy_profile_id = pp.id
        WHERE pp.user_id = auth.uid()
          AND pr.receiving_afh_profile_id = afh_photos.profile_id
      )
    )
  );

-- Permit AFH/pharmacy actors to read only hospital profiles linked to their active workflow rows.
DROP POLICY IF EXISTS "AFH users/admin can view hospitals linked to referrals/avs" ON public.hospital_profiles;
CREATE POLICY "AFH users/admin can view hospitals linked to referrals/avs"
  ON public.hospital_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.user_id = auth.uid()
          AND (
            EXISTS (
              SELECT 1
              FROM public.referrals r
              WHERE r.receiving_afh_profile_id = ap.id
                AND r.hospital_profile_id = hospital_profiles.id
            )
            OR EXISTS (
              SELECT 1
              FROM public.avs_forms af
              WHERE af.receiving_afh_profile_id = ap.id
                AND af.hospital_profile_id = hospital_profiles.id
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS "Pharmacy users/admin can view hospitals linked by prescriptions" ON public.hospital_profiles;
CREATE POLICY "Pharmacy users/admin can view hospitals linked by prescriptions"
  ON public.hospital_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('pharmacy'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.pharmacy_profiles pp
        JOIN public.prescriptions pr
          ON pr.pharmacy_profile_id = pp.id
        WHERE pp.user_id = auth.uid()
          AND pr.hospital_profile_id = hospital_profiles.id
      )
    )
  );
