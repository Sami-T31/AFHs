-- CP10: patient favorites persistence

CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_profile_id UUID NOT NULL,
  afh_profile_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT favorites_patient_profile_afh_profile_unique UNIQUE (patient_profile_id, afh_profile_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'favorites_patient_profile_id_fkey'
      AND conrelid = 'public.favorites'::regclass
  ) THEN
    ALTER TABLE public.favorites
      ADD CONSTRAINT favorites_patient_profile_id_fkey
      FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'favorites_afh_profile_id_fkey'
      AND conrelid = 'public.favorites'::regclass
  ) THEN
    ALTER TABLE public.favorites
      ADD CONSTRAINT favorites_afh_profile_id_fkey
      FOREIGN KEY (afh_profile_id) REFERENCES public.afh_profiles(id) ON DELETE CASCADE;
  END IF;
END
$$;

COMMENT ON TABLE public.favorites
  IS 'Saved AFH homes for patient accounts with patient-scoped ownership.';
COMMENT ON COLUMN public.favorites.patient_profile_id
  IS 'Owner patient profile for this saved AFH home.';
COMMENT ON COLUMN public.favorites.afh_profile_id
  IS 'Saved AFH profile selected by the patient.';

CREATE INDEX IF NOT EXISTS idx_favorites_patient_profile_created_at
  ON public.favorites (patient_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_afh_profile_id
  ON public.favorites (afh_profile_id);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Patient users/admin can view own favorites" ON public.favorites;
CREATE POLICY "Patient users/admin can view own favorites"
  ON public.favorites
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.patient_profiles pp
      WHERE pp.id = favorites.patient_profile_id
        AND pp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Patient users/admin can insert own favorites" ON public.favorites;
CREATE POLICY "Patient users/admin can insert own favorites"
  ON public.favorites
  FOR INSERT
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('patient'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.patient_profiles pp
        WHERE pp.id = favorites.patient_profile_id
          AND pp.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Patient users/admin can delete own favorites" ON public.favorites;
CREATE POLICY "Patient users/admin can delete own favorites"
  ON public.favorites
  FOR DELETE
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.patient_profiles pp
      WHERE pp.id = favorites.patient_profile_id
        AND pp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can update favorites" ON public.favorites;
CREATE POLICY "Admins can update favorites"
  ON public.favorites
  FOR UPDATE
  USING (public.is_current_user_admin())
  WITH CHECK (public.is_current_user_admin());

SELECT public.attach_updated_at_trigger('public', 'favorites');
