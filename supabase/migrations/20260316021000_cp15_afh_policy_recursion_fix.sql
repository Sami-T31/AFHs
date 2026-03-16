-- CP15 hotfix: eliminate afh_profiles <-> prescriptions RLS recursion by
-- moving pharmacy linkage checks into a SECURITY DEFINER helper.

CREATE OR REPLACE FUNCTION public.current_pharmacy_user_can_view_afh(target_afh_profile_id UUID)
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
      AND pr.receiving_afh_profile_id = target_afh_profile_id
  );
$$;

REVOKE ALL ON FUNCTION public.current_pharmacy_user_can_view_afh(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_pharmacy_user_can_view_afh(UUID) TO authenticated;

COMMENT ON FUNCTION public.current_pharmacy_user_can_view_afh(UUID)
  IS 'Returns true when auth.uid() pharmacy user is linked to a target AFH profile via prescriptions.';

DROP POLICY IF EXISTS "Pharmacy users/admin can view AFHs linked by prescriptions" ON public.afh_profiles;
CREATE POLICY "Pharmacy users/admin can view AFHs linked by prescriptions"
  ON public.afh_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('pharmacy'::public.app_role)
      AND public.current_pharmacy_user_can_view_afh(afh_profiles.id)
    )
  );
