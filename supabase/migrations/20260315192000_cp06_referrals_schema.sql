-- CP06: referrals schema + hospital send flow

CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_profile_id UUID NOT NULL,
  receiving_afh_profile_id UUID NOT NULL,
  patient_profile_id UUID NULL,
  patient_display_name TEXT NOT NULL DEFAULT '',
  patient_initials TEXT NOT NULL DEFAULT '',
  conditions TEXT[] NOT NULL DEFAULT '{}'::text[],
  notes TEXT NOT NULL DEFAULT '',
  status public.referral_status NOT NULL DEFAULT 'pending'::public.referral_status,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ NULL,
  declined_at TIMESTAMPTZ NULL,
  tour_scheduled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referrals_hospital_profile_id_fkey'
      AND conrelid = 'public.referrals'::regclass
  ) THEN
    ALTER TABLE public.referrals
      ADD CONSTRAINT referrals_hospital_profile_id_fkey
      FOREIGN KEY (hospital_profile_id) REFERENCES public.hospital_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referrals_receiving_afh_profile_id_fkey'
      AND conrelid = 'public.referrals'::regclass
  ) THEN
    ALTER TABLE public.referrals
      ADD CONSTRAINT referrals_receiving_afh_profile_id_fkey
      FOREIGN KEY (receiving_afh_profile_id) REFERENCES public.afh_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referrals_patient_profile_id_fkey'
      AND conrelid = 'public.referrals'::regclass
  ) THEN
    ALTER TABLE public.referrals
      ADD CONSTRAINT referrals_patient_profile_id_fkey
      FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profiles(id) ON DELETE SET NULL;
  END IF;
END
$$;

COMMENT ON TABLE public.referrals
  IS 'Hospital-to-AFH referral workflow records with role-scoped visibility.';
COMMENT ON COLUMN public.referrals.hospital_profile_id
  IS 'Sending hospital profile for this referral.';
COMMENT ON COLUMN public.referrals.receiving_afh_profile_id
  IS 'Receiving AFH profile for this referral.';
COMMENT ON COLUMN public.referrals.patient_profile_id
  IS 'Optional linked patient profile when referral ties to a registered patient account.';
COMMENT ON COLUMN public.referrals.status_changed_at
  IS 'Audit timestamp for the most recent status transition.';

CREATE INDEX IF NOT EXISTS idx_referrals_hospital_profile_created_at
  ON public.referrals (hospital_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_receiving_afh_created_at
  ON public.referrals (receiving_afh_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_status
  ON public.referrals (status);

CREATE OR REPLACE FUNCTION public.set_referral_status_audit_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.sent_at := COALESCE(NEW.sent_at, now());
    NEW.status_changed_at := COALESCE(NEW.status_changed_at, NEW.sent_at);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status_changed_at := now();
  ELSE
    NEW.status_changed_at := COALESCE(NEW.status_changed_at, OLD.status_changed_at);
  END IF;

  IF NEW.status = 'accepted'::public.referral_status AND NEW.accepted_at IS NULL THEN
    NEW.accepted_at := NEW.status_changed_at;
  ELSIF NEW.status = 'declined'::public.referral_status AND NEW.declined_at IS NULL THEN
    NEW.declined_at := NEW.status_changed_at;
  ELSIF NEW.status = 'tour_scheduled'::public.referral_status AND NEW.tour_scheduled_at IS NULL THEN
    NEW.tour_scheduled_at := NEW.status_changed_at;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.set_referral_status_audit_columns()
  IS 'Maintains referral status audit timestamps on insert/update.';

DROP TRIGGER IF EXISTS trg_referrals_status_audit ON public.referrals;
CREATE TRIGGER trg_referrals_status_audit
  BEFORE INSERT OR UPDATE ON public.referrals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_referral_status_audit_columns();

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Hospital users/admin can view sent referrals" ON public.referrals;
CREATE POLICY "Hospital users/admin can view sent referrals"
  ON public.referrals
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.hospital_profiles hp
      WHERE hp.id = referrals.hospital_profile_id
        AND hp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "AFH users/admin can view incoming referrals" ON public.referrals;
CREATE POLICY "AFH users/admin can view incoming referrals"
  ON public.referrals
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = referrals.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hospital users/admin can insert sent referrals" ON public.referrals;
CREATE POLICY "Hospital users/admin can insert sent referrals"
  ON public.referrals
  FOR INSERT
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('hospital'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.hospital_profiles hp
        WHERE hp.id = referrals.hospital_profile_id
          AND hp.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Admins can update referrals" ON public.referrals;
CREATE POLICY "Admins can update referrals"
  ON public.referrals
  FOR UPDATE
  USING (public.is_current_user_admin())
  WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "Admins can delete referrals" ON public.referrals;
CREATE POLICY "Admins can delete referrals"
  ON public.referrals
  FOR DELETE
  USING (public.is_current_user_admin());

SELECT public.attach_updated_at_trigger('public', 'referrals');
