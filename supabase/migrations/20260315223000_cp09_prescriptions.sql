-- CP09: prescriptions workflow

CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NULL,
  hospital_profile_id UUID NOT NULL,
  pharmacy_profile_id UUID NOT NULL,
  receiving_afh_profile_id UUID NULL,
  patient_profile_id UUID NULL,
  patient_display_name TEXT NOT NULL DEFAULT '',
  patient_initials TEXT NOT NULL DEFAULT '',
  medication_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal',
  status public.prescription_status NOT NULL DEFAULT 'pending'::public.prescription_status,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processing_at TIMESTAMPTZ NULL,
  filled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT prescriptions_priority_check CHECK (priority IN ('normal', 'urgent')),
  CONSTRAINT prescriptions_medication_payload_array_check CHECK (jsonb_typeof(medication_payload) = 'array')
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prescriptions_referral_id_fkey'
      AND conrelid = 'public.prescriptions'::regclass
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_referral_id_fkey
      FOREIGN KEY (referral_id) REFERENCES public.referrals(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prescriptions_hospital_profile_id_fkey'
      AND conrelid = 'public.prescriptions'::regclass
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_hospital_profile_id_fkey
      FOREIGN KEY (hospital_profile_id) REFERENCES public.hospital_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prescriptions_pharmacy_profile_id_fkey'
      AND conrelid = 'public.prescriptions'::regclass
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_pharmacy_profile_id_fkey
      FOREIGN KEY (pharmacy_profile_id) REFERENCES public.pharmacy_profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prescriptions_receiving_afh_profile_id_fkey'
      AND conrelid = 'public.prescriptions'::regclass
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_receiving_afh_profile_id_fkey
      FOREIGN KEY (receiving_afh_profile_id) REFERENCES public.afh_profiles(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prescriptions_patient_profile_id_fkey'
      AND conrelid = 'public.prescriptions'::regclass
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_patient_profile_id_fkey
      FOREIGN KEY (patient_profile_id) REFERENCES public.patient_profiles(id) ON DELETE SET NULL;
  END IF;
END
$$;

COMMENT ON TABLE public.prescriptions
  IS 'Hospital-to-pharmacy prescription handoff records with status lifecycle and optional AFH visibility.';
COMMENT ON COLUMN public.prescriptions.medication_payload
  IS 'Structured medication payload (JSON array) provided by the sending hospital.';
COMMENT ON COLUMN public.prescriptions.status_changed_at
  IS 'Audit timestamp for latest prescription status transition.';

CREATE INDEX IF NOT EXISTS idx_prescriptions_hospital_profile_sent_at
  ON public.prescriptions (hospital_profile_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_pharmacy_profile_sent_at
  ON public.prescriptions (pharmacy_profile_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_receiving_afh_profile_sent_at
  ON public.prescriptions (receiving_afh_profile_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_status
  ON public.prescriptions (status);
CREATE INDEX IF NOT EXISTS idx_prescriptions_referral_id
  ON public.prescriptions (referral_id);

CREATE OR REPLACE FUNCTION public.prescription_status_transition_allowed(
  previous_status public.prescription_status,
  next_status public.prescription_status
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT
    previous_status = next_status
    OR (
      previous_status = 'pending'::public.prescription_status
      AND next_status = 'processing'::public.prescription_status
    )
    OR (
      previous_status = 'processing'::public.prescription_status
      AND next_status = 'filled'::public.prescription_status
    );
$$;

COMMENT ON FUNCTION public.prescription_status_transition_allowed(public.prescription_status, public.prescription_status)
  IS 'Checks valid prescription workflow transitions for non-admin actor updates.';

CREATE OR REPLACE FUNCTION public.set_prescription_status_audit_columns()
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
      RAISE EXCEPTION 'Referral % not found for prescription linkage', NEW.referral_id;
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

    IF NEW.hospital_profile_id IS DISTINCT FROM linked_referral.hospital_profile_id THEN
      RAISE EXCEPTION 'Prescription referral linkage mismatch for hospital profile context';
    END IF;

    IF NEW.receiving_afh_profile_id IS DISTINCT FROM linked_referral.receiving_afh_profile_id THEN
      RAISE EXCEPTION 'Prescription referral linkage mismatch for AFH profile context';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.patient_display_name := COALESCE(NULLIF(NEW.patient_display_name, ''), 'Pending Intake');
    NEW.patient_initials := COALESCE(NULLIF(NEW.patient_initials, ''), 'TBD');
    NEW.sent_at := COALESCE(NEW.sent_at, now());
    NEW.status_changed_at := COALESCE(NEW.status_changed_at, NEW.sent_at);
  ELSE
    IF NOT public.is_current_user_admin() THEN
      IF NEW.referral_id IS DISTINCT FROM OLD.referral_id
        OR NEW.hospital_profile_id IS DISTINCT FROM OLD.hospital_profile_id
        OR NEW.pharmacy_profile_id IS DISTINCT FROM OLD.pharmacy_profile_id
        OR NEW.receiving_afh_profile_id IS DISTINCT FROM OLD.receiving_afh_profile_id
        OR NEW.patient_profile_id IS DISTINCT FROM OLD.patient_profile_id
        OR NEW.patient_display_name IS DISTINCT FROM OLD.patient_display_name
        OR NEW.patient_initials IS DISTINCT FROM OLD.patient_initials
        OR NEW.medication_payload IS DISTINCT FROM OLD.medication_payload
        OR NEW.notes IS DISTINCT FROM OLD.notes
        OR NEW.priority IS DISTINCT FROM OLD.priority
      THEN
        RAISE EXCEPTION 'Only prescription status updates are allowed for non-admin users';
      END IF;

      NEW.referral_id := OLD.referral_id;
      NEW.hospital_profile_id := OLD.hospital_profile_id;
      NEW.pharmacy_profile_id := OLD.pharmacy_profile_id;
      NEW.receiving_afh_profile_id := OLD.receiving_afh_profile_id;
      NEW.patient_profile_id := OLD.patient_profile_id;
      NEW.patient_display_name := OLD.patient_display_name;
      NEW.patient_initials := OLD.patient_initials;
      NEW.medication_payload := OLD.medication_payload;
      NEW.notes := OLD.notes;
      NEW.priority := OLD.priority;
      NEW.sent_at := OLD.sent_at;
      NEW.created_at := OLD.created_at;
      NEW.status_changed_at := OLD.status_changed_at;
      NEW.processing_at := OLD.processing_at;
      NEW.filled_at := OLD.filled_at;

      IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NOT public.prescription_status_transition_allowed(OLD.status, NEW.status) THEN
          RAISE EXCEPTION 'Invalid prescription status transition from % to %', OLD.status, NEW.status;
        END IF;
        NEW.status_changed_at := now();
      END IF;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status_changed_at := now();
    ELSE
      NEW.status_changed_at := COALESCE(NEW.status_changed_at, OLD.status_changed_at);
    END IF;
  END IF;

  IF NEW.status = 'processing'::public.prescription_status AND NEW.processing_at IS NULL THEN
    NEW.processing_at := COALESCE(NEW.status_changed_at, now());
  ELSIF NEW.status = 'filled'::public.prescription_status THEN
    IF NEW.processing_at IS NULL THEN
      NEW.processing_at := COALESCE(NEW.status_changed_at, now());
    END IF;
    IF NEW.filled_at IS NULL THEN
      NEW.filled_at := COALESCE(NEW.status_changed_at, now());
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.set_prescription_status_audit_columns()
  IS 'Maintains prescription status transitions and audit timestamps.';

DROP TRIGGER IF EXISTS trg_prescriptions_status_audit ON public.prescriptions;
CREATE TRIGGER trg_prescriptions_status_audit
  BEFORE INSERT OR UPDATE ON public.prescriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_prescription_status_audit_columns();

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Hospital users/admin can view sent prescriptions" ON public.prescriptions;
CREATE POLICY "Hospital users/admin can view sent prescriptions"
  ON public.prescriptions
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.hospital_profiles hp
      WHERE hp.id = prescriptions.hospital_profile_id
        AND hp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Pharmacy users/admin can view assigned prescriptions" ON public.prescriptions;
CREATE POLICY "Pharmacy users/admin can view assigned prescriptions"
  ON public.prescriptions
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.pharmacy_profiles pp
      WHERE pp.id = prescriptions.pharmacy_profile_id
        AND pp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "AFH users/admin can view linked prescriptions" ON public.prescriptions;
CREATE POLICY "AFH users/admin can view linked prescriptions"
  ON public.prescriptions
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR (
      prescriptions.receiving_afh_profile_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.afh_profiles ap
        WHERE ap.id = prescriptions.receiving_afh_profile_id
          AND ap.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Hospital users/admin can insert prescriptions" ON public.prescriptions;
CREATE POLICY "Hospital users/admin can insert prescriptions"
  ON public.prescriptions
  FOR INSERT
  WITH CHECK (
    public.is_current_user_admin()
    OR (
      public.current_user_has_role('hospital'::public.app_role)
      AND EXISTS (
        SELECT 1
        FROM public.hospital_profiles hp
        WHERE hp.id = prescriptions.hospital_profile_id
          AND hp.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Pharmacy recipients/admin can update prescription status" ON public.prescriptions;
CREATE POLICY "Pharmacy recipients/admin can update prescription status"
  ON public.prescriptions
  FOR UPDATE
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.pharmacy_profiles pp
      WHERE pp.id = prescriptions.pharmacy_profile_id
        AND pp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.pharmacy_profiles pp
      WHERE pp.id = prescriptions.pharmacy_profile_id
        AND pp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can delete prescriptions" ON public.prescriptions;
CREATE POLICY "Admins can delete prescriptions"
  ON public.prescriptions
  FOR DELETE
  USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Hospital users/admin can view pharmacy directory" ON public.pharmacy_profiles;
CREATE POLICY "Hospital users/admin can view pharmacy directory"
  ON public.pharmacy_profiles
  FOR SELECT
  USING (
    public.is_current_user_admin()
    OR auth.uid() = user_id
    OR public.current_user_has_role('hospital'::public.app_role)
  );

SELECT public.attach_updated_at_trigger('public', 'prescriptions');
