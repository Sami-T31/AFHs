-- CP15 hotfix: avoid referral lookup on prescription status-only updates
-- for actors that do not have direct referrals visibility (e.g. pharmacy).

CREATE OR REPLACE FUNCTION public.set_prescription_status_audit_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  linked_referral public.referrals%ROWTYPE;
BEGIN
  -- Referral context resolution is only needed on INSERT or when linkage changes.
  -- Running this lookup on status-only UPDATEs causes false negatives for roles
  -- without direct referrals SELECT visibility (pharmacy).
  IF TG_OP = 'INSERT' THEN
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
  ELSE
    IF NEW.referral_id IS NOT NULL AND NEW.referral_id IS DISTINCT FROM OLD.referral_id THEN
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
  IS 'Maintains prescription status transitions and audit timestamps; resolves referral context only on insert/linkage change.';
