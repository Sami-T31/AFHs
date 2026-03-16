-- CP14: admin readiness, auditability, and optional dev seed helpers

-- Add audit-quality chronology constraints for workflow timestamps.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.referrals'::regclass
      AND conname = 'referrals_status_changed_at_after_sent_at'
  ) THEN
    ALTER TABLE public.referrals
      ADD CONSTRAINT referrals_status_changed_at_after_sent_at
      CHECK (status_changed_at >= sent_at) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.referrals'::regclass
      AND conname = 'referrals_terminal_timestamps_after_sent_at'
  ) THEN
    ALTER TABLE public.referrals
      ADD CONSTRAINT referrals_terminal_timestamps_after_sent_at
      CHECK (
        (accepted_at IS NULL OR accepted_at >= sent_at)
        AND (declined_at IS NULL OR declined_at >= sent_at)
        AND (tour_scheduled_at IS NULL OR tour_scheduled_at >= sent_at)
      ) NOT VALID;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.avs_forms'::regclass
      AND conname = 'avs_forms_status_changed_at_after_sent_at'
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_status_changed_at_after_sent_at
      CHECK (status_changed_at >= sent_at) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.avs_forms'::regclass
      AND conname = 'avs_forms_review_timestamps_after_sent_at'
  ) THEN
    ALTER TABLE public.avs_forms
      ADD CONSTRAINT avs_forms_review_timestamps_after_sent_at
      CHECK (
        (viewed_at IS NULL OR viewed_at >= sent_at)
        AND (reviewed_at IS NULL OR reviewed_at >= COALESCE(viewed_at, sent_at))
      ) NOT VALID;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.prescriptions'::regclass
      AND conname = 'prescriptions_status_changed_at_after_sent_at'
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_status_changed_at_after_sent_at
      CHECK (status_changed_at >= sent_at) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.prescriptions'::regclass
      AND conname = 'prescriptions_processing_filled_after_sent_at'
  ) THEN
    ALTER TABLE public.prescriptions
      ADD CONSTRAINT prescriptions_processing_filled_after_sent_at
      CHECK (
        (processing_at IS NULL OR processing_at >= sent_at)
        AND (filled_at IS NULL OR filled_at >= COALESCE(processing_at, sent_at))
      ) NOT VALID;
  END IF;
END
$$;

-- Admin-only aggregate counters across role/profile + workflow tables.
CREATE OR REPLACE FUNCTION public.admin_workflow_counts()
RETURNS TABLE (
  generated_at TIMESTAMPTZ,
  profiles_total BIGINT,
  hospital_profiles_total BIGINT,
  afh_profiles_total BIGINT,
  pharmacy_profiles_total BIGINT,
  patient_profiles_total BIGINT,
  referrals_pending BIGINT,
  referrals_accepted BIGINT,
  referrals_declined BIGINT,
  referrals_tour_scheduled BIGINT,
  avs_sent BIGINT,
  avs_viewed BIGINT,
  avs_reviewed BIGINT,
  prescriptions_pending BIGINT,
  prescriptions_processing BIGINT,
  prescriptions_filled BIGINT,
  favorites_total BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Only admins can access admin_workflow_counts';
  END IF;

  RETURN QUERY
  SELECT
    now() AS generated_at,
    (SELECT COUNT(*) FROM public.profiles) AS profiles_total,
    (SELECT COUNT(*) FROM public.hospital_profiles) AS hospital_profiles_total,
    (SELECT COUNT(*) FROM public.afh_profiles) AS afh_profiles_total,
    (SELECT COUNT(*) FROM public.pharmacy_profiles) AS pharmacy_profiles_total,
    (SELECT COUNT(*) FROM public.patient_profiles) AS patient_profiles_total,
    (SELECT COUNT(*) FROM public.referrals r WHERE r.status = 'pending'::public.referral_status) AS referrals_pending,
    (SELECT COUNT(*) FROM public.referrals r WHERE r.status = 'accepted'::public.referral_status) AS referrals_accepted,
    (SELECT COUNT(*) FROM public.referrals r WHERE r.status = 'declined'::public.referral_status) AS referrals_declined,
    (SELECT COUNT(*) FROM public.referrals r WHERE r.status = 'tour_scheduled'::public.referral_status) AS referrals_tour_scheduled,
    (SELECT COUNT(*) FROM public.avs_forms af WHERE af.review_status = 'sent'::public.avs_form_status) AS avs_sent,
    (SELECT COUNT(*) FROM public.avs_forms af WHERE af.review_status = 'viewed'::public.avs_form_status) AS avs_viewed,
    (SELECT COUNT(*) FROM public.avs_forms af WHERE af.review_status = 'reviewed'::public.avs_form_status) AS avs_reviewed,
    (SELECT COUNT(*) FROM public.prescriptions pr WHERE pr.status = 'pending'::public.prescription_status) AS prescriptions_pending,
    (SELECT COUNT(*) FROM public.prescriptions pr WHERE pr.status = 'processing'::public.prescription_status) AS prescriptions_processing,
    (SELECT COUNT(*) FROM public.prescriptions pr WHERE pr.status = 'filled'::public.prescription_status) AS prescriptions_filled,
    (SELECT COUNT(*) FROM public.favorites) AS favorites_total;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_workflow_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_workflow_counts() TO authenticated;

COMMENT ON FUNCTION public.admin_workflow_counts()
  IS 'Admin-only cross-table counters for ops monitoring and readiness checks.';

-- Admin-only recent workflow feed for referrals, AVS forms, and prescriptions.
CREATE OR REPLACE FUNCTION public.admin_recent_workflow_events(max_rows INTEGER DEFAULT 100)
RETURNS TABLE (
  workflow_type TEXT,
  workflow_id UUID,
  status TEXT,
  status_changed_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  patient_display_name TEXT,
  patient_initials TEXT,
  hospital_name TEXT,
  afh_name TEXT,
  pharmacy_name TEXT,
  priority TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  effective_limit INTEGER := GREATEST(1, LEAST(COALESCE(max_rows, 100), 500));
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Only admins can access admin_recent_workflow_events';
  END IF;

  RETURN QUERY
  WITH combined_events AS (
    SELECT
      'referral'::TEXT AS workflow_type,
      r.id AS workflow_id,
      r.status::TEXT AS status,
      r.status_changed_at,
      r.sent_at,
      r.patient_display_name,
      r.patient_initials,
      hp.organization_name AS hospital_name,
      ap.name AS afh_name,
      NULL::TEXT AS pharmacy_name,
      NULL::TEXT AS priority
    FROM public.referrals r
    LEFT JOIN public.hospital_profiles hp ON hp.id = r.hospital_profile_id
    LEFT JOIN public.afh_profiles ap ON ap.id = r.receiving_afh_profile_id

    UNION ALL

    SELECT
      'avs_form'::TEXT AS workflow_type,
      af.id AS workflow_id,
      af.review_status::TEXT AS status,
      af.status_changed_at,
      af.sent_at,
      af.patient_display_name,
      af.patient_initials,
      hp.organization_name AS hospital_name,
      ap.name AS afh_name,
      NULL::TEXT AS pharmacy_name,
      NULL::TEXT AS priority
    FROM public.avs_forms af
    LEFT JOIN public.hospital_profiles hp ON hp.id = af.hospital_profile_id
    LEFT JOIN public.afh_profiles ap ON ap.id = af.receiving_afh_profile_id

    UNION ALL

    SELECT
      'prescription'::TEXT AS workflow_type,
      pr.id AS workflow_id,
      pr.status::TEXT AS status,
      pr.status_changed_at,
      pr.sent_at,
      pr.patient_display_name,
      pr.patient_initials,
      hp.organization_name AS hospital_name,
      ap.name AS afh_name,
      pp.pharmacy_name AS pharmacy_name,
      pr.priority::TEXT AS priority
    FROM public.prescriptions pr
    LEFT JOIN public.hospital_profiles hp ON hp.id = pr.hospital_profile_id
    LEFT JOIN public.afh_profiles ap ON ap.id = pr.receiving_afh_profile_id
    LEFT JOIN public.pharmacy_profiles pp ON pp.id = pr.pharmacy_profile_id
  )
  SELECT
    ce.workflow_type,
    ce.workflow_id,
    ce.status,
    ce.status_changed_at,
    ce.sent_at,
    ce.patient_display_name,
    ce.patient_initials,
    ce.hospital_name,
    ce.afh_name,
    ce.pharmacy_name,
    ce.priority
  FROM combined_events ce
  ORDER BY ce.status_changed_at DESC, ce.sent_at DESC
  LIMIT effective_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_recent_workflow_events(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_recent_workflow_events(INTEGER) TO authenticated;

COMMENT ON FUNCTION public.admin_recent_workflow_events(INTEGER)
  IS 'Admin-only merged workflow event feed for referrals, AVS forms, and prescriptions.';

-- Optional local/dev seed helper for admin validation and QA.
CREATE OR REPLACE FUNCTION public.seed_cp14_demo_data(reset_existing BOOLEAN DEFAULT false)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  selected_hospital_profile_id UUID;
  selected_afh_profile_id UUID;
  selected_pharmacy_profile_id UUID;
  selected_patient_profile_id UUID;
  seeded_referral_pending_id UUID;
  seeded_referral_accepted_id UUID;
  inserted_referrals INTEGER := 0;
  inserted_avs_forms INTEGER := 0;
  inserted_prescriptions INTEGER := 0;
  inserted_favorites INTEGER := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Only admins can run seed_cp14_demo_data';
  END IF;

  SELECT hp.id INTO selected_hospital_profile_id
  FROM public.hospital_profiles hp
  ORDER BY hp.created_at ASC
  LIMIT 1;

  SELECT ap.id INTO selected_afh_profile_id
  FROM public.afh_profiles ap
  ORDER BY ap.created_at ASC
  LIMIT 1;

  SELECT pp.id INTO selected_pharmacy_profile_id
  FROM public.pharmacy_profiles pp
  ORDER BY pp.created_at ASC
  LIMIT 1;

  SELECT ppp.id INTO selected_patient_profile_id
  FROM public.patient_profiles ppp
  ORDER BY ppp.created_at ASC
  LIMIT 1;

  IF selected_hospital_profile_id IS NULL THEN
    RAISE EXCEPTION 'Seed precondition failed: create at least one hospital profile first';
  END IF;
  IF selected_afh_profile_id IS NULL THEN
    RAISE EXCEPTION 'Seed precondition failed: create at least one AFH profile first';
  END IF;
  IF selected_pharmacy_profile_id IS NULL THEN
    RAISE EXCEPTION 'Seed precondition failed: create at least one pharmacy profile first';
  END IF;
  IF selected_patient_profile_id IS NULL THEN
    RAISE EXCEPTION 'Seed precondition failed: create at least one patient profile first';
  END IF;

  IF reset_existing THEN
    DELETE FROM public.prescriptions
    WHERE notes LIKE 'CP14_SEED:%';

    DELETE FROM public.avs_forms
    WHERE diagnosis LIKE 'CP14_SEED:%';

    DELETE FROM public.referrals
    WHERE notes LIKE 'CP14_SEED:%';

    DELETE FROM public.favorites
    WHERE patient_profile_id = selected_patient_profile_id
      AND afh_profile_id = selected_afh_profile_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.referrals r
    WHERE r.notes = 'CP14_SEED:REFERRAL_PENDING'
  ) THEN
    INSERT INTO public.referrals (
      hospital_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      conditions,
      notes,
      status
    )
    VALUES (
      selected_hospital_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient One',
      'SP1',
      ARRAY['CHF', 'Wound Care'],
      'CP14_SEED:REFERRAL_PENDING',
      'pending'::public.referral_status
    )
    RETURNING id INTO seeded_referral_pending_id;

    inserted_referrals := inserted_referrals + 1;
  END IF;

  SELECT r.id INTO seeded_referral_pending_id
  FROM public.referrals r
  WHERE r.notes = 'CP14_SEED:REFERRAL_PENDING'
  ORDER BY r.created_at DESC
  LIMIT 1;

  IF NOT EXISTS (
    SELECT 1
    FROM public.referrals r
    WHERE r.notes = 'CP14_SEED:REFERRAL_ACCEPTED'
  ) THEN
    INSERT INTO public.referrals (
      hospital_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      conditions,
      notes,
      status
    )
    VALUES (
      selected_hospital_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient Two',
      'SP2',
      ARRAY['Diabetes Management', 'Physical Therapy'],
      'CP14_SEED:REFERRAL_ACCEPTED',
      'accepted'::public.referral_status
    )
    RETURNING id INTO seeded_referral_accepted_id;

    inserted_referrals := inserted_referrals + 1;
  END IF;

  SELECT r.id INTO seeded_referral_accepted_id
  FROM public.referrals r
  WHERE r.notes = 'CP14_SEED:REFERRAL_ACCEPTED'
  ORDER BY r.created_at DESC
  LIMIT 1;

  IF NOT EXISTS (
    SELECT 1
    FROM public.avs_forms af
    WHERE af.diagnosis = 'CP14_SEED:AVS_SENT'
  ) THEN
    INSERT INTO public.avs_forms (
      referral_id,
      hospital_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      diagnosis,
      medications,
      care_instructions,
      review_status
    )
    VALUES (
      seeded_referral_pending_id,
      selected_hospital_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient One',
      'SP1',
      'CP14_SEED:AVS_SENT',
      'Furosemide 20mg daily',
      'Monitor weight and edema daily.',
      'sent'::public.avs_form_status
    );

    inserted_avs_forms := inserted_avs_forms + 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.avs_forms af
    WHERE af.diagnosis = 'CP14_SEED:AVS_REVIEWED'
  ) THEN
    INSERT INTO public.avs_forms (
      referral_id,
      hospital_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      diagnosis,
      medications,
      care_instructions,
      review_status
    )
    VALUES (
      seeded_referral_accepted_id,
      selected_hospital_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient Two',
      'SP2',
      'CP14_SEED:AVS_REVIEWED',
      'Metformin 500mg BID',
      'Track blood glucose before meals and bedtime.',
      'reviewed'::public.avs_form_status
    );

    inserted_avs_forms := inserted_avs_forms + 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.prescriptions pr
    WHERE pr.notes = 'CP14_SEED:RX_PENDING'
  ) THEN
    INSERT INTO public.prescriptions (
      referral_id,
      hospital_profile_id,
      pharmacy_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      medication_payload,
      notes,
      priority,
      status
    )
    VALUES (
      seeded_referral_pending_id,
      selected_hospital_profile_id,
      selected_pharmacy_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient One',
      'SP1',
      jsonb_build_array('Lisinopril 10mg daily'),
      'CP14_SEED:RX_PENDING',
      'normal',
      'pending'::public.prescription_status
    );

    inserted_prescriptions := inserted_prescriptions + 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.prescriptions pr
    WHERE pr.notes = 'CP14_SEED:RX_PROCESSING'
  ) THEN
    INSERT INTO public.prescriptions (
      referral_id,
      hospital_profile_id,
      pharmacy_profile_id,
      receiving_afh_profile_id,
      patient_profile_id,
      patient_display_name,
      patient_initials,
      medication_payload,
      notes,
      priority,
      status
    )
    VALUES (
      seeded_referral_accepted_id,
      selected_hospital_profile_id,
      selected_pharmacy_profile_id,
      selected_afh_profile_id,
      selected_patient_profile_id,
      'CP14 Seed Patient Two',
      'SP2',
      jsonb_build_array('Metformin 500mg BID', 'Insulin glargine 10u nightly'),
      'CP14_SEED:RX_PROCESSING',
      'urgent',
      'processing'::public.prescription_status
    );

    inserted_prescriptions := inserted_prescriptions + 1;
  END IF;

  INSERT INTO public.favorites (patient_profile_id, afh_profile_id)
  VALUES (selected_patient_profile_id, selected_afh_profile_id)
  ON CONFLICT (patient_profile_id, afh_profile_id) DO NOTHING;
  GET DIAGNOSTICS inserted_favorites = ROW_COUNT;

  RETURN jsonb_build_object(
    'seed', 'cp14_demo',
    'reset_existing', reset_existing,
    'hospital_profile_id', selected_hospital_profile_id,
    'afh_profile_id', selected_afh_profile_id,
    'pharmacy_profile_id', selected_pharmacy_profile_id,
    'patient_profile_id', selected_patient_profile_id,
    'inserted_referrals', inserted_referrals,
    'inserted_avs_forms', inserted_avs_forms,
    'inserted_prescriptions', inserted_prescriptions,
    'inserted_favorites', inserted_favorites
  );
END;
$$;

REVOKE ALL ON FUNCTION public.seed_cp14_demo_data(BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seed_cp14_demo_data(BOOLEAN) TO authenticated;

COMMENT ON FUNCTION public.seed_cp14_demo_data(BOOLEAN)
  IS 'Optional admin/dev helper to seed realistic cross-table workflow data for QA.';
