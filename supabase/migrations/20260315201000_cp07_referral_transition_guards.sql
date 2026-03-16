-- CP07: AFH lead inbox workflow + status transition guards

CREATE OR REPLACE FUNCTION public.referral_status_transition_allowed(
  previous_status public.referral_status,
  next_status public.referral_status
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT
    previous_status = next_status
    OR (
      previous_status = 'pending'::public.referral_status
      AND next_status IN (
        'accepted'::public.referral_status,
        'declined'::public.referral_status,
        'tour_scheduled'::public.referral_status
      )
    )
    OR (
      previous_status = 'accepted'::public.referral_status
      AND next_status = 'tour_scheduled'::public.referral_status
    );
$$;

COMMENT ON FUNCTION public.referral_status_transition_allowed(public.referral_status, public.referral_status)
  IS 'Checks valid referral workflow transitions for non-admin actor updates.';

CREATE OR REPLACE FUNCTION public.set_referral_status_audit_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.sent_at := COALESCE(NEW.sent_at, now());
    NEW.status_changed_at := COALESCE(NEW.status_changed_at, NEW.sent_at);
  ELSE
    IF NOT public.is_current_user_admin() THEN
      IF NEW.hospital_profile_id IS DISTINCT FROM OLD.hospital_profile_id
        OR NEW.receiving_afh_profile_id IS DISTINCT FROM OLD.receiving_afh_profile_id
        OR NEW.patient_profile_id IS DISTINCT FROM OLD.patient_profile_id
        OR NEW.patient_display_name IS DISTINCT FROM OLD.patient_display_name
        OR NEW.patient_initials IS DISTINCT FROM OLD.patient_initials
        OR NEW.conditions IS DISTINCT FROM OLD.conditions
        OR NEW.notes IS DISTINCT FROM OLD.notes
      THEN
        RAISE EXCEPTION 'Only referral status updates are allowed for non-admin users';
      END IF;

      -- Prevent non-admin clients from setting audit columns directly.
      NEW.sent_at := OLD.sent_at;
      NEW.created_at := OLD.created_at;
      NEW.status_changed_at := OLD.status_changed_at;
      NEW.accepted_at := OLD.accepted_at;
      NEW.declined_at := OLD.declined_at;
      NEW.tour_scheduled_at := OLD.tour_scheduled_at;

      IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NOT public.referral_status_transition_allowed(OLD.status, NEW.status) THEN
          RAISE EXCEPTION 'Invalid referral status transition from % to %', OLD.status, NEW.status;
        END IF;
        NEW.status_changed_at := now();
      END IF;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status_changed_at := now();
    ELSE
      NEW.status_changed_at := COALESCE(NEW.status_changed_at, OLD.status_changed_at);
    END IF;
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

DROP POLICY IF EXISTS "Admins can update referrals" ON public.referrals;
DROP POLICY IF EXISTS "AFH recipients/admin can update referral status" ON public.referrals;
CREATE POLICY "AFH recipients/admin can update referral status"
  ON public.referrals
  FOR UPDATE
  USING (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = referrals.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_current_user_admin()
    OR EXISTS (
      SELECT 1
      FROM public.afh_profiles ap
      WHERE ap.id = referrals.receiving_afh_profile_id
        AND ap.user_id = auth.uid()
    )
  );
