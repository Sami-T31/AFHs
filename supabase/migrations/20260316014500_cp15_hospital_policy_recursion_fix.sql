-- CP15 hotfix: eliminate hospital_profiles RLS recursion by moving
-- AFH/pharmacy linkage checks into SECURITY DEFINER helpers.

CREATE OR REPLACE FUNCTION public.current_afh_user_can_view_hospital(target_hospital_profile_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.afh_profiles ap
    WHERE ap.user_id = auth.uid()
      AND (
        EXISTS (
          SELECT 1
          FROM public.referrals r
          WHERE r.receiving_afh_profile_id = ap.id
            AND r.hospital_profile_id = target_hospital_profile_id
        )
        OR EXISTS (
          SELECT 1
          FROM public.avs_forms af
          WHERE af.receiving_afh_profile_id = ap.id
            AND af.hospital_profile_id = target_hospital_profile_id
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.current_afh_user_can_view_hospital(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_afh_user_can_view_hospital(UUID) TO authenticated;

COMMENT ON FUNCTION public.current_afh_user_can_view_hospital(UUID)
  IS 'Returns true when auth.uid() AFH user is linked to a target hospital via referral/AVS context.';

CREATE OR REPLACE FUNCTION public.current_pharmacy_user_can_view_hospital(target_hospital_profile_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.pharmacy_profiles pp
    JOIN public.prescriptions pr
      ON pr.pharmacy_profile_id = pp.id
    WHERE pp.user_id = auth.uid()
      AND pr.hospital_profile_id = target_hospital_profile_id
  );
$$;

REVOKE ALL ON FUNCTION public.current_pharmacy_user_can_view_hospital(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_pharmacy_user_can_view_hospital(UUID) TO authenticated;

COMMENT ON FUNCTION public.current_pharmacy_user_can_view_hospital(UUID)
  IS 'Returns true when auth.uid() pharmacy user is linked to a target hospital via prescriptions.';

DROP POLICY IF EXISTS "AFH users/admin can view hospitals linked to referrals/avs" ON public.hospital_profiles;
CREATE POLICY "AFH users/admin can view hospitals linked to referrals/avs"
  ON public.hospital_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('afh_owner'::public.app_role)
      AND public.current_afh_user_can_view_hospital(hospital_profiles.id)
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
      AND public.current_pharmacy_user_can_view_hospital(hospital_profiles.id)
    )
  );
