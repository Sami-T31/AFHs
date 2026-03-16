-- CP01 Foundation: backend conventions, shared constraints, and updated_at trigger strategy

-- Preserve/standardize the shared updated_at trigger function behavior.
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.update_updated_at_column()
  IS 'Sets updated_at to now() for mutable tables before update.';

-- Helper to consistently attach a single updated_at trigger to mutable tables.
CREATE OR REPLACE FUNCTION public.attach_updated_at_trigger(target_schema text, target_table text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  trigger_name text;
BEGIN
  IF target_schema IS NULL OR target_table IS NULL THEN
    RAISE EXCEPTION 'target_schema and target_table are required';
  END IF;

  trigger_name := format('trg_%s_set_updated_at', target_table);

  EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trigger_name, target_schema, target_table);
  EXECUTE format(
    'CREATE TRIGGER %I BEFORE UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()',
    trigger_name,
    target_schema,
    target_table
  );
END;
$$;

COMMENT ON FUNCTION public.attach_updated_at_trigger(text, text)
  IS 'Convention helper: attaches a standardized updated_at trigger to a mutable table.';

REVOKE ALL ON FUNCTION public.attach_updated_at_trigger(text, text) FROM PUBLIC;

-- Shared enum conventions for workflow/status modeling.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'app_role'
  ) THEN
    CREATE TYPE public.app_role AS ENUM ('hospital', 'afh_owner', 'patient', 'pharmacy', 'admin');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'referral_status'
  ) THEN
    CREATE TYPE public.referral_status AS ENUM ('pending', 'accepted', 'declined', 'tour_scheduled');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'avs_form_status'
  ) THEN
    CREATE TYPE public.avs_form_status AS ENUM ('draft', 'sent', 'viewed', 'reviewed');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'prescription_status'
  ) THEN
    CREATE TYPE public.prescription_status AS ENUM ('pending', 'processing', 'filled');
  END IF;
END
$$;

COMMENT ON TYPE public.app_role IS 'App-level role convention for profile/authorization records.';
COMMENT ON TYPE public.referral_status IS 'Referral workflow status convention.';
COMMENT ON TYPE public.avs_form_status IS 'AVS workflow status convention.';
COMMENT ON TYPE public.prescription_status IS 'Prescription workflow status convention.';

-- Auditability convention: mutable tables should include updated_at.
ALTER TABLE public.afh_photos
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Constraint conventions for numeric bounds and capacity integrity.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_beds_total_non_negative'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_beds_total_non_negative
      CHECK (beds_total >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_beds_available_non_negative'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_beds_available_non_negative
      CHECK (beds_available >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_beds_ready_today_non_negative'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_beds_ready_today_non_negative
      CHECK (beds_ready_today >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_beds_available_lte_total'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_beds_available_lte_total
      CHECK (beds_available <= beds_total) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_beds_ready_today_lte_available'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_beds_ready_today_lte_available
      CHECK (beds_ready_today <= beds_available) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_monthly_rate_non_negative'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_monthly_rate_non_negative
      CHECK (monthly_rate IS NULL OR monthly_rate >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_rating_between_0_and_5'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_rating_between_0_and_5
      CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5)) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.afh_profiles'::regclass
      AND conname = 'afh_profiles_review_count_non_negative'
  ) THEN
    ALTER TABLE public.afh_profiles
      ADD CONSTRAINT afh_profiles_review_count_non_negative
      CHECK (review_count IS NULL OR review_count >= 0) NOT VALID;
  END IF;
END
$$;

COMMENT ON CONSTRAINT afh_photos_profile_id_fkey ON public.afh_photos
  IS 'FK convention: child records are removed when parent AFH profile is deleted (ON DELETE CASCADE).';
COMMENT ON CONSTRAINT afh_photos_user_id_fkey ON public.afh_photos
  IS 'FK convention: child records are removed when owning auth user is deleted (ON DELETE CASCADE).';
COMMENT ON CONSTRAINT afh_profiles_user_id_fkey ON public.afh_profiles
  IS 'FK convention: profile is removed when linked auth user is deleted (ON DELETE CASCADE).';

-- Standardize trigger naming and ensure mutable tables are wired.
DROP TRIGGER IF EXISTS update_afh_profiles_updated_at ON public.afh_profiles;
SELECT public.attach_updated_at_trigger('public', 'afh_profiles');
SELECT public.attach_updated_at_trigger('public', 'afh_photos');

