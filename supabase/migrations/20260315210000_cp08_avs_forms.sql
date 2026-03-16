-- CP08: AVS forms text-first workflow

CREATE TABLE IF NOT EXISTS public.avs_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NULL,
  hospital_profile_id UUID NOT NULL,
  receiving_afh_profile_id UUID NOT NULL,
  patient_profile_id UUID NULL,
  patient_display_name TEXT NOT NULL DEFAULT '',
  patient_initials TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '',
  medications TEXT NOT NULL DEFAULT '',
  care_instructions TEXT NOT NULL DEFAULT '',
  review_status public.avs_form_status NOT NULL DEFAULT 'sent'::public.avs_form_status,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  viewed_at TIMESTAMPTZ NULL,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'avs_forms_referral_id_fkey'
      AND conrelid = 'public.avs_forms'::regclass
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_referral_id_fkey
      FOREIGN KEY (referral_id) REFERENCES public.referrals(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'avs_forms_hospital_profile_id_fkey'
      AND conrelid = 'public.avs_forms'::regclass
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_hospital_profile_id_fkey
      FOREIGN KEY (hospital_profile_id) REFERENCES public.hospital_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'avs_forms_receiving_afh_profile_id_fkey'
      AND conrelid = 'public.avs_forms'::regclass
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_receiving_afh_profile_id_fkey
      FOREIGN KEY (receiving_afh_profile_id) REFERENCES public.afh_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'avs_forms_patient_profile_id_fkey'
      AND conrelid = 'public.avs_forms'::regclass
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_patient_profile_id_fkey
      FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profiles(id) ON DELETE SET NULL;
  END IF;
END
$$;

COMMENT ON TABLE public.avs_forms
  IS 'Text-first After Visit Summaries shared from hospitals to receiving AFHs.';
COMMENT ON COLUMN public.avs_forms.review_status
  IS 'AVS review lifecycle: draft/sent/viewed/reviewed.';
COMMENT ON COLUMN public.avs_forms.status_changed_at
  IS 'Timestamp of latest AVS lifecycle status change.';

CREATE INDEX IF NOT EXISTS idx_avs_forms_hospital_profile_sent_at
  ON public.avs_forms (hospital_profile_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_avs_forms_receiving_afh_sent_at
  ON public.avs_forms (receiving_afh_profile_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_avs_forms_referral_id
  ON public.avs_forms (referral_id);
CREATE INDEX IF NOT EXISTS idx_avs_forms_review_status
  ON public.avs_forms (review_status);

CREATE OR REPLACE FUNCTION public.avs_form_status_transition_allowed(
  previous_status public.avs_form_status,
  next_status public.avs_form_status
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT
    previous_status = next_status
    OR (
      previous_status = 'draft'::public.avs_form_status
      AND next_status = 'sent'::public.avs_form_status
    )
    OR (
      previous_status = 'sent'::public.avs_form_status
      AND next_status IN (
        'viewed'::public.avs_form_status,
        'reviewed'::public.avs_form_status
      )
    )
    OR (
      previous_status = 'viewed'::public.avs_form_status
      AND next_status = 'reviewed'::public.avs_form_status
    );
$$;

COMMENT ON FUNCTION public.avs_form_status_transition_allowed(public.avs_form_status, public.avs_form_status)
  IS 'Checks valid AVS workflow transitions for non-admin actor updates.';

CREATE OR REPLACE FUNCTION public.set_avs_form_status_audit_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  linked_referral public.referrals%ROWTYPE;
BEGIN
  IF NEW.referral_id IS NOT NULL THEN
    SELECT *
    INTO linked_referral
    FROM public.referrals r
    WHERE r.id = NEW.referral_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referral % not found for AVS linkage', NEW.referral_id;
    END IF;

    NEW.hospital_profile_id := COALESCE(NEW.hospital_profile_id, linked_referral.hospital_profile_id);
    NEW.receiving_afh_profile_id := COALESCE(NEW.receiving_afh_profile_id, linked_referral.receiving_afh_profile_id);
    NEW.patient_profile_id := COALESCE(NEW.patient_profile_id, linked_referral.patient_profile_id);
    NEW.patient_display_name := COALESCE(
      NULLIF(NEW.patient_display_name, ''),
      NULLIF(linked_referral.patient_display_name, ''),
      'Pending Intake'
    );
    NEW.patient_initials := COALESCE(
      NULLIF(NEW.patient_initials, ''),
      NULLIF(linked_referral.patient_initials, ''),
      'TBD'
    );

    IF NEW.hospital_profile_id IS DISTINCT FROM linked_referral.hospital_profile_id
      OR NEW.receiving_afh_profile_id IS DISTINCT FROM linked_referral.receiving_afh_profile_id THEN
      RAISE EXCEPTION 'AVS referral linkage mismatch for hospital/AFH profile context';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.sent_at := COALESCE(NEW.sent_at, now());
    NEW.status_changed_at := COALESCE(NEW.status_changed_at, NEW.sent_at);
  ELSE
    IF NOT public.is_current_user_admin() THEN
      IF NEW.referral_id IS DISTINCT FROM OLD.referral_id
        OR NEW.hospital_profile_id IS DISTINCT FROM OLD.hospital_profile_id
        OR NEW.receiving_afh_profile_id IS DISTINCT FROM OLD.receiving_afh_profile_id
        OR NEW.patient_profile_id IS DISTINCT FROM OLD.patient_profile_id
        OR NEW.patient_display_name IS DISTINCT FROM OLD.patient_display_name
        OR NEW.patient_initials IS DISTINCT FROM OLD.patient_initials
        OR NEW.diagnosis IS DISTINCT FROM OLD.diagnosis
        OR NEW.medications IS DISTINCT FROM OLD.medications
        OR NEW.care_instructions IS DISTINCT FROM OLD.care_instructions
      THEN
        RAISE EXCEPTION 'Only AVS review status updates are allowed for non-admin users';
      END IF;

      NEW.referral_id := OLD.referral_id;
      NEW.hospital_profile_id := OLD.hospital_profile_id;
      NEW.receiving_afh_profile_id := OLD.receiving_afh_profile_id;
      NEW.patient_profile_id := OLD.patient_profile_id;
      NEW.patient_display_name := OLD.patient_display_name;
      NEW.patient_initials := OLD.patient_initials;
      NEW.diagnosis := OLD.diagnosis;
      NEW.medications := OLD.medications;
      NEW.care_instructions := OLD.care_instructions;
      NEW.sent_at := OLD.sent_at;
      NEW.created_at := OLD.created_at;
      NEW.status_changed_at := OLD.status_changed_at;
      NEW.viewed_at := OLD.viewed_at;
      NEW.reviewed_at := OLD.reviewed_at;

      IF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
        IF NOT public.avs_form_status_transition_allowed(OLD.review_status, NEW.review_status) THEN
          RAISE EXCEPTION 'Invalid AVS review status transition from % to %', OLD.review_status, NEW.review_status;
        END IF;
        NEW.status_changed_at := now();
      END IF;
    ELSIF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
      NEW.status_changed_at := now();
    ELSE
      NEW.status_changed_at := COALESCE(NEW.status_changed_at, OLD.status_changed_at);
    END IF;
  END IF;

  IF NEW.review_status = 'viewed'::public.avs_form_status AND NEW.viewed_at IS NULL THEN
    NEW.viewed_at := COALESCE(NEW.status_changed_at, now());
  ELSIF NEW.review_status = 'reviewed'::public.avs_form_status THEN
    IF NEW.viewed_at IS NULL THEN
      NEW.viewed_at := COALESCE(NEW.status_changed_at, now());
    END IF;
    IF NEW.reviewed_at IS NULL THEN
      NEW.reviewed_at := COALESCE(NEW.status_changed_at, now());
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.set_avs_form_status_audit_columns()
  IS 'Maintains AVS review-status transitions and audit timestamps.';

DROP TRIGGER IF EXISTS trg_avs_forms_status_audit ON public.avs_forms;
CREATE TRIGGER trg_avs_forms_status_audit
  BEFORE INSERT OR UPDATE ON public.avs_forms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_avs_form_status_audit_columns();

ALTER TABLE public.avs_forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Hospital users/admin can view sent AVS forms" ON public.avs_forms;
CREATE POLICY "Hospital users/admin can view sent AVS forms"
  ON public.avs_forms
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.hospital_profiles hp
      WHERE hp.id = avs_forms.hospital_profile_id
        AND hp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "AFH users/admin can view incoming AVS forms" ON public.avs_forms;
CREATE POLICY "AFH users/admin can view incoming AVS forms"
  ON public.avs_forms
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = avs_forms.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hospital users/admin can insert AVS forms" ON public.avs_forms;
CREATE POLICY "Hospital users/admin can insert AVS forms"
  ON public.avs_forms
  FOR INSERT
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('hospital'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.hospital_profiles hp
        WHERE hp.id = avs_forms.hospital_profile_id
          AND hp.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "AFH recipients/admin can update AVS review status" ON public.avs_forms;
CREATE POLICY "AFH recipients/admin can update AVS review status"
  ON public.avs_forms
  FOR UPDATE
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = avs_forms.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = avs_forms.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can delete AVS forms" ON public.avs_forms;
CREATE POLICY "Admins can delete AVS forms"
  ON public.avs_forms
  FOR DELETE
  USING (public.is_current_user_admin());

SELECT public.attach_updated_at_trigger('public', 'avs_forms');
